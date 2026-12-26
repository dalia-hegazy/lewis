import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SMS_SENDER, type SmsSender } from '../../auth/sms/sms-sender.js';
import { JobRunner, type Tx } from '../jobs/job-runner.service.js';
import { EMAIL_SENDER, type EmailSender } from './email-sender.js';
import { TEMPLATES } from './templates.js';

export interface Recipient {
  to: string;
  vars: Record<string, string>;
}
export type RecipientResolver = (id: string) => Promise<Recipient | null>;

export interface OutboxCommand {
  eventKey: string;
  subjectId: string;
  kind: keyof typeof TEMPLATES;
  channel?: 'email' | 'sms';
  recipientRef: string;
}

const MAX_SEND_ATTEMPTS = 5;

@Injectable()
export class MessageService implements OnModuleInit {
  private readonly logger = new Logger('Messages');
  private readonly resolvers = new Map<string, RecipientResolver>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunner,
    @Inject(EMAIL_SENDER) private readonly email: EmailSender,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
  ) {}

  onModuleInit() {
    this.jobs.register('message', (job) => this.deliver(job.resourceId));
  }

  registerResolver(prefix: string, fn: RecipientResolver) {
    this.resolvers.set(prefix, fn);
  }

  async enqueue(tx: Tx, cmd: OutboxCommand): Promise<void> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO outbox (event_key, subject_id, kind, channel, recipient_ref)
      VALUES (${cmd.eventKey}, ${cmd.subjectId}::uuid, ${cmd.kind}, ${cmd.channel ?? 'email'}, ${cmd.recipientRef})
      ON CONFLICT (event_key) DO NOTHING
      RETURNING id`;
    if (rows[0])
      await this.jobs.enqueue(
        tx,
        'message',
        `message:${rows[0].id}`,
        rows[0].id,
      );
  }

  async sendSecretEmail(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    await this.email.send({ to, subject, text });
  }

  private async deliver(outboxId: string): Promise<void> {
    const msg = await this.prisma.outbox.findUnique({
      where: { id: outboxId },
    });
    if (!msg || msg.state !== 'pending') return;
    const [prefix, id] = (msg.recipientRef ?? '').split(':');
    const resolver = this.resolvers.get(prefix);
    const recipient = resolver && id ? await resolver(id) : null;
    const template = TEMPLATES[msg.kind];
    if (!recipient || !template) {
      await this.prisma.outbox.update({
        where: { id: msg.id },
        data: {
          state: 'dead',
          lastError: !template ? 'unknown_template' : 'no_recipient',
          version: { increment: 1 },
        },
      });
      return;
    }
    const r = template(recipient.vars);
    try {
      const { providerRef } =
        msg.channel === 'sms'
          ? (await this.sms.send(recipient.to, r.text), { providerRef: 'sms' })
          : await this.email.send({
              to: recipient.to,
              subject: r.subject,
              text: r.text,
            });
      await this.prisma.outbox.update({
        where: { id: msg.id },
        data: {
          state: 'accepted',
          providerRef,
          attempts: { increment: 1 },
          version: { increment: 1 },
        },
      });
    } catch (e) {
      const attempts = msg.attempts + 1;
      const dead = attempts >= MAX_SEND_ATTEMPTS;
      this.logger.warn(
        `Message ${msg.id} (${msg.kind}) send failed, attempt ${attempts}`,
      );
      await this.prisma.outbox.update({
        where: { id: msg.id },
        data: {
          state: dead ? 'failed' : 'pending',
          attempts,
          lastError: (e instanceof Error ? e.name : 'send_error').slice(0, 64),
          version: { increment: 1 },
        },
      });
      if (!dead) throw e;
    }
  }
}

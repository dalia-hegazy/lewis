import { Logger } from '@nestjs/common';

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(mail: OutgoingEmail): Promise<{ providerRef: string }>;
}

export class ConsoleEmailSender implements EmailSender {
  private readonly logger = new Logger('DevEmail');
  private n = 0;
  async send(mail: OutgoingEmail) {
    const [user, domain] = mail.to.split('@');
    const masked = `${user.slice(0, 2)}***@${domain ?? ''}`;
    this.logger.warn(`to ${masked} | ${mail.subject} | ${mail.text}`);
    return { providerRef: `console-${Date.now()}-${++this.n}` };
  }
}

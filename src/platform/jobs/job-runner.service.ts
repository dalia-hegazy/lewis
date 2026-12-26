import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PLATFORM_CONFIG, type PlatformConfig } from '../platform.config.js';

export type Tx = Prisma.TransactionClient;

export interface JobContext {
  id: string;
  kind: string;
  businessKey: string;
  resourceId: string;
  attempts: number;
}

export type JobResult = void | { retryAt: Date };
export type JobHandler = (job: JobContext) => Promise<JobResult>;

export interface PeriodicTask {
  name: string;
  everyMs: number;
  run: () => Promise<void>;
}

const LEASE_MS = 60_000;
const MAX_ATTEMPTS = 8;
const BATCH = 10;

@Injectable()
export class JobRunner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Jobs');
  private readonly handlers = new Map<string, JobHandler>();
  private readonly periodic: PeriodicTask[] = [];
  private readonly lastRun = new Map<string, number>();
  private timer?: NodeJS.Timeout;
  private ticking = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PLATFORM_CONFIG) private readonly cfg: PlatformConfig,
  ) {}

  register(kind: string, handler: JobHandler) {
    if (this.handlers.has(kind))
      throw new Error(`Job handler for ${kind} already registered`);
    this.handlers.set(kind, handler);
  }

  every(task: PeriodicTask) {
    this.periodic.push(task);
  }

  async enqueue(
    tx: Tx,
    kind: string,
    businessKey: string,
    resourceId: string,
    dueAt?: Date,
  ): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO work_item (kind, business_key, resource_id, due_at)
      VALUES (${kind}, ${businessKey}, ${resourceId}::uuid, ${dueAt ?? new Date()})
      ON CONFLICT (business_key) DO NOTHING`;
  }

  onApplicationBootstrap() {
    if (this.cfg.workersInProcess) this.start();
  }

  start() {
    if (this.timer) return;
    this.logger.log(
      `Workers running in this process (poll ${this.cfg.workerPollMs} ms)`,
    );
    this.timer = setInterval(() => void this.tick(), this.cfg.workerPollMs);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.runPeriodic();
      await this.drain();
    } catch (e) {
      this.logger.error(
        'Worker tick failed',
        e instanceof Error ? e.stack : String(e),
      );
    } finally {
      this.ticking = false;
    }
  }

  async runPeriodic(force = false) {
    const now = Date.now();
    for (const t of this.periodic) {
      if (!force && now - (this.lastRun.get(t.name) ?? 0) < t.everyMs) continue;
      this.lastRun.set(t.name, now);
      const got = await this.prisma.$transaction(async (tx) => {
        const r = await tx.$queryRaw<
          { ok: boolean }[]
        >`SELECT pg_try_advisory_xact_lock(hashtext(${'periodic:' + t.name})) AS ok`;
        if (!r[0]?.ok) return false;
        return true;
      });
      if (!got) continue;
      try {
        await t.run();
      } catch (e) {
        this.logger.error(
          `Periodic task ${t.name} failed`,
          e instanceof Error ? e.stack : String(e),
        );
      }
    }
  }

  async drain(maxRounds = 20): Promise<number> {
    let total = 0;
    for (let i = 0; i < maxRounds; i++) {
      const jobs = await this.claim();
      if (jobs.length === 0) break;
      for (const j of jobs) await this.execute(j);
      total += jobs.length;
    }
    return total;
  }

  private async claim(): Promise<JobContext[]> {
    const leaseUntil = new Date(Date.now() + LEASE_MS);
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        kind: string;
        business_key: string;
        resource_id: string;
        attempts: number;
      }[]
    >`
      UPDATE work_item w SET state = 'running', lease_until = ${leaseUntil}, attempts = w.attempts + 1
      WHERE w.id IN (
        SELECT id FROM work_item
        WHERE (state = 'ready' AND due_at <= now()) OR (state = 'running' AND lease_until < now())
        ORDER BY due_at
        LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED)
      RETURNING w.id, w.kind, w.business_key, w.resource_id, w.attempts`;
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      businessKey: r.business_key,
      resourceId: r.resource_id,
      attempts: r.attempts,
    }));
  }

  private async execute(job: JobContext) {
    const handler = this.handlers.get(job.kind);
    if (!handler) {
      await this.finish(job.id, 'dead', 'no_handler');
      return;
    }
    try {
      const result = await handler(job);
      if (result && 'retryAt' in result) {
        await this.prisma.$executeRaw`
          UPDATE work_item SET state = 'ready', due_at = ${result.retryAt}, lease_until = NULL WHERE id = ${job.id}::uuid`;
      } else {
        await this.finish(job.id, 'done', null);
      }
    } catch (e) {
      const code = (e instanceof Error ? e.name : 'error').slice(0, 64);
      this.logger.warn(
        `Job ${job.kind} ${job.id} failed (attempt ${job.attempts}): ${e instanceof Error ? e.message : String(e)}`,
      );
      if (job.attempts >= MAX_ATTEMPTS) {
        this.logger.error(
          `Job ${job.kind} ${job.id} exhausted retries, dead-lettered`,
        );
        await this.finish(job.id, 'dead', code);
      } else {
        const backoff =
          Math.min(15 * 60_000, 5_000 * 2 ** (job.attempts - 1)) +
          Math.floor(Math.random() * 1000);
        await this.prisma.$executeRaw`
          UPDATE work_item SET state = 'ready', due_at = ${new Date(Date.now() + backoff)}, lease_until = NULL,
                 error_code = ${code} WHERE id = ${job.id}::uuid`;
      }
    }
  }

  private async finish(
    id: string,
    state: 'done' | 'dead',
    code: string | null,
  ) {
    await this.prisma.$executeRaw`
      UPDATE work_item SET state = ${state}, lease_until = NULL, error_code = ${code} WHERE id = ${id}::uuid`;
  }
}

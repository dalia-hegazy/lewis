import { Injectable } from '@nestjs/common';
import { canonicalJson } from './canonical-json.js';
import { CipherService } from './cipher.service.js';
import type { Tx } from './jobs/job-runner.service.js';
import { Problems } from '../common/problem.js';

export interface CommandOutcome {
  resourceId: string | null;
  statusCode: number;
  replayed: boolean;
}

const TTL_MS = 7 * 24 * 60 * 60_000;

@Injectable()
export class IdempotencyService {
  constructor(private readonly cipher: CipherService) {}

  async run(
    tx: Tx,
    principal: string,
    operation: string,
    key: string,
    body: unknown,
    fn: () => Promise<{ resourceId: string | null; statusCode: number }>,
  ): Promise<CommandOutcome> {
    const principalHash = this.cipher.digest('cmd-principal', principal);
    const keyHash = this.cipher.digest('cmd-key', key);
    const bodyHash = this.cipher.digest(
      'cmd-body',
      canonicalJson(body ?? null),
    );

    const inserted = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO command_key (principal_hash, operation, key_hash, body_hash, expires_at)
      VALUES (${principalHash}, ${operation}, ${keyHash}, ${bodyHash}, ${new Date(Date.now() + TTL_MS)})
      ON CONFLICT (principal_hash, operation, key_hash) DO NOTHING
      RETURNING id`;

    if (inserted.length === 0) {
      const rows = await tx.$queryRaw<
        {
          body_hash: Uint8Array;
          resource_id: string | null;
          status_code: number | null;
        }[]
      >`
        SELECT body_hash, resource_id, status_code FROM command_key
        WHERE principal_hash = ${principalHash} AND operation = ${operation} AND key_hash = ${keyHash}
        FOR UPDATE`;
      const prior = rows[0];
      if (
        !prior ||
        !Buffer.from(prior.body_hash).equals(Buffer.from(bodyHash))
      ) {
        throw Problems.conflict(
          'idempotency_key_reused',
          'This Idempotency-Key was used with a different request',
        );
      }
      if (prior.status_code === null) {
        throw Problems.conflict(
          'command_in_progress',
          'The same command is still being processed',
        );
      }
      return {
        resourceId: prior.resource_id,
        statusCode: prior.status_code,
        replayed: true,
      };
    }

    const out = await fn();
    await tx.$executeRaw`
      UPDATE command_key SET resource_id = ${out.resourceId}::uuid, status_code = ${out.statusCode}
      WHERE id = ${inserted[0].id}::uuid`;
    return { ...out, replayed: false };
  }
}

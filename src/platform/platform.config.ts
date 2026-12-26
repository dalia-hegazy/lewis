import { createHash, hkdfSync } from 'node:crypto';
import { Logger } from '@nestjs/common';

export const PLATFORM_CONFIG = Symbol('PLATFORM_CONFIG');

export interface PlatformConfig {
  production: boolean;
  dataKey: Buffer;
  digestKey: Buffer;
  workersInProcess: boolean;
  workerPollMs: number;
  emailProvider: string;
  publicBaseUrl: string;
}

export function loadPlatformConfig(
  env: NodeJS.ProcessEnv = process.env,
): PlatformConfig {
  const production = env.NODE_ENV === 'production';
  const authSecret = env.AUTH_SECRET ?? '';
  const rawKey = (env.DATA_ENCRYPTION_KEY ?? '').trim();
  let dataKey: Buffer;
  if (rawKey) {
    dataKey = Buffer.from(rawKey, 'base64');
    if (dataKey.length !== 32)
      throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded.');
  } else {
    if (production)
      throw new Error(
        'DATA_ENCRYPTION_KEY is required in production (separate from AUTH_SECRET).',
      );
    if (env.NODE_ENV !== 'test') {
      new Logger('Config').warn(
        'DATA_ENCRYPTION_KEY not set: deriving a development key from AUTH_SECRET.',
      );
    }
    dataKey = Buffer.from(
      hkdfSync('sha256', authSecret, 'lewis-dev', 'data-key', 32),
    );
  }
  const digestKey = Buffer.from(
    hkdfSync('sha256', authSecret, 'lewis', 'digest-key', 32),
  );

  const emailProvider = (env.EMAIL_PROVIDER ?? 'console').trim();
  if (production && emailProvider === 'console') {
    throw new Error('EMAIL_PROVIDER=console is development-only.');
  }
  const workersRaw = env.WORKERS_IN_PROCESS;
  const workersInProcess =
    workersRaw === undefined
      ? !production && env.NODE_ENV !== 'test'
      : workersRaw === 'true';
  const pollMs = Number(env.WORKER_POLL_MS ?? 2000);
  const publicBaseUrl = (
    env.PUBLIC_BASE_URL ?? `http://localhost:${env.PORT ?? 3000}`
  ).replace(/\/$/, '');
  if (production && !publicBaseUrl.startsWith('https://'))
    throw new Error('PUBLIC_BASE_URL must be https in production.');

  return {
    production,
    dataKey,
    digestKey,
    workersInProcess,
    workerPollMs: Number.isFinite(pollMs) && pollMs >= 200 ? pollMs : 2000,
    emailProvider,
    publicBaseUrl,
  };
}

export const sha256 = (data: string | Buffer) =>
  createHash('sha256').update(data).digest();
export const sha256hex = (data: string | Buffer) =>
  createHash('sha256').update(data).digest('hex');

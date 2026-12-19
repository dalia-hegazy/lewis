import type { Response } from 'express';
import { Problems } from './problem.js';
import type { AppRequest } from './request-context.js';

export const etagOf = (v: bigint | number) => `"${v.toString()}"`;

export function setEtag(res: Response, v: bigint | number) {
  res.setHeader('ETag', etagOf(v));
}

export function requireIfMatch(req: AppRequest): bigint {
  const raw = req.headers['if-match'];
  if (typeof raw !== 'string' || raw.trim() === '')
    throw Problems.preconditionRequired();
  const m = /^(?:W\/)?"?(\d{1,18})"?$/.exec(raw.trim());
  if (!m)
    throw Problems.malformed(
      'if_match_malformed',
      'If-Match must be a quoted version',
    );
  return BigInt(m[1]);
}

export function assertVersion(expected: bigint, current: bigint | number) {
  if (BigInt(current) !== expected)
    throw Problems.preconditionFailed(etagOf(current));
}

const KEY_RE = /^[A-Za-z0-9_.:-]{8,128}$/;

export function requireIdempotencyKey(req: AppRequest): string {
  const raw = req.headers['idempotency-key'];
  if (typeof raw !== 'string' || raw === '') {
    throw Problems.preconditionRequired(
      'idempotency_key_required',
      'Idempotency-Key header required',
    );
  }
  if (!KEY_RE.test(raw))
    throw Problems.malformed(
      'idempotency_key_malformed',
      'Idempotency-Key is malformed',
    );
  return raw;
}

export const n = (v: bigint | number | null | undefined): number | undefined =>
  v === null || v === undefined ? undefined : Number(v);

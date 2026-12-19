import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const STAFF_ROLES = [
  'editor',
  'publisher',
  'dispatch',
  'finance',
  'reviewer',
  'operator',
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface AuthenticatedStaff {
  id: string;
  login: string;
  role: StaffRole;
  sessionId: string;
  sessionExpiresAt: Date;
}

export interface AuthenticatedBuyer {
  sessionId: string;
  scope: 'guest' | 'buyer';
  buyerId: string | null;
  ownerRef: string;
  contactVerified: boolean;
  expiresAt: Date;
}

export interface AppRequest extends Request {
  requestId: string;
  staff?: AuthenticatedStaff;
  buyer?: AuthenticatedBuyer;
  rawBody?: Buffer;
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const id = randomUUID();
  (req as AppRequest).requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

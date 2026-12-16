import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type StaffRole = 'editor' | 'publisher';

export interface AuthenticatedStaff {
  id: string;
  login: string;
  role: StaffRole;
  sessionId: string;
  sessionExpiresAt: Date;
}

export interface AppRequest extends Request {
  requestId: string;
  staff?: AuthenticatedStaff;
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  (req as AppRequest).requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

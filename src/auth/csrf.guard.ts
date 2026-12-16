import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Problems } from '../common/problem.js';
import type { AppRequest } from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { CsrfService } from './csrf.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly csrf: CsrfService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AppRequest>();
    if (SAFE_METHODS.has(req.method)) return true;

    const origin = req.headers.origin;
    if (origin !== undefined) {
      if (!this.cfg.allowedOrigins.includes(origin)) throw Problems.csrf();
    } else {
      const site = req.headers['sec-fetch-site'];
      if (typeof site === 'string' && site !== 'same-origin' && site !== 'none') {
        throw Problems.csrf();
      }
    }

    if (!this.csrf.verify(req)) throw Problems.csrf();
    return true;
  }
}

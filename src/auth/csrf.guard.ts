import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiExtension } from '@nestjs/swagger';
import { Problems } from '../common/problem.js';
import { CSRF_EXEMPT_EXTENSION } from '../common/swagger.js';
import type { AppRequest } from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { CsrfService } from './csrf.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const SKIP_KEY = 'lewis:skip-csrf';

/**
 * Only for routes that carry no cookie authority: anonymous estimates (B06), provider callbacks
 * (X11/N22) that authenticate with their own signature, and the development payment simulator.
 */
export const SkipCsrf = () =>
  applyDecorators(
    SetMetadata(SKIP_KEY, true),
    ApiExtension(CSRF_EXEMPT_EXTENSION, true),
  );

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly csrf: CsrfService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AppRequest>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (
      this.reflector.getAllAndOverride<boolean>(SKIP_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;

    const origin = req.headers.origin;
    if (origin !== undefined) {
      if (!this.cfg.allowedOrigins.includes(origin)) throw Problems.csrf();
    } else {
      const site = req.headers['sec-fetch-site'];
      if (
        typeof site === 'string' &&
        site !== 'same-origin' &&
        site !== 'none'
      ) {
        throw Problems.csrf();
      }
    }

    if (!this.csrf.verify(req)) throw Problems.csrf();
    return true;
  }
}

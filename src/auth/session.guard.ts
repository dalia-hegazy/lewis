import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Response } from 'express';
import { Problems } from '../common/problem.js';
import type { AppRequest } from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { AuthService } from './auth.service.js';
import { CookieService } from './cookie.service.js';

@Injectable()
export class StaffAuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: CookieService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<AppRequest>();
    const res = http.getResponse<Response>();

    const token: unknown = req.cookies?.[this.cfg.sessionCookie];
    const staff =
      typeof token === 'string' ? await this.auth.authenticate(token) : null;
    if (!staff) {
      if (token !== undefined) this.cookies.clearSession(res); // drop a dead cookie
      throw Problems.unauthenticated();
    }
    req.staff = staff;
    return true;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';

@Injectable()
export class CookieService {
  constructor(@Inject(AUTH_CONFIG) private readonly cfg: AuthConfig) {}

  private base() {
    return {
      httpOnly: true,
      secure: !this.cfg.insecureDevCookies,
      sameSite: 'lax' as const,
      path: '/',
    };
  }

  setSession(res: Response, token: string, expiresAt: Date) {
    res.cookie(this.cfg.sessionCookie, token, {
      ...this.base(),
      expires: expiresAt,
    });
  }

  clearSession(res: Response) {
    res.clearCookie(this.cfg.sessionCookie, this.base());
  }

  setCsrfSecret(res: Response, secret: string) {
    res.cookie(this.cfg.csrfCookie, secret, this.base());
  }

  clearCsrf(res: Response) {
    res.clearCookie(this.cfg.csrfCookie, this.base());
  }
}

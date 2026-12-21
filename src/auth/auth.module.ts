import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AUTH_CONFIG, loadAuthConfig, type AuthConfig } from './auth.config.js';
import { AuditService } from './audit.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CookieService } from './cookie.service.js';
import { CsrfGuard } from './csrf.guard.js';
import { CsrfService } from './csrf.service.js';
import { OtpService } from './otp.service.js';
import { PasswordService } from './password.service.js';
import { RolesGuard } from './roles.guard.js';
import { StaffAuthGuard } from './session.guard.js';
import { ConsoleSmsSender } from './sms/console-sms-sender.js';
import { SMS_SENDER, type SmsSender } from './sms/sms-sender.js';
import { ThrottleService } from './throttle.service.js';

function createSmsSender(cfg: AuthConfig): SmsSender {
  switch (cfg.smsProvider) {
    case 'console':
      return new ConsoleSmsSender();
    default:
      throw new Error(
        `Unknown SMS_PROVIDER "${cfg.smsProvider}". Add its adapter in auth.module.ts.`,
      );
  }
}

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    { provide: AUTH_CONFIG, useFactory: () => loadAuthConfig() },
    { provide: SMS_SENDER, inject: [AUTH_CONFIG], useFactory: createSmsSender },
    { provide: APP_GUARD, useClass: CsrfGuard },
    AuthService,
    AuditService,
    CookieService,
    CsrfService,
    OtpService,
    PasswordService,
    ThrottleService,
    StaffAuthGuard,
    RolesGuard,
  ],
  exports: [
    AUTH_CONFIG,
    SMS_SENDER,
    AuditService,
    AuthService,
    CookieService,
    CsrfService,
    PasswordService,
    ThrottleService,
    StaffAuthGuard,
    RolesGuard,
  ],
})
export class AuthModule {}

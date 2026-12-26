import { Global, Module } from '@nestjs/common';
import { CipherService } from './cipher.service.js';
import { Clock } from './clock.service.js';
import { IdempotencyService } from './idempotency.service.js';
import { JobRunner } from './jobs/job-runner.service.js';
import {
  ConsoleEmailSender,
  EMAIL_SENDER,
  type EmailSender,
} from './messaging/email-sender.js';
import { MessageService } from './messaging/message.service.js';
import {
  loadPlatformConfig,
  PLATFORM_CONFIG,
  type PlatformConfig,
} from './platform.config.js';

function createEmailSender(cfg: PlatformConfig): EmailSender {
  switch (cfg.emailProvider) {
    case 'console':
      return new ConsoleEmailSender();
    default:
      throw new Error(
        `Unknown EMAIL_PROVIDER "${cfg.emailProvider}". Add its adapter in platform.module.ts.`,
      );
  }
}

@Global()
@Module({
  providers: [
    { provide: PLATFORM_CONFIG, useFactory: () => loadPlatformConfig() },
    {
      provide: EMAIL_SENDER,
      inject: [PLATFORM_CONFIG],
      useFactory: createEmailSender,
    },
    Clock,
    CipherService,
    IdempotencyService,
    JobRunner,
    MessageService,
  ],
  exports: [
    PLATFORM_CONFIG,
    EMAIL_SENDER,
    Clock,
    CipherService,
    IdempotencyService,
    JobRunner,
    MessageService,
  ],
})
export class PlatformModule {}

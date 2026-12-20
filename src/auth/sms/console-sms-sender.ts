import { Logger } from '@nestjs/common';
import type { SmsSender } from './sms-sender.js';

export class ConsoleSmsSender implements SmsSender {
  private readonly logger = new Logger('DevSMS');

  async send(toE164: string, message: string): Promise<void> {
    const masked =
      toE164.slice(0, 4) +
      '*'.repeat(Math.max(0, toE164.length - 7)) +
      toE164.slice(-3);
    this.logger.warn(`to ${masked}: ${message}`);
  }
}

import { Injectable, OnModuleInit } from '@nestjs/common';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  async onModuleInit() {
    this.dummyHash = await argon2.hash(randomBytes(24).toString('hex'));
  }

  hash(plain: string): Promise<string> {
    return argon2.hash(plain);
  }

  async verify(
    storedHash: string | null | undefined,
    plain: string,
  ): Promise<boolean> {
    try {
      const ok = await argon2.verify(storedHash ?? this.dummyHash, plain);
      return storedHash ? ok : false;
    } catch {
      return false;
    }
  }
}

import { Problems } from './problem.js';
import type { CipherService } from '../platform/cipher.service.js';

export function encodeCursor(
  cipher: CipherService,
  purpose: string,
  state: Record<string, unknown>,
): string {
  const body = Buffer.from(JSON.stringify(state)).toString('base64url');
  return `${body}.${cipher.sign(`cursor:${purpose}`, body)}`;
}

export function decodeCursor<T>(
  cipher: CipherService,
  purpose: string,
  token: string,
): T {
  const [body, sig] = token.split('.');
  if (
    !body ||
    !sig ||
    !cipher.verifySignature(`cursor:${purpose}`, body, sig)
  ) {
    throw Problems.malformed('cursor_invalid', 'Invalid cursor');
  }
  return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
}

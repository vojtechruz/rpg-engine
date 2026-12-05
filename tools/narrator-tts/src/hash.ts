import { createHash } from 'node:crypto';

/** 16 hex characters of SHA-256; enough to tell lines apart in a manifest. */
export function shortHash(...parts: string[]): string {
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
}

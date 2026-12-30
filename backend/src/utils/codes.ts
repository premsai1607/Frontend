import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

/** Six-digit one-time code for email verification and password resets. */
export const newCode = () => String(randomInt(100000, 1000000));

/** Codes are stored as a keyed hash, so a database leak does not reveal live codes. */
export const hashCode = (code: string, purpose: string) =>
  createHmac('sha256', env.JWT_SECRET).update(`${purpose}:${code}`).digest('hex');

export const codesMatch = (code: string, codeHash: string, purpose: string) => {
  const actual = Buffer.from(hashCode(code, purpose));
  const expected = Buffer.from(codeHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

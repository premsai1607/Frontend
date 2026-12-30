import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'lifeos-api';

/** App users and admin staff get tokens for different audiences, so one can never pass as the other. */
export type TokenAudience = 'app' | 'admin';

export interface AuthTokenPayload {
  sub: string;
  /** Token version: a token is rejected once the account's tokenVersion moves past it. */
  tv: number;
}

export const signToken = (audience: TokenAudience, payload: AuthTokenPayload) =>
  jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: ISSUER,
    audience,
    expiresIn: (audience === 'admin'
      ? env.ADMIN_JWT_EXPIRES_IN
      : env.JWT_EXPIRES_IN) as SignOptions['expiresIn'],
  });

export const verifyToken = (audience: TokenAudience, token: string) => {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience,
  });
  if (
    typeof payload !== 'object' ||
    typeof payload.sub !== 'string' ||
    typeof (payload as { tv?: unknown }).tv !== 'number'
  ) {
    throw new Error('Malformed token');
  }
  return { sub: payload.sub, tv: (payload as { tv: number }).tv };
};

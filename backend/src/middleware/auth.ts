import type { Request, RequestHandler } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/api-error.js';
import { verifyToken } from '../utils/jwt.js';

export const bearerToken = (req: Request) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized('Missing access token');
  return header.slice('Bearer '.length).trim();
};

/**
 * Checks the token, then the account itself: a deleted, suspended or signed-out-everywhere
 * account is rejected even while its token has not expired yet.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  let payload: { sub: string; tv: number };
  try {
    payload = verifyToken('app', bearerToken(req));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized('Invalid or expired access token');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, username: true, status: true, tokenVersion: true },
  });
  if (!user || user.tokenVersion !== payload.tv) {
    throw ApiError.unauthorized('Your session has ended. Please sign in again.');
  }
  if (user.status !== 'ACTIVE') {
    throw new ApiError(403, 'This account has been suspended', { code: 'ACCOUNT_SUSPENDED' });
  }

  req.user = { id: user.id, username: user.username };
  next();
};

export const getAuthUser = (req: Request) => {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
};

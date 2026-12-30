import type { Request, RequestHandler } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/api-error.js';
import { verifyToken } from '../utils/jwt.js';
import { bearerToken } from './auth.js';

export const requireAdmin: RequestHandler = async (req, _res, next) => {
  let payload: { sub: string; tv: number };
  try {
    payload = verifyToken('admin', bearerToken(req));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized('Invalid or expired access token');
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, tokenVersion: true },
  });
  if (!admin || admin.tokenVersion !== payload.tv) {
    throw ApiError.unauthorized('Your session has ended. Please sign in again.');
  }

  req.admin = { id: admin.id, email: admin.email };
  next();
};

export const getAdmin = (req: Request) => {
  if (!req.admin) throw ApiError.unauthorized();
  return req.admin;
};

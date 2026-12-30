import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../utils/api-error.js';
import { env } from '../config/env.js';

export const notFoundHandler: RequestHandler = (req) => {
  throw ApiError.notFound(`Route ${req.method} ${req.path} not found`);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { message: err.message, details: err.details } });
    return;
  }

  // Bad JSON bodies and oversized payloads from express.json().
  const status = (err as { status?: number; statusCode?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const message =
      status === 413 ? 'Request is too large' : status === 400 ? 'Request body is not valid JSON' : 'Bad request';
    res.status(status).json({ error: { message } });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
    res.status(404).json({ error: { message: 'Not found' } });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: {
      message: 'Internal server error',
      ...(!env.isProduction && { details: String(err) }),
    },
  });
};

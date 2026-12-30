import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/api-error.js';

interface RequestSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export const validate =
  (schemas: RequestSchemas): RequestHandler =>
  (req, res, next) => {
    for (const key of ['body', 'query', 'params'] as const) {
      const schema = schemas[key];
      if (!schema) continue;

      const result = schema.safeParse(req[key]);
      if (!result.success) {
        throw ApiError.badRequest('Validation failed', result.error.issues);
      }
      // req.query is a getter in Express 5, so parsed values live on res.locals.
      if (key === 'body') req.body = result.data;
      else res.locals[key] = result.data;
    }
    next();
  };

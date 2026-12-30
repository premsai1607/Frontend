import type { Request, RequestHandler } from 'express';
import { ApiError } from '../utils/api-error.js';

/**
 * Small in-memory fixed-window rate limiter.
 *
 * It keeps counts in this process only. That is right for a single API instance; if you run
 * several instances behind a load balancer, move these counters to Redis so the limits are shared.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const sweep = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60_000);
sweep.unref();

/** Counts one hit against a key and throws 429 once it passes the limit. */
export function hit(key: string, limit: number, windowMs: number, message?: string) {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    throw new ApiError(429, message ?? 'Too many requests. Please try again later.', {
      retryAfter,
    });
  }
}

export const clientIp = (req: Request) => req.ip ?? req.socket.remoteAddress ?? 'unknown';

interface LimitOptions {
  name: string;
  limit: number;
  windowMs: number;
  message?: string;
  /** Defaults to the client IP. Signed-in routes key by user id instead. */
  key?: (req: Request) => string | undefined;
}

export const rateLimit =
  ({ name, limit, windowMs, message, key }: LimitOptions): RequestHandler =>
  (req, res, next) => {
    const id = key?.(req) ?? clientIp(req);
    try {
      hit(`${name}:${id}`, limit, windowMs, message);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        const retryAfter = (error.details as { retryAfter?: number } | undefined)?.retryAfter;
        if (retryAfter) res.setHeader('Retry-After', String(retryAfter));
      }
      throw error;
    }
    next();
  };

const MINUTE = 60_000;

/** Ready-made limits. */
export const limits = {
  /** Every API request from one IP. */
  global: rateLimit({ name: 'global', limit: 300, windowMs: MINUTE }),
  /** Sign-in, signup and reset attempts from one IP. */
  authIp: rateLimit({
    name: 'auth-ip',
    // Generous, because many mobile users share one carrier IP. Per-account limits do the real work.
    limit: 60,
    windowMs: 15 * MINUTE,
    message: 'Too many attempts. Please wait a few minutes and try again.',
  }),
  /** Admin sign-in attempts from one IP. */
  adminLogin: rateLimit({
    name: 'admin-login',
    limit: 10,
    windowMs: 15 * MINUTE,
    message: 'Too many sign-in attempts. Please wait 15 minutes.',
  }),
  /** Writes by one signed-in user (reminders, requests, reports). */
  userWrites: rateLimit({
    name: 'user-writes',
    limit: 120,
    windowMs: MINUTE,
    key: (req) => req.user?.id,
  }),
  /** Friend requests by one user. */
  friendRequests: rateLimit({
    name: 'friend-requests',
    limit: 30,
    windowMs: 60 * MINUTE,
    message: 'You have sent a lot of friend requests. Try again later.',
    key: (req) => req.user?.id,
  }),
  /** Reminders sent to friends by one user. */
  sharedSends: rateLimit({
    name: 'shared-sends',
    limit: 60,
    windowMs: 60 * MINUTE,
    message: 'You have sent a lot of reminders to friends. Try again later.',
    key: (req) => req.user?.id,
  }),
  /** User search by one user. */
  search: rateLimit({
    name: 'search',
    limit: 60,
    windowMs: MINUTE,
    key: (req) => req.user?.id,
  }),
  /** Reports filed by one user. */
  reports: rateLimit({
    name: 'reports',
    limit: 10,
    windowMs: 60 * MINUTE,
    message: 'You have filed several reports. Our team will review them.',
    key: (req) => req.user?.id,
  }),
};

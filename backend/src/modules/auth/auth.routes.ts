import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { limits, rateLimit } from '../../middleware/rate-limit.js';
import { authController } from './auth.controller.js';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  usernameAvailabilityQuery,
  verifySignupSchema,
} from './auth.schema.js';

export const authRouter = Router();

const usernameChecks = rateLimit({ name: 'username-check', limit: 60, windowMs: 60_000 });

authRouter.post('/signup/send-code', limits.authIp, validate({ body: signupSchema }), authController.sendSignupCode);
authRouter.post('/signup/verify', limits.authIp, validate({ body: verifySignupSchema }), authController.verifySignup);
authRouter.post('/login', limits.authIp, validate({ body: loginSchema }), authController.login);
authRouter.post(
  '/password/forgot',
  limits.authIp,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);
authRouter.post(
  '/password/reset',
  limits.authIp,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);
authRouter.get(
  '/username-available',
  usernameChecks,
  validate({ query: usernameAvailabilityQuery }),
  authController.usernameAvailable
);

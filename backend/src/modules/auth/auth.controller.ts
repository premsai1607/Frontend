import type { RequestHandler } from 'express';
import { authService } from './auth.service.js';

export const authController = {
  sendSignupCode: (async (req, res) => {
    res.status(202).json(await authService.requestSignupCode(req.body));
  }) satisfies RequestHandler,

  verifySignup: (async (req, res) => {
    res.status(201).json(await authService.verifySignupCode(req.body));
  }) satisfies RequestHandler,

  login: (async (req, res) => {
    res.json(await authService.login(req.body));
  }) satisfies RequestHandler,

  forgotPassword: (async (req, res) => {
    res.status(202).json(await authService.requestPasswordReset(req.body.email));
  }) satisfies RequestHandler,

  resetPassword: (async (req, res) => {
    res.json(await authService.resetPassword(req.body));
  }) satisfies RequestHandler,

  usernameAvailable: (async (_req, res) => {
    const { username, name } = res.locals.query;
    res.json(await authService.checkUsername(username, name));
  }) satisfies RequestHandler,
};

import type { RequestHandler } from 'express';
import { getAuthUser } from '../../middleware/auth.js';
import { ApiError } from '../../utils/api-error.js';
import { authService } from '../auth/auth.service.js';
import { usersService } from './users.service.js';

export const usersController = {
  getMe: (async (req, res) => {
    res.json(await usersService.getMe(getAuthUser(req).id));
  }) satisfies RequestHandler,

  updateMe: (async (req, res) => {
    res.json(await usersService.updateMe(getAuthUser(req).id, req.body));
  }) satisfies RequestHandler,

  setAvatar: (async (req, res) => {
    if (!req.file?.filename) throw ApiError.badRequest('No image uploaded (field name: "avatar")');
    res.json(await usersService.setAvatar(getAuthUser(req).id, req.file.filename));
  }) satisfies RequestHandler,

  removeAvatar: (async (req, res) => {
    await usersService.removeAvatar(getAuthUser(req).id);
    res.status(204).end();
  }) satisfies RequestHandler,

  changePassword: (async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    res.json(await authService.changePassword(getAuthUser(req).id, currentPassword, newPassword));
  }) satisfies RequestHandler,

  signOutEverywhere: (async (req, res) => {
    await authService.signOutEverywhere(getAuthUser(req).id);
    res.status(204).end();
  }) satisfies RequestHandler,

  deleteAccount: (async (req, res) => {
    await usersService.deleteAccount(getAuthUser(req).id, req.body.password);
    res.status(204).end();
  }) satisfies RequestHandler,

  search: (async (req, res) => {
    res.json(await usersService.search(getAuthUser(req).id, res.locals.query.q));
  }) satisfies RequestHandler,
};

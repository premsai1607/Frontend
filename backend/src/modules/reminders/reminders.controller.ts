import type { RequestHandler } from 'express';
import { getAuthUser } from '../../middleware/auth.js';
import { remindersService } from './reminders.service.js';

export const remindersController = {
  list: (async (req, res) => {
    res.json(await remindersService.list(getAuthUser(req).id, res.locals.query.filter));
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    res.status(201).json(await remindersService.create(getAuthUser(req).id, req.body));
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    res.json(
      await remindersService.update(getAuthUser(req).id, res.locals.params.id, req.body)
    );
  }) satisfies RequestHandler,

  remove: (async (req, res) => {
    await remindersService.remove(getAuthUser(req).id, res.locals.params.id);
    res.status(204).end();
  }) satisfies RequestHandler,
};

import type { RequestHandler } from 'express';
import { getAuthUser } from '../../middleware/auth.js';
import { sharedRemindersService } from './shared-reminders.service.js';

export const sharedRemindersController = {
  list: (async (req, res) => {
    res.json(await sharedRemindersService.list(getAuthUser(req).id, res.locals.query.box));
  }) satisfies RequestHandler,

  send: (async (req, res) => {
    res.status(201).json(await sharedRemindersService.send(getAuthUser(req).id, req.body));
  }) satisfies RequestHandler,

  updateStatus: (async (req, res) => {
    res.json(
      await sharedRemindersService.updateStatus(
        getAuthUser(req).id,
        res.locals.params.id,
        req.body.status
      )
    );
  }) satisfies RequestHandler,

  remind: (async (req, res) => {
    await sharedRemindersService.remind(getAuthUser(req).id, res.locals.params.id);
    res.status(202).json({ reminded: true });
  }) satisfies RequestHandler,

  remove: (async (req, res) => {
    await sharedRemindersService.remove(getAuthUser(req).id, res.locals.params.id);
    res.status(204).end();
  }) satisfies RequestHandler,
};

import type { RequestHandler } from 'express';
import { getAuthUser } from '../../middleware/auth.js';
import { notificationsService } from './notifications.service.js';

export const notificationsController = {
  list: (async (req, res) => {
    res.json(await notificationsService.list(getAuthUser(req).id));
  }) satisfies RequestHandler,
};

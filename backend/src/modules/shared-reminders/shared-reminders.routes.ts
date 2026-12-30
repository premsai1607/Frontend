import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { limits } from '../../middleware/rate-limit.js';
import { sharedRemindersController } from './shared-reminders.controller.js';
import {
  listSharedQuery,
  sendSharedReminderSchema,
  sharedReminderIdParams,
  updateStatusSchema,
} from './shared-reminders.schema.js';

export const sharedRemindersRouter = Router();

sharedRemindersRouter.use(requireAuth);

sharedRemindersRouter.get('/', validate({ query: listSharedQuery }), sharedRemindersController.list);
sharedRemindersRouter.post(
  '/',
  limits.sharedSends,
  validate({ body: sendSharedReminderSchema }),
  sharedRemindersController.send
);
sharedRemindersRouter.patch(
  '/:id/status',
  limits.userWrites,
  validate({ params: sharedReminderIdParams, body: updateStatusSchema }),
  sharedRemindersController.updateStatus
);
sharedRemindersRouter.post(
  '/:id/remind',
  limits.userWrites,
  validate({ params: sharedReminderIdParams }),
  sharedRemindersController.remind
);
sharedRemindersRouter.delete(
  '/:id',
  validate({ params: sharedReminderIdParams }),
  sharedRemindersController.remove
);

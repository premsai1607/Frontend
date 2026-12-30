import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { limits } from '../../middleware/rate-limit.js';
import { remindersController } from './reminders.controller.js';
import {
  createReminderSchema,
  listRemindersQuery,
  reminderIdParams,
  updateReminderSchema,
} from './reminders.schema.js';

export const remindersRouter = Router();

remindersRouter.use(requireAuth);

remindersRouter.get('/', validate({ query: listRemindersQuery }), remindersController.list);
remindersRouter.post('/', limits.userWrites, validate({ body: createReminderSchema }), remindersController.create);
remindersRouter.patch(
  '/:id',
  limits.userWrites,
  validate({ params: reminderIdParams, body: updateReminderSchema }),
  remindersController.update
);
remindersRouter.delete('/:id', limits.userWrites, validate({ params: reminderIdParams }), remindersController.remove);

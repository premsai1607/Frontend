import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { connectionsRouter } from '../modules/connections/connections.routes.js';
import { remindersRouter } from '../modules/reminders/reminders.routes.js';
import { sharedRemindersRouter } from '../modules/shared-reminders/shared-reminders.routes.js';
import { notificationsRouter } from '../modules/notifications/notifications.routes.js';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { safetyRouter } from '../modules/safety/safety.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/connections', connectionsRouter);
apiRouter.use('/reminders', remindersRouter);
apiRouter.use('/shared-reminders', sharedRemindersRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/safety', safetyRouter);
apiRouter.use('/admin', adminRouter);

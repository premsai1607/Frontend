import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { avatarUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { limits, rateLimit } from '../../middleware/rate-limit.js';
import { usersController } from './users.controller.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  searchUsersQuery,
  updateProfileSchema,
} from './users.schema.js';

export const usersRouter = Router();

// Password checks while signed in: 10 per 15 minutes per account.
const passwordChecks = rateLimit({
  name: 'password-checks',
  limit: 10,
  windowMs: 15 * 60_000,
  message: 'Too many password attempts. Please wait 15 minutes.',
  key: (req) => req.user?.id,
});

usersRouter.use(requireAuth);

usersRouter.get('/me', usersController.getMe);
usersRouter.patch('/me', limits.userWrites, validate({ body: updateProfileSchema }), usersController.updateMe);
usersRouter.put('/me/avatar', limits.userWrites, avatarUpload, usersController.setAvatar);
usersRouter.delete('/me/avatar', limits.userWrites, usersController.removeAvatar);
usersRouter.post(
  '/me/password',
  passwordChecks,
  validate({ body: changePasswordSchema }),
  usersController.changePassword
);
usersRouter.post('/me/sign-out-everywhere', limits.userWrites, usersController.signOutEverywhere);
usersRouter.delete('/me', passwordChecks, validate({ body: deleteAccountSchema }), usersController.deleteAccount);
usersRouter.get('/search', limits.search, validate({ query: searchUsersQuery }), usersController.search);

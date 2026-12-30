import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { limits } from '../../middleware/rate-limit.js';
import { connectionsController } from './connections.controller.js';
import {
  friendUsernameParams,
  requestIdParams,
  sendRequestSchema,
} from './connections.schema.js';

export const connectionsRouter = Router();

connectionsRouter.use(requireAuth);

connectionsRouter.get('/', connectionsController.listFriends);
connectionsRouter.delete(
  '/:username',
  validate({ params: friendUsernameParams }),
  connectionsController.removeFriend
);

connectionsRouter.get('/requests', connectionsController.listRequests);
connectionsRouter.post(
  '/requests',
  limits.friendRequests,
  validate({ body: sendRequestSchema }),
  connectionsController.sendRequest
);
connectionsRouter.post(
  '/requests/:id/accept',
  validate({ params: requestIdParams }),
  connectionsController.acceptRequest
);
connectionsRouter.post(
  '/requests/:id/decline',
  validate({ params: requestIdParams }),
  connectionsController.declineRequest
);
connectionsRouter.delete(
  '/requests/:id',
  validate({ params: requestIdParams }),
  connectionsController.cancelRequest
);

import { Router } from 'express';
import { getAuthUser, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { limits } from '../../middleware/rate-limit.js';
import { blockSchema, reportSchema, unblockParams } from './safety.schema.js';
import { safetyService } from './safety.service.js';

export const safetyRouter = Router();

safetyRouter.use(requireAuth);

safetyRouter.get('/blocks', async (req, res) => {
  res.json(await safetyService.listBlocked(getAuthUser(req).id));
});

safetyRouter.post('/blocks', limits.userWrites, validate({ body: blockSchema }), async (req, res) => {
  res.status(201).json(await safetyService.block(getAuthUser(req).id, req.body.username));
});

safetyRouter.delete(
  '/blocks/:username',
  limits.userWrites,
  validate({ params: unblockParams }),
  async (req, res) => {
    await safetyService.unblock(getAuthUser(req).id, res.locals.params.username);
    res.status(204).end();
  }
);

safetyRouter.post('/reports', limits.reports, validate({ body: reportSchema }), async (req, res) => {
  res.status(201).json(await safetyService.report(getAuthUser(req).id, req.body));
});

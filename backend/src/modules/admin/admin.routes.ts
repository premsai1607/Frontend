import { Router } from 'express';
import { requireAdmin } from '../../middleware/admin-auth.js';
import { limits } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { adminController } from './admin.controller.js';
import {
  adminChangePasswordSchema,
  adminLoginSchema,
  idParams,
  listAuditQuery,
  listReportsQuery,
  listUsersQuery,
  subscriptionPlanSchema,
  suspendUserSchema,
  updateReportSchema,
} from './admin.schema.js';

export const adminRouter = Router();

adminRouter.post('/login', limits.adminLogin, validate({ body: adminLoginSchema }), adminController.login);

// Everything below needs a signed-in admin.
adminRouter.use(requireAdmin);

adminRouter.get('/me', adminController.me);
adminRouter.post(
  '/me/password',
  limits.adminLogin,
  validate({ body: adminChangePasswordSchema }),
  adminController.changePassword
);
adminRouter.post('/me/logout-everywhere', adminController.logoutEverywhere);

adminRouter.get('/dashboard', adminController.dashboard);

adminRouter.get('/users', validate({ query: listUsersQuery }), adminController.users);
adminRouter.get('/users/:id', validate({ params: idParams }), adminController.user);
adminRouter.post(
  '/users/:id/suspend',
  validate({ params: idParams, body: suspendUserSchema }),
  adminController.suspendUser
);
adminRouter.post('/users/:id/reactivate', validate({ params: idParams }), adminController.reactivateUser);
adminRouter.post('/users/:id/sign-out', validate({ params: idParams }), adminController.signOutUser);
adminRouter.delete('/users/:id', validate({ params: idParams }), adminController.deleteUser);

adminRouter.get('/reports', validate({ query: listReportsQuery }), adminController.reports);
adminRouter.patch(
  '/reports/:id',
  validate({ params: idParams, body: updateReportSchema }),
  adminController.updateReport
);

adminRouter.get('/audit-log', validate({ query: listAuditQuery }), adminController.audit);

adminRouter.get('/plans', adminController.listPlans);
adminRouter.post('/plans', validate({ body: subscriptionPlanSchema }), adminController.createPlan);
adminRouter.put(
  '/plans/:id',
  validate({ params: idParams, body: subscriptionPlanSchema }),
  adminController.updatePlan
);
adminRouter.delete('/plans/:id', validate({ params: idParams }), adminController.deletePlan);

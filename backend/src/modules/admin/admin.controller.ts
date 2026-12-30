import type { Request, RequestHandler } from 'express';
import { getAdmin } from '../../middleware/admin-auth.js';
import { clientIp } from '../../middleware/rate-limit.js';
import { adminService, type AuditContext } from './admin.service.js';

const context = (req: Request): AuditContext => ({ adminId: getAdmin(req).id, ip: clientIp(req) });

export const adminController = {
  login: (async (req, res) => {
    res.json(await adminService.login(req.body, clientIp(req)));
  }) satisfies RequestHandler,

  me: (async (req, res) => {
    res.json(await adminService.me(getAdmin(req).id));
  }) satisfies RequestHandler,

  changePassword: (async (req, res) => {
    res.json(
      await adminService.changePassword(context(req), req.body.currentPassword, req.body.newPassword)
    );
  }) satisfies RequestHandler,

  logoutEverywhere: (async (req, res) => {
    await adminService.logoutEverywhere(context(req));
    res.status(204).end();
  }) satisfies RequestHandler,

  dashboard: (async (_req, res) => {
    res.json(await adminService.dashboard());
  }) satisfies RequestHandler,

  users: (async (_req, res) => {
    res.json(await adminService.listUsers(res.locals.query));
  }) satisfies RequestHandler,

  user: (async (_req, res) => {
    res.json(await adminService.getUser(res.locals.params.id));
  }) satisfies RequestHandler,

  suspendUser: (async (req, res) => {
    res.json(await adminService.suspendUser(context(req), res.locals.params.id, req.body.reason));
  }) satisfies RequestHandler,

  reactivateUser: (async (req, res) => {
    res.json(await adminService.reactivateUser(context(req), res.locals.params.id));
  }) satisfies RequestHandler,

  signOutUser: (async (req, res) => {
    res.json(await adminService.signOutUser(context(req), res.locals.params.id));
  }) satisfies RequestHandler,

  deleteUser: (async (req, res) => {
    res.json(await adminService.deleteUser(context(req), res.locals.params.id));
  }) satisfies RequestHandler,

  reports: (async (_req, res) => {
    res.json(await adminService.listReports(res.locals.query));
  }) satisfies RequestHandler,

  updateReport: (async (req, res) => {
    res.json(await adminService.updateReport(context(req), res.locals.params.id, req.body));
  }) satisfies RequestHandler,

  audit: (async (_req, res) => {
    const { page, pageSize } = res.locals.query;
    res.json(await adminService.listAudit(page, pageSize));
  }) satisfies RequestHandler,

  listPlans: (async (_req, res) => {
    res.json(await adminService.listPlans());
  }) satisfies RequestHandler,

  createPlan: (async (req, res) => {
    res.status(201).json(await adminService.createPlan(context(req), req.body));
  }) satisfies RequestHandler,

  updatePlan: (async (req, res) => {
    res.json(await adminService.updatePlan(context(req), res.locals.params.id, req.body));
  }) satisfies RequestHandler,

  deletePlan: (async (req, res) => {
    res.json(await adminService.deletePlan(context(req), res.locals.params.id));
  }) satisfies RequestHandler,
};

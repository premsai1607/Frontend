import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';
import { hashPassword, verifyPassword, verifyPasswordTimingSafe } from '../../utils/password.js';
import { signToken } from '../../utils/jwt.js';
import { eraseUser } from '../users/users.service.js';
import type {
  AdminLoginInput,
  ListReportsQuery,
  ListUsersQuery,
  SubscriptionPlanInput,
  UpdateReportInput,
} from './admin.schema.js';

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const adminSelect = {
  id: true,
  name: true,
  email: true,
  lastLoginAt: true,
} as const;

const userListSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatarUrl: true,
  status: true,
  suspendedReason: true,
  lastLoginAt: true,
  createdAt: true,
  _count: { select: { reminders: true, reportsReceived: true } },
} as const;

/** Who did what: written for every admin change. */
export interface AuditContext {
  adminId: string;
  ip?: string;
}

export async function audit(
  context: AuditContext,
  action: string,
  target?: { type: string; id: string },
  details?: Prisma.InputJsonValue
) {
  await prisma.adminAuditLog.create({
    data: {
      adminId: context.adminId,
      action,
      targetType: target?.type,
      targetId: target?.id,
      details,
      ip: context.ip,
    },
  });
}

const isKnown = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

async function requireUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, username: true, email: true, status: true },
  });
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

export const adminService = {
  async login(input: AdminLoginInput, ip?: string) {
    const admin = await prisma.admin.findUnique({ where: { email: input.email } });

    if (admin?.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      throw new ApiError(429, 'This account is locked after too many failed attempts. Try again in 15 minutes.');
    }

    const ok = await verifyPasswordTimingSafe(input.password, admin?.passwordHash);
    if (!admin || !ok) {
      if (admin) {
        const failed = admin.failedLogins + 1;
        await prisma.admin.update({
          where: { id: admin.id },
          data: {
            failedLogins: failed >= MAX_FAILED_LOGINS ? 0 : failed,
            lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MS) : admin.lockedUntil,
          },
        });
        if (failed >= MAX_FAILED_LOGINS) {
          await audit({ adminId: admin.id, ip }, 'admin.locked');
        }
      }
      throw ApiError.unauthorized('Incorrect email or password');
    }

    await prisma.admin.update({
      where: { id: admin.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await audit({ adminId: admin.id, ip }, 'admin.login');

    return {
      token: signToken('admin', { sub: admin.id, tv: admin.tokenVersion }),
      admin: { id: admin.id, name: admin.name, email: admin.email },
    };
  },

  async me(adminId: string) {
    const admin = await prisma.admin.findUnique({ where: { id: adminId }, select: adminSelect });
    if (!admin) throw ApiError.unauthorized('Admin account not found');
    return admin;
  },

  async changePassword(context: AuditContext, currentPassword: string, newPassword: string) {
    const admin = await prisma.admin.findUnique({ where: { id: context.adminId } });
    if (!admin) throw ApiError.unauthorized('Admin account not found');
    if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
      throw ApiError.badRequest('Your current password is incorrect');
    }
    const updated = await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    });
    await audit(context, 'admin.password_changed');
    return {
      token: signToken('admin', { sub: updated.id, tv: updated.tokenVersion }),
      admin: { id: updated.id, name: updated.name, email: updated.email },
    };
  },

  /** Ends every admin session for this account, including this one. */
  async logoutEverywhere(context: AuditContext) {
    await prisma.admin.update({
      where: { id: context.adminId },
      data: { tokenVersion: { increment: 1 } },
    });
    await audit(context, 'admin.logout_everywhere');
  },

  async dashboard() {
    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY_MS);
    const since = new Date(now - 13 * DAY_MS);
    since.setUTCHours(0, 0, 0, 0);

    const [
      users,
      suspendedUsers,
      newUsers7d,
      activeUsers7d,
      reminders,
      reminders7d,
      sharedReminders,
      friendships,
      pendingRequests,
      openReports,
      plans,
      recentUsers,
      signupRows,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: 'SUSPENDED' } }),
      prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { lastLoginAt: { gte: weekAgo } } }),
      prisma.reminder.count(),
      prisma.reminder.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.sharedReminder.count(),
      prisma.friendship.count(),
      prisma.friendRequest.count({ where: { status: 'PENDING' } }),
      prisma.userReport.count({ where: { status: 'OPEN' } }),
      prisma.subscriptionPlan.count({ where: { isActive: true } }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, name: true, username: true, email: true, createdAt: true },
      }),
      prisma.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char(date_trunc('day', "createdAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
               count(*)::int AS count
        FROM "User"
        WHERE "createdAt" >= ${since}
        GROUP BY 1
        ORDER BY 1`,
    ]);

    const byDay = new Map(signupRows.map((row) => [row.day, Number(row.count)]));
    const signups = Array.from({ length: 14 }, (_, index) => {
      const day = new Date(since.getTime() + index * DAY_MS).toISOString().slice(0, 10);
      return { day, count: byDay.get(day) ?? 0 };
    });

    return {
      users,
      suspendedUsers,
      newUsers7d,
      activeUsers7d,
      reminders,
      reminders7d,
      sharedReminders,
      friendships,
      pendingRequests,
      openReports,
      plans,
      recentUsers,
      signups,
    };
  },

  async listUsers(query: ListUsersQuery) {
    const where: Prisma.UserWhereInput = {
      ...(query.status !== 'ALL' && { status: query.status }),
      ...(query.q && {
        OR: [
          { username: { contains: query.q.replace(/^@+/, '').toLowerCase() } },
          { name: { contains: query.q, mode: 'insensitive' } },
          { email: { contains: query.q, mode: 'insensitive' } },
        ],
      }),
    };

    const [total, rows] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: userListSelect,
      }),
    ]);

    return {
      total,
      page: query.page,
      pageSize: query.pageSize,
      items: rows.map(({ _count, ...user }) => ({
        ...user,
        reminderCount: _count.reminders,
        reportCount: _count.reportsReceived,
      })),
    };
  },

  /** Account facts and activity counts. Reminder titles and notes stay private to the user. */
  async getUser(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...userListSelect,
        _count: {
          select: {
            reminders: true,
            reportsReceived: true,
            reportsMade: true,
            sharedRemindersSent: true,
            sharedRemindersReceived: true,
            blocksReceived: true,
          },
        },
      },
    });
    if (!user) throw ApiError.notFound('User not found');

    const [friends, reports] = await Promise.all([
      prisma.friendship.count({ where: { OR: [{ userAId: id }, { userBId: id }] } }),
      prisma.userReport.findMany({
        where: { reportedId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { reporter: { select: { id: true, username: true, name: true } } },
      }),
    ]);

    const { _count, ...profile } = user;
    return {
      ...profile,
      counts: {
        reminders: _count.reminders,
        friends,
        sharedSent: _count.sharedRemindersSent,
        sharedReceived: _count.sharedRemindersReceived,
        reportsAgainst: _count.reportsReceived,
        reportsFiled: _count.reportsMade,
        blockedBy: _count.blocksReceived,
      },
      reports,
    };
  },

  async suspendUser(context: AuditContext, id: string, reason: string) {
    const user = await requireUser(id);
    await prisma.user.update({
      where: { id },
      // A new token version signs the user out of every device right away.
      data: { status: 'SUSPENDED', suspendedReason: reason, tokenVersion: { increment: 1 } },
    });
    await audit(context, 'user.suspended', { type: 'user', id }, { username: user.username, reason });
    return this.getUser(id);
  },

  async reactivateUser(context: AuditContext, id: string) {
    const user = await requireUser(id);
    await prisma.user.update({
      where: { id },
      data: { status: 'ACTIVE', suspendedReason: null },
    });
    await audit(context, 'user.reactivated', { type: 'user', id }, { username: user.username });
    return this.getUser(id);
  },

  async signOutUser(context: AuditContext, id: string) {
    const user = await requireUser(id);
    await prisma.user.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    await audit(context, 'user.signed_out', { type: 'user', id }, { username: user.username });
    return { signedOut: true };
  },

  async deleteUser(context: AuditContext, id: string) {
    const user = await requireUser(id);
    await eraseUser(id);
    await audit(context, 'user.deleted', { type: 'user', id }, { username: user.username, email: user.email });
    return { deleted: true };
  },

  async listReports(query: ListReportsQuery) {
    const where: Prisma.UserReportWhereInput = query.status === 'ALL' ? {} : { status: query.status };
    const person = { select: { id: true, name: true, username: true, status: true } } as const;
    const [total, items] = await Promise.all([
      prisma.userReport.count({ where }),
      prisma.userReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { reporter: person, reported: person },
      }),
    ]);
    return { total, page: query.page, pageSize: query.pageSize, items };
  },

  async updateReport(context: AuditContext, id: string, input: UpdateReportInput) {
    try {
      const report = await prisma.userReport.update({
        where: { id },
        data: {
          status: input.status,
          adminNote: input.adminNote ?? null,
          resolvedAt: input.status === 'OPEN' ? null : new Date(),
        },
      });
      await audit(context, 'report.updated', { type: 'report', id }, { status: input.status });
      return report;
    } catch (error) {
      if (isKnown(error, 'P2025')) throw ApiError.notFound('Report not found');
      throw error;
    }
  },

  async listAudit(page: number, pageSize: number) {
    const [total, items] = await Promise.all([
      prisma.adminAuditLog.count(),
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { admin: { select: { name: true, email: true } } },
      }),
    ]);
    return { total, page, pageSize, items };
  },

  async listPlans() {
    const plans = await prisma.subscriptionPlan.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return plans.map(toPlanJson);
  },

  async createPlan(context: AuditContext, input: SubscriptionPlanInput) {
    try {
      const plan = await prisma.subscriptionPlan.create({ data: planData(input) });
      await audit(context, 'plan.created', { type: 'plan', id: plan.id }, { slug: plan.slug });
      return toPlanJson(plan);
    } catch (error) {
      if (isKnown(error, 'P2002')) throw ApiError.conflict('A plan with this slug already exists');
      throw error;
    }
  },

  async updatePlan(context: AuditContext, id: string, input: SubscriptionPlanInput) {
    try {
      const plan = await prisma.subscriptionPlan.update({ where: { id }, data: planData(input) });
      await audit(context, 'plan.updated', { type: 'plan', id }, { slug: plan.slug });
      return toPlanJson(plan);
    } catch (error) {
      if (isKnown(error, 'P2025')) throw ApiError.notFound('Plan not found');
      if (isKnown(error, 'P2002')) throw ApiError.conflict('A plan with this slug already exists');
      throw error;
    }
  },

  async deletePlan(context: AuditContext, id: string) {
    try {
      const plan = await prisma.subscriptionPlan.delete({ where: { id } });
      await audit(context, 'plan.deleted', { type: 'plan', id }, { slug: plan.slug });
      return { deleted: true };
    } catch (error) {
      if (isKnown(error, 'P2025')) throw ApiError.notFound('Plan not found');
      throw error;
    }
  },
};

function planData(input: SubscriptionPlanInput) {
  return {
    name: input.name,
    slug: input.slug,
    description: input.description ?? null,
    priceMonthly: input.priceMonthly,
    priceYearly: input.priceYearly,
    currency: input.currency,
    features: input.features,
    maxReminders: input.maxReminders,
    isActive: input.isActive,
    isPopular: input.isPopular,
    sortOrder: input.sortOrder,
  };
}

function toPlanJson(plan: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceMonthly: { toString(): string } | number | string;
  priceYearly: { toString(): string } | number | string;
  currency: string;
  features: string[];
  maxReminders: number | null;
  isActive: boolean;
  isPopular: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: plan.id,
    name: plan.name,
    slug: plan.slug,
    description: plan.description,
    priceMonthly: Number(plan.priceMonthly),
    priceYearly: Number(plan.priceYearly),
    currency: plan.currency,
    features: plan.features,
    maxReminders: plan.maxReminders,
    isActive: plan.isActive,
    isPopular: plan.isPopular,
    sortOrder: plan.sortOrder,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

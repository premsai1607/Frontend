import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';
import type { ReportInput } from './safety.schema.js';

const publicUserSelect = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

const orderedPair = (left: string, right: string) =>
  left < right ? { userAId: left, userBId: right } : { userAId: right, userBId: left };

/** Everyone this user blocked, plus everyone who blocked this user. */
export async function blockedIdsFor(userId: string) {
  const rows = await prisma.userBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return rows.map((row) => (row.blockerId === userId ? row.blockedId : row.blockerId));
}

/** True when either person has blocked the other. */
export async function isBlockedBetween(left: string, right: string) {
  const row = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: left, blockedId: right },
        { blockerId: right, blockedId: left },
      ],
    },
    select: { blockerId: true },
  });
  return row != null;
}

async function findTarget(userId: string, username: string) {
  const target = await prisma.user.findUnique({ where: { username }, select: publicUserSelect });
  if (!target) throw ApiError.notFound('No account with that username');
  if (target.id === userId) throw ApiError.badRequest('You cannot do this to yourself');
  return target;
}

export const safetyService = {
  async listBlocked(userId: string) {
    const rows = await prisma.userBlock.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: 'desc' },
      include: { blocked: { select: publicUserSelect } },
    });
    return rows.map((row) => row.blocked);
  },

  /** Blocks someone and cuts every tie: friendship, pending requests and open shared reminders. */
  async block(userId: string, username: string) {
    const target = await findTarget(userId, username);
    const now = new Date();
    await prisma.$transaction([
      prisma.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: target.id } },
        create: { blockerId: userId, blockedId: target.id },
        update: {},
      }),
      prisma.friendship.deleteMany({ where: orderedPair(userId, target.id) }),
      prisma.friendRequest.updateMany({
        where: {
          status: 'PENDING',
          OR: [
            { senderId: userId, receiverId: target.id },
            { senderId: target.id, receiverId: userId },
          ],
        },
        data: { status: 'CANCELLED', respondedAt: now },
      }),
      prisma.sharedReminder.updateMany({
        where: { senderId: target.id, recipientId: userId, status: 'Sent' },
        data: { status: 'Declined' },
      }),
    ]);
    return target;
  },

  async unblock(userId: string, username: string) {
    const target = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (!target) return;
    await prisma.userBlock.deleteMany({ where: { blockerId: userId, blockedId: target.id } });
  },

  async report(userId: string, input: ReportInput) {
    const target = await findTarget(userId, input.username);

    // One open report per person is enough for staff to act on; repeats update it.
    const open = await prisma.userReport.findFirst({
      where: { reporterId: userId, reportedId: target.id, status: 'OPEN' },
      select: { id: true },
    });
    const report = open
      ? await prisma.userReport.update({
          where: { id: open.id },
          data: { reason: input.reason, details: input.details ?? null },
          select: { id: true, status: true, createdAt: true },
        })
      : await prisma.userReport.create({
          data: {
            reporterId: userId,
            reportedId: target.id,
            reason: input.reason,
            details: input.details,
          },
          select: { id: true, status: true, createdAt: true },
        });

    if (input.block) await this.block(userId, input.username);
    return { ...report, blocked: input.block };
  },
};

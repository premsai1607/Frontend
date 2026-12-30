import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';
import { isBlockedBetween } from '../safety/safety.service.js';

/** After someone declines, the sender must wait this long before asking again. */
const DECLINE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const publicUserSelect = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

type PublicUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

const orderedPair = (left: string, right: string) =>
  left < right
    ? { userAId: left, userBId: right }
    : { userAId: right, userBId: left };

const toRequest = (id: string, createdAt: Date, user: PublicUser) => ({
  id,
  createdAt,
  user,
});

async function findByUsername(username: string) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { ...publicUserSelect, status: true },
  });
  if (!user || user.status !== 'ACTIVE') throw ApiError.notFound('No account with that username');
  const { status: _status, ...publicUser } = user;
  return publicUser;
}

export const connectionsService = {
  async areFriends(userId: string, otherUserId: string) {
    if (userId === otherUserId) return false;
    const row = await prisma.friendship.findUnique({
      where: { userAId_userBId: orderedPair(userId, otherUserId) },
      select: { userAId: true },
    });
    return row != null;
  },

  async listFriends(userId: string) {
    const rows = await prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      orderBy: { createdAt: 'desc' },
      include: {
        userA: { select: publicUserSelect },
        userB: { select: publicUserSelect },
      },
    });
    return rows.map((row) => (row.userAId === userId ? row.userB : row.userA));
  },

  async listRequests(userId: string) {
    const [incoming, outgoing] = await Promise.all([
      prisma.friendRequest.findMany({
        where: { receiverId: userId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: { sender: { select: publicUserSelect } },
      }),
      prisma.friendRequest.findMany({
        where: { senderId: userId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: { receiver: { select: publicUserSelect } },
      }),
    ]);

    return {
      incoming: incoming.map((row) => toRequest(row.id, row.createdAt, row.sender)),
      outgoing: outgoing.map((row) => toRequest(row.id, row.createdAt, row.receiver)),
    };
  },

  async sendRequest(userId: string, username: string) {
    const target = await findByUsername(username);
    if (target.id === userId) throw ApiError.badRequest('You cannot add yourself');
    // Same answer as a missing account, so a blocked person cannot tell they were blocked.
    if (await isBlockedBetween(userId, target.id)) {
      throw ApiError.notFound('No account with that username');
    }
    if (await this.areFriends(userId, target.id)) {
      throw ApiError.conflict('You are already friends');
    }

    const reverse = await prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: target.id, receiverId: userId } },
      select: { status: true },
    });
    if (reverse?.status === 'PENDING') {
      throw ApiError.conflict('This person already sent you a request');
    }

    const existing = await prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: userId, receiverId: target.id } },
    });
    if (existing?.status === 'PENDING') {
      return toRequest(existing.id, existing.createdAt, target);
    }
    if (
      existing?.status === 'DECLINED' &&
      existing.respondedAt &&
      Date.now() - existing.respondedAt.getTime() < DECLINE_COOLDOWN_MS
    ) {
      throw new ApiError(429, 'You cannot send this person another request yet');
    }

    const request = existing
      ? await prisma.friendRequest.update({
          where: { id: existing.id },
          data: { status: 'PENDING', respondedAt: null, createdAt: new Date() },
        })
      : await prisma.friendRequest.create({
          data: { senderId: userId, receiverId: target.id },
        });

    return toRequest(request.id, request.createdAt, target);
  },

  async acceptRequest(userId: string, requestId: string) {
    return prisma.$transaction(async (tx) => {
      const request = await tx.friendRequest.findFirst({
        where: { id: requestId, receiverId: userId, status: 'PENDING' },
        include: { sender: { select: publicUserSelect } },
      });
      if (!request) throw ApiError.notFound('Friend request not found');

      await tx.friendRequest.update({
        where: { id: request.id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });
      const pair = orderedPair(userId, request.senderId);
      await tx.friendship.upsert({
        where: { userAId_userBId: pair },
        create: pair,
        update: {},
      });
      return request.sender;
    });
  },

  async declineRequest(userId: string, requestId: string) {
    const result = await prisma.friendRequest.updateMany({
      where: { id: requestId, receiverId: userId, status: 'PENDING' },
      data: { status: 'DECLINED', respondedAt: new Date() },
    });
    if (result.count === 0) throw ApiError.notFound('Friend request not found');
  },

  async cancelRequest(userId: string, requestId: string) {
    const result = await prisma.friendRequest.updateMany({
      where: { id: requestId, senderId: userId, status: 'PENDING' },
      data: { status: 'CANCELLED', respondedAt: new Date() },
    });
    if (result.count === 0) throw ApiError.notFound('Friend request not found');
  },

  async removeFriend(userId: string, username: string) {
    const friend = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (!friend) return;
    await prisma.friendship.deleteMany({ where: orderedPair(userId, friend.id) });
  },
};

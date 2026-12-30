import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';
import { connectionsService } from '../connections/connections.service.js';
import { isBlockedBetween } from '../safety/safety.service.js';

/** A sender can nudge the same reminder at most once an hour. */
const NUDGE_COOLDOWN_MS = 60 * 60 * 1000;
import type {
  SendSharedReminderInput,
  SharedBox,
  SharedStatusUpdate,
} from './shared-reminders.schema.js';

const personSelect = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

const includePeople = {
  sender: { select: personSelect },
  recipient: { select: personSelect },
} as const;

type SharedRow = {
  id: string;
  title: string;
  dueAt: Date;
  status: 'Sent' | 'Accepted' | 'Declined' | 'Done';
  lastNudgedAt: Date | null;
  createdAt: Date;
  senderId: string;
  recipientId: string;
  sender: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  };
  recipient: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  };
};

const toJson = (row: SharedRow, box: SharedBox) => ({
  id: row.id,
  title: row.title,
  dueAt: row.dueAt.toISOString(),
  status: row.status,
  lastNudgedAt: row.lastNudgedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  person: box === 'sent' ? row.recipient : row.sender,
});

async function requireVisible(userId: string, id: string) {
  const row = await prisma.sharedReminder.findUnique({
    where: { id },
    include: includePeople,
  });
  if (!row || (row.senderId !== userId && row.recipientId !== userId)) {
    throw ApiError.notFound('Shared reminder not found');
  }
  return row;
}

export const sharedRemindersService = {
  async list(userId: string, box: SharedBox) {
    const rows = await prisma.sharedReminder.findMany({
      where: box === 'sent' ? { senderId: userId } : { recipientId: userId },
      orderBy: { dueAt: 'asc' },
      include: includePeople,
    });
    return rows.map((row) => toJson(row, box));
  },

  async send(senderId: string, input: SendSharedReminderInput) {
    const recipient = await prisma.user.findUnique({
      where: { username: input.recipientUsername },
      select: personSelect,
    });
    if (!recipient) throw ApiError.notFound('No account with that username');
    if (recipient.id === senderId) {
      throw ApiError.badRequest('You cannot send a reminder to yourself');
    }
    if (
      (await isBlockedBetween(senderId, recipient.id)) ||
      !(await connectionsService.areFriends(senderId, recipient.id))
    ) {
      throw ApiError.forbidden('You can only send reminders to friends');
    }

    const row = await prisma.sharedReminder.create({
      data: {
        senderId,
        recipientId: recipient.id,
        title: input.title,
        dueAt: input.dueAt,
      },
      include: includePeople,
    });
    return toJson(row, 'sent');
  },

  async updateStatus(userId: string, id: string, status: SharedStatusUpdate) {
    const row = await requireVisible(userId, id);
    if ((status === 'Accepted' || status === 'Declined') && row.recipientId !== userId) {
      throw ApiError.forbidden('Only the recipient can answer this reminder');
    }
    if ((status === 'Accepted' || status === 'Declined') && row.status !== 'Sent') {
      throw ApiError.badRequest('This reminder was already answered');
    }
    if (row.status === 'Declined') {
      throw ApiError.badRequest('This reminder was declined');
    }
    if (row.status === 'Done' && status !== 'Done') {
      throw ApiError.badRequest('This reminder is already finished');
    }

    const updated = await prisma.sharedReminder.update({
      where: { id: row.id },
      data: { status },
      include: includePeople,
    });
    return toJson(updated, updated.senderId === userId ? 'sent' : 'received');
  },

  async remind(senderId: string, id: string) {
    const row = await prisma.sharedReminder.findFirst({
      where: { id, senderId },
      select: { id: true, status: true, lastNudgedAt: true, recipientId: true },
    });
    if (!row) throw ApiError.notFound('Shared reminder not found');
    if (row.status === 'Done' || row.status === 'Declined') {
      throw ApiError.badRequest('This reminder is already finished');
    }
    if (row.lastNudgedAt && Date.now() - row.lastNudgedAt.getTime() < NUDGE_COOLDOWN_MS) {
      throw new ApiError(429, 'You already nudged them recently. Try again in an hour.');
    }
    if (await isBlockedBetween(senderId, row.recipientId)) {
      throw ApiError.notFound('Shared reminder not found');
    }
    await prisma.sharedReminder.update({
      where: { id: row.id },
      data: { lastNudgedAt: new Date() },
    });
  },

  async remove(senderId: string, id: string) {
    await prisma.sharedReminder.deleteMany({ where: { id, senderId } });
  },
};

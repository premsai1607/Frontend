import { prisma } from '../../lib/prisma.js';

const personSelect = { name: true, username: true } as const;

const endOfToday = () => {
  const date = new Date();
  date.setHours(24, 0, 0, 0);
  return date;
};

export type AppNotification = {
  id: string;
  kind: 'friend_request' | 'shared_reminder' | 'remind' | 'reminder';
  title: string;
  body: string;
  at: string;
};

export const notificationsService = {
  async list(userId: string): Promise<{ items: AppNotification[] }> {
    const [requests, shared, reminders] = await Promise.all([
      prisma.friendRequest.findMany({
        where: { receiverId: userId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: { sender: { select: personSelect } },
      }),
      prisma.sharedReminder.findMany({
        where: { recipientId: userId, status: { in: ['Sent', 'Accepted'] } },
        orderBy: { updatedAt: 'desc' },
        include: { sender: { select: personSelect } },
      }),
      prisma.reminder.findMany({
        where: { userId, completed: false, dueAt: { lt: endOfToday() } },
        orderBy: { dueAt: 'asc' },
        take: 20,
        select: { id: true, title: true, dueAt: true },
      }),
    ]);

    const items: AppNotification[] = [
      ...requests.map((request) => ({
        id: `friend-${request.id}`,
        kind: 'friend_request' as const,
        title: 'Friend request',
        body: `${request.sender.name} (@${request.sender.username}) wants to add you`,
        at: request.createdAt.toISOString(),
      })),
      ...shared.map((reminder) => ({
        id: `shared-${reminder.id}`,
        kind: (reminder.lastNudgedAt ? 'remind' : 'shared_reminder') as AppNotification['kind'],
        title: reminder.lastNudgedAt ? 'Remind' : 'Shared reminder',
        body: reminder.lastNudgedAt
          ? `${reminder.sender.name} reminded you about "${reminder.title}"`
          : `${reminder.sender.name} sent you "${reminder.title}"`,
        at: (reminder.lastNudgedAt ?? reminder.createdAt).toISOString(),
      })),
      ...reminders.map((reminder) => ({
        id: `reminder-${reminder.id}`,
        kind: 'reminder' as const,
        title: 'Due reminder',
        body: reminder.title,
        at: reminder.dueAt.toISOString(),
      })),
    ];

    items.sort((left, right) => right.at.localeCompare(left.at));
    return { items };
  },
};

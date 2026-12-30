import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';

/** Upper bound per account, so one account cannot fill the database. */
const MAX_REMINDERS_PER_USER = 5000;
import type {
  CreateReminderInput,
  ReminderFilter,
  UpdateReminderInput,
} from './reminders.schema.js';

const startOfDay = (offsetDays: number) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const whereForFilter = (userId: string, filter: ReminderFilter) => {
  const today = startOfDay(0);
  const tomorrow = startOfDay(1);

  if (filter === 'today') {
    return { userId, completed: false, dueAt: { gte: today, lt: tomorrow } };
  }
  if (filter === 'upcoming') {
    return { userId, completed: false, dueAt: { gte: tomorrow } };
  }
  if (filter === 'overdue') {
    return { userId, completed: false, dueAt: { lt: today } };
  }
  if (filter === 'done') {
    return { userId, completed: true };
  }
  return { userId };
};

const toJson = (reminder: {
  id: string;
  title: string;
  dueAt: Date;
  category: string;
  priority: string;
  repeat: string;
  amount: { toString(): string } | null;
  note: string | null;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  id: reminder.id,
  title: reminder.title,
  dueAt: reminder.dueAt.toISOString(),
  category: reminder.category,
  priority: reminder.priority,
  repeat: reminder.repeat,
  amount: reminder.amount == null ? null : Number(reminder.amount.toString()),
  note: reminder.note,
  completed: reminder.completed,
  createdAt: reminder.createdAt.toISOString(),
  updatedAt: reminder.updatedAt.toISOString(),
});

const requireOwned = async (userId: string, reminderId: string) => {
  const reminder = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
  });
  if (!reminder) throw ApiError.notFound('Reminder not found');
  return reminder;
};

export const remindersService = {
  async list(userId: string, filter: ReminderFilter) {
    const reminders = await prisma.reminder.findMany({
      where: whereForFilter(userId, filter),
      orderBy: { dueAt: 'asc' },
    });
    return reminders.map(toJson);
  },

  async create(userId: string, input: CreateReminderInput) {
    const count = await prisma.reminder.count({ where: { userId } });
    if (count >= MAX_REMINDERS_PER_USER) {
      throw ApiError.badRequest('You have reached the reminder limit. Delete some old reminders first.');
    }
    const reminder = await prisma.reminder.create({
      data: {
        userId,
        title: input.title,
        dueAt: input.dueAt,
        category: input.category,
        priority: input.priority,
        repeat: input.repeat,
        amount: input.amount ?? null,
        note: input.note ?? null,
        completed: input.completed,
      },
    });
    return toJson(reminder);
  },

  async update(userId: string, reminderId: string, input: UpdateReminderInput) {
    await requireOwned(userId, reminderId);
    const reminder = await prisma.reminder.update({
      where: { id: reminderId },
      data: input,
    });
    return toJson(reminder);
  },

  async remove(userId: string, reminderId: string) {
    await prisma.reminder.deleteMany({ where: { id: reminderId, userId } });
  },
};

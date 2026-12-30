import { z } from 'zod';

export const CATEGORIES = ['Bills', 'Personal', 'Work', 'Health', 'Recharge', 'Shopping'] as const;
export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export const REPEAT_INTERVALS = ['none', 'daily', 'weekly', 'monthly', 'yearly'] as const;

const reminderFields = {
  title: z.string().trim().min(1).max(200),
  dueAt: z.coerce
    .date()
    .refine((date) => date.getFullYear() >= 2000 && date.getFullYear() <= 2100, 'Pick a date between 2000 and 2100'),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  repeat: z.enum(REPEAT_INTERVALS),
  // Fits the database column, Decimal(12, 2).
  amount: z.number().nonnegative().max(9_999_999_999.99).nullable(),
  note: z.string().trim().max(1000).nullable(),
  completed: z.boolean(),
};

export const createReminderSchema = z.object({
  ...reminderFields,
  priority: reminderFields.priority.default('Medium'),
  repeat: reminderFields.repeat.default('none'),
  amount: reminderFields.amount.optional(),
  note: reminderFields.note.optional(),
  completed: reminderFields.completed.default(false),
});

export const updateReminderSchema = z.object(reminderFields).partial();

export const listRemindersQuery = z.object({
  filter: z.enum(['today', 'upcoming', 'overdue', 'done', 'all']).default('all'),
});

export const reminderIdParams = z.object({
  id: z.string().uuid(),
});

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;
export type ReminderFilter = z.infer<typeof listRemindersQuery>['filter'];

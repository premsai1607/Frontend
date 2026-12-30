import { z } from 'zod';
import { usernameSchema } from '../auth/auth.schema.js';

export const SHARED_STATUSES = ['Sent', 'Accepted', 'Declined', 'Done'] as const;

export const sendSharedReminderSchema = z.object({
  recipientUsername: usernameSchema,
  title: z.string().trim().min(1).max(200),
  dueAt: z.coerce
    .date()
    .refine((date) => date.getFullYear() >= 2000 && date.getFullYear() <= 2100, 'Pick a date between 2000 and 2100'),
});

export const updateStatusSchema = z.object({
  status: z.enum(['Accepted', 'Declined', 'Done']),
});

export const listSharedQuery = z.object({
  box: z.enum(['sent', 'received']).default('sent'),
});

export const sharedReminderIdParams = z.object({
  id: z.string().uuid(),
});

export type SendSharedReminderInput = z.infer<typeof sendSharedReminderSchema>;
export type SharedStatusUpdate = z.infer<typeof updateStatusSchema>['status'];
export type SharedBox = z.infer<typeof listSharedQuery>['box'];

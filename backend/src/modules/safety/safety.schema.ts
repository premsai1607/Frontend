import { z } from 'zod';
import { usernameSchema } from '../auth/auth.schema.js';

export const REPORT_REASONS = ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'IMPERSONATION', 'OTHER'] as const;

export const blockSchema = z.object({
  username: usernameSchema,
});

export const unblockParams = z.object({
  username: usernameSchema,
});

export const reportSchema = z.object({
  username: usernameSchema,
  reason: z.enum(REPORT_REASONS),
  details: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((value) => value || undefined),
  /** Also block the person in the same step. */
  block: z.boolean().default(false),
});

export type ReportInput = z.infer<typeof reportSchema>;

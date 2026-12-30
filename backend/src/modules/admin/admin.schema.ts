import { z } from 'zod';
import { newPasswordSchema } from '../auth/auth.schema.js';

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(128),
});

export const adminChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: newPasswordSchema.refine((value) => value.length >= 12, {
    message: 'Admin passwords must be at least 12 characters',
  }),
});

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(40)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens');

export const subscriptionPlanSchema = z.object({
  name: z.string().trim().min(1).max(60),
  slug: slugSchema,
  description: z
    .string()
    .trim()
    .max(280)
    .optional()
    .or(z.literal(''))
    .transform((value) => value || undefined),
  priceMonthly: z.coerce.number().min(0).max(10_000_000),
  priceYearly: z.coerce.number().min(0).max(10_000_000),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code').default('INR'),
  features: z
    .union([z.array(z.string()), z.string()])
    .transform((value) => {
      const lines = Array.isArray(value) ? value : value.split(/\r?\n|,/);
      return lines.map((line) => line.trim()).filter(Boolean);
    })
    .pipe(z.array(z.string().min(1).max(120)).max(20)),
  maxReminders: z
    .union([z.coerce.number().int().positive().max(1_000_000), z.literal(''), z.null()])
    .optional()
    .transform((value) => (value === '' || value == null ? null : value)),
  isActive: z.boolean().default(true),
  isPopular: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

export const idParams = z.object({
  id: z.uuid(),
});

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(25);

export const listUsersQuery = z.object({
  q: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((value) => value || undefined),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'ALL']).default('ALL'),
  page,
  pageSize,
});

export const suspendUserSchema = z.object({
  reason: z.string().trim().min(3, 'Give a short reason').max(500),
});

export const listReportsQuery = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'DISMISSED', 'ALL']).default('OPEN'),
  page,
  pageSize,
});

export const updateReportSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'DISMISSED']),
  adminNote: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((value) => value || undefined),
});

export const listAuditQuery = z.object({
  page,
  pageSize,
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type SubscriptionPlanInput = z.infer<typeof subscriptionPlanSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
export type ListReportsQuery = z.infer<typeof listReportsQuery>;
export type UpdateReportInput = z.infer<typeof updateReportSchema>;

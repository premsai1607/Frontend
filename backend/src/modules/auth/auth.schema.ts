import { z } from 'zod';
import { USERNAME_REGEX, normalizeUsername } from '../../utils/username.js';

export const usernameSchema = z
  .string()
  .max(40)
  .transform(normalizeUsername)
  .pipe(z.string().regex(USERNAME_REGEX, 'Invalid username'));

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** Rules for every new password: signup, reset and change. */
export const newPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or fewer')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Password must contain at least one letter and one number',
  });

export const codeSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  username: usernameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

export const verifySignupSchema = z.object({
  email: emailSchema,
  code: codeSchema,
});

export const loginSchema = z.object({
  // Accepts either a @username or an email address.
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  password: newPasswordSchema,
});

export const usernameAvailabilityQuery = z.object({
  username: usernameSchema,
  name: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((value) => value || undefined),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type VerifySignupInput = z.infer<typeof verifySignupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

import { z } from 'zod';
import { newPasswordSchema, usernameSchema } from '../auth/auth.schema.js';

// Email is not editable here: changing it without proving the new address would let anyone
// point an account at an inbox they do not own. Users who need a new email contact support.
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    username: usernameSchema,
  })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const searchUsersQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters').max(30),
});

export const deleteAccountSchema = z.object({
  // The user's password, so a stolen unlocked phone cannot wipe the account in one tap.
  password: z.string().min(1).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: newPasswordSchema,
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

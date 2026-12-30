import { z } from 'zod';
import { usernameSchema } from '../auth/auth.schema.js';

export const sendRequestSchema = z.object({
  username: usernameSchema,
});

export const requestIdParams = z.object({
  id: z.string().uuid(),
});

export const friendUsernameParams = z.object({
  username: usernameSchema,
});

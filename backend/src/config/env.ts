import 'dotenv/config';
import { z } from 'zod';

const optionalString = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .transform((value) => value || undefined);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('30d'),
  ADMIN_JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:5173'),
  /// Number of reverse proxies in front of the API (e.g. 1 behind Nginx / a load balancer).
  /// Needed so rate limits see the real client IP. Leave 0 when the API is exposed directly.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  UPLOAD_DIR: z.string().default('uploads'),
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: optionalString,
  SMTP_PASS: z.string().optional().or(z.literal('')).transform((value) => value || undefined),
  SMTP_FROM: z.string().trim().default('Yaad <noreply@yaad.app>'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

const data = parsed.data;
const corsOrigins = data.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (data.NODE_ENV === 'production') {
  const problems: string[] = [];
  if (/change-me/i.test(data.JWT_SECRET)) problems.push('JWT_SECRET still has the example value');
  if (!data.SMTP_HOST) problems.push('SMTP_HOST is required so users get signup and reset codes');
  if (corsOrigins.includes('*')) problems.push('CORS_ORIGINS must list exact origins, not "*"');
  if (problems.length) {
    console.error(`Refusing to start in production:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

export const env = {
  ...data,
  corsOrigins,
  isProduction: data.NODE_ENV === 'production',
};

import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../utils/api-error.js';
import { codesMatch, hashCode, newCode } from '../../utils/codes.js';
import { sendPasswordResetCode, sendSignupCode } from '../../utils/mail.js';
import { hashPassword, verifyPassword, verifyPasswordTimingSafe } from '../../utils/password.js';
import { signToken } from '../../utils/jwt.js';
import { hit } from '../../middleware/rate-limit.js';
import { normalizeUsername, suggestUsernames } from '../../utils/username.js';
import type {
  LoginInput,
  ResetPasswordInput,
  SignupInput,
  VerifySignupInput,
} from './auth.schema.js';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const SIGNUP_PURPOSE = 'signup';
const RESET_PURPOSE = 'reset';

export const userSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatarUrl: true,
} as const;

const isUniqueConflict = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export const issueSession = (user: {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  tokenVersion: number;
}) => ({
  token: signToken('app', { sub: user.id, tv: user.tokenVersion }),
  user: {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl,
  },
});

const usernameTaken = async (username: string, name?: string) => {
  const { suggestions } = await authService.checkUsername(username, name);
  return new ApiError(409, 'This username has been taken', { field: 'username', suggestions });
};

export const authService = {
  async requestSignupCode(input: SignupInput) {
    // At most 5 codes an hour to one address, so the API cannot be used to spam an inbox.
    hit(`signup-email:${input.email}`, 5, 60 * 60 * 1000, 'Too many codes sent to this email. Try again later.');

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: input.email }, { username: input.username }] },
      select: { email: true, username: true },
    });
    if (existing?.email === input.email) {
      throw ApiError.conflict('This email is already registered');
    }
    if (existing?.username === input.username) {
      throw await usernameTaken(input.username, input.name);
    }

    const held = await prisma.signupChallenge.findFirst({
      where: {
        username: input.username,
        email: { not: input.email },
        expiresAt: { gt: new Date() },
      },
      select: { email: true },
    });
    if (held) throw await usernameTaken(input.username, input.name);

    const current = await prisma.signupChallenge.findUnique({ where: { email: input.email } });
    if (current && Date.now() - current.sentAt.getTime() < RESEND_WAIT_MS) {
      throw new ApiError(429, 'Please wait a minute before requesting another code');
    }

    const code = newCode();
    const passwordHash = await hashPassword(input.password);
    const challenge = {
      name: input.name,
      username: input.username,
      passwordHash,
      codeHash: hashCode(code, SIGNUP_PURPOSE),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
      attempts: 0,
      sentAt: new Date(),
    };
    await prisma.signupChallenge.upsert({
      where: { email: input.email },
      update: challenge,
      create: { email: input.email, ...challenge },
    });

    try {
      await sendSignupCode(input.email, code);
    } catch (error) {
      await prisma.signupChallenge.delete({ where: { email: input.email } }).catch(() => undefined);
      if (error instanceof ApiError) throw error;
      console.error('Signup email failed', error);
      throw new ApiError(503, 'Could not send the verification email');
    }

    return { sent: true, email: input.email };
  },

  async verifySignupCode(input: VerifySignupInput) {
    const challenge = await prisma.signupChallenge.findUnique({ where: { email: input.email } });
    if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
      if (challenge) await prisma.signupChallenge.delete({ where: { email: input.email } }).catch(() => undefined);
      throw ApiError.badRequest('That code has expired. Request a new one.');
    }
    if (challenge.attempts >= MAX_ATTEMPTS) {
      await prisma.signupChallenge.delete({ where: { email: input.email } }).catch(() => undefined);
      throw ApiError.badRequest('Too many tries. Request a new code.');
    }
    if (!codesMatch(input.code, challenge.codeHash, SIGNUP_PURPOSE)) {
      await prisma.signupChallenge.update({
        where: { email: input.email },
        data: { attempts: { increment: 1 } },
      });
      throw ApiError.badRequest('That code is incorrect');
    }

    try {
      const user = await prisma.user.create({
        data: {
          name: challenge.name,
          username: challenge.username,
          email: challenge.email,
          passwordHash: challenge.passwordHash,
          emailVerified: true,
          lastLoginAt: new Date(),
        },
        select: { ...userSelect, tokenVersion: true },
      });
      await prisma.signupChallenge.delete({ where: { email: input.email } }).catch(() => undefined);
      return issueSession(user);
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
      throw ApiError.conflict('This email or username is already registered');
    }
  },

  async login(input: LoginInput) {
    const identifier = input.identifier.trim();
    const isEmail = identifier.includes('@');
    const key = isEmail ? identifier.toLowerCase() : normalizeUsername(identifier);

    // Ten wrong guesses per account per 15 minutes, from any number of IPs.
    hit(`login-account:${key}`, 10, 15 * 60 * 1000, 'Too many sign-in attempts. Wait 15 minutes or reset your password.');

    const user = await prisma.user.findUnique({
      where: isEmail ? { email: key } : { username: key },
    });

    // Always run bcrypt, so the response time does not reveal whether the account exists.
    const passwordOk = await verifyPasswordTimingSafe(input.password, user?.passwordHash);
    if (!user || !passwordOk) {
      throw ApiError.unauthorized('Incorrect username or password');
    }
    if (!user.emailVerified) {
      throw ApiError.forbidden('Verify your email before signing in');
    }
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'This account has been suspended. Contact support for help.', {
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return issueSession(user);
  },

  /** Always answers the same way, so it cannot be used to find out who has an account. */
  async requestPasswordReset(email: string) {
    hit(`reset-email:${email}`, 5, 60 * 60 * 1000, 'Too many reset requests. Try again later.');
    const response = { sent: true as const, email };

    const user = await prisma.user.findUnique({
      where: { email },
      select: { status: true },
    });
    if (!user || user.status !== 'ACTIVE') return response;

    const current = await prisma.passwordReset.findUnique({ where: { email } });
    if (current && Date.now() - current.sentAt.getTime() < RESEND_WAIT_MS) return response;

    const code = newCode();
    const reset = {
      codeHash: hashCode(code, RESET_PURPOSE),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
      attempts: 0,
      sentAt: new Date(),
    };
    await prisma.passwordReset.upsert({
      where: { email },
      update: reset,
      create: { email, ...reset },
    });

    try {
      await sendPasswordResetCode(email, code);
    } catch (error) {
      console.error('Password reset email failed', error);
      await prisma.passwordReset.delete({ where: { email } }).catch(() => undefined);
    }
    return response;
  },

  async resetPassword(input: ResetPasswordInput) {
    const invalid = () => ApiError.badRequest('That code is incorrect or has expired. Request a new one.');

    const reset = await prisma.passwordReset.findUnique({ where: { email: input.email } });
    if (!reset || reset.expiresAt.getTime() <= Date.now()) {
      if (reset) await prisma.passwordReset.delete({ where: { email: input.email } }).catch(() => undefined);
      throw invalid();
    }
    if (reset.attempts >= MAX_ATTEMPTS) {
      await prisma.passwordReset.delete({ where: { email: input.email } }).catch(() => undefined);
      throw ApiError.badRequest('Too many tries. Request a new code.');
    }
    if (!codesMatch(input.code, reset.codeHash, RESET_PURPOSE)) {
      await prisma.passwordReset.update({
        where: { email: input.email },
        data: { attempts: { increment: 1 } },
      });
      throw ApiError.badRequest('That code is incorrect');
    }

    const passwordHash = await hashPassword(input.password);
    const [user] = await prisma.$transaction([
      prisma.user.update({
        where: { email: input.email },
        // A new token version signs out every device that used the old password.
        data: { passwordHash, tokenVersion: { increment: 1 }, lastLoginAt: new Date() },
        select: { ...userSelect, tokenVersion: true, status: true },
      }),
      prisma.passwordReset.delete({ where: { email: input.email } }),
    ]);
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'This account has been suspended. Contact support for help.', {
        code: 'ACCOUNT_SUSPENDED',
      });
    }
    return issueSession(user);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw ApiError.notFound('Account not found');
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw ApiError.badRequest('Your current password is incorrect', { field: 'currentPassword' });
    }
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      select: { ...userSelect, tokenVersion: true },
    });
    // This device gets a fresh token; every other device is signed out.
    return issueSession(updated);
  },

  async signOutEverywhere(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
  },

  async checkUsername(username: string, name?: string) {
    const ideas = suggestUsernames(username, name);
    const rows = await prisma.user.findMany({
      where: { username: { in: [username, ...ideas] } },
      select: { username: true },
    });
    const taken = new Set(rows.map((row) => row.username));
    const available = !taken.has(username);

    return {
      username,
      available,
      suggestions: available ? [] : ideas.filter((idea) => !taken.has(idea)).slice(0, 4),
    };
  },
};

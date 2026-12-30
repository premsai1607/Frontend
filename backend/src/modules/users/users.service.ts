import fs from 'node:fs/promises';
import path from 'node:path';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/api-error.js';
import { verifyPassword } from '../../utils/password.js';
import { authService, userSelect } from '../auth/auth.service.js';
import { blockedIdsFor } from '../safety/safety.service.js';
import type { UpdateProfileInput } from './users.schema.js';

const isUniqueConflict = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

const storedFilename = (avatarUrl: string | null) => {
  if (!avatarUrl?.startsWith('/uploads/')) return null;
  const filename = path.basename(avatarUrl);
  if (!filename || filename === '.' || filename === '..') return null;
  return filename;
};

export const deleteStoredAvatar = async (avatarUrl: string | null) => {
  const filename = storedFilename(avatarUrl);
  if (!filename) return;
  await fs.unlink(path.join(env.UPLOAD_DIR, filename)).catch(() => undefined);
};

/** Removes a user and everything they own. Database relations cascade; the photo file is removed here. */
export async function eraseUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarUrl: true, email: true },
  });
  if (!user) throw ApiError.notFound('Account not found');

  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { email: user.email } }),
    prisma.signupChallenge.deleteMany({ where: { email: user.email } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  await deleteStoredAvatar(user.avatarUrl);
}

export const usersService = {
  async getMe(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
    if (!user) throw ApiError.notFound('Account not found');
    return user;
  },

  async updateMe(userId: string, input: UpdateProfileInput) {
    try {
      return await prisma.user.update({
        where: { id: userId },
        data: input,
        select: userSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw ApiError.notFound('Account not found');
      }
      if (!isUniqueConflict(error) || !input.username) throw error;

      const { suggestions } = await authService.checkUsername(input.username, input.name);
      throw new ApiError(409, 'This username has been taken', {
        field: 'username',
        suggestions,
      });
    }
  },

  async setAvatar(userId: string, filename: string) {
    const current = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    if (!current) {
      await fs.unlink(path.join(env.UPLOAD_DIR, path.basename(filename))).catch(() => undefined);
      throw ApiError.notFound('Account not found');
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: `/uploads/${path.basename(filename)}` },
      select: userSelect,
    });
    if (current.avatarUrl && current.avatarUrl !== user.avatarUrl) {
      await deleteStoredAvatar(current.avatarUrl);
    }
    return user;
  },

  async removeAvatar(userId: string) {
    const current = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    if (!current) throw ApiError.notFound('Account not found');
    await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
    });
    await deleteStoredAvatar(current.avatarUrl);
  },

  async deleteAccount(userId: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) throw ApiError.notFound('Account not found');
    if (!(await verifyPassword(password, user.passwordHash))) {
      throw ApiError.badRequest('Your password is incorrect', { field: 'password' });
    }
    await eraseUser(userId);
  },

  async search(userId: string, query: string) {
    const q = query.replace(/^@+/, '').trim();
    if (q.length < 2) return [];
    const hidden = await blockedIdsFor(userId);
    return prisma.user.findMany({
      where: {
        id: { notIn: [userId, ...hidden] },
        status: 'ACTIVE',
        OR: [
          { username: { contains: q.toLowerCase() } },
          { name: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        avatarUrl: true,
      },
      orderBy: { username: 'asc' },
      take: 20,
    });
  },
};

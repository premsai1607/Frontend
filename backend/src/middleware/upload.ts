import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/**
 * Works out the real image type from the file's first bytes. The client's file name and
 * Content-Type are ignored, so a script or HTML page can never be stored as an "image".
 */
export function detectImageType(buffer: Buffer): '.jpg' | '.png' | '.webp' | '.heic' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return '.png';
  }
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return '.webp';
  }
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buffer.toString('ascii', 8, 12);
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) return '.heic';
  }
  return null;
}

const receiveAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1, fields: 5 },
}).single('avatar');

/** Accepts one avatar image, checks its bytes and saves it under a random name. */
export const avatarUpload: RequestHandler = (req, res, next) => {
  receiveAvatar(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        next(
          ApiError.badRequest(
            error.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 5 MB or smaller' : 'Could not read the upload'
          )
        );
        return;
      }
      next(error);
      return;
    }
    if (!req.file) {
      next();
      return;
    }

    const extension = detectImageType(req.file.buffer);
    if (!extension) {
      next(ApiError.badRequest('Only JPEG, PNG, WebP or HEIC images are allowed'));
      return;
    }

    const filename = `${crypto.randomUUID()}${extension}`;
    fs.promises
      .writeFile(path.join(env.UPLOAD_DIR, filename), req.file.buffer, { flag: 'wx' })
      .then(() => {
        req.file!.filename = filename;
        next();
      })
      .catch(next);
  });
};

/** Static options for /uploads: only image files, never a directory listing, never sniffed. */
export const uploadsStaticOptions = {
  index: false,
  dotfiles: 'deny' as const,
  maxAge: '7d',
  setHeaders: (res: { setHeader: (name: string, value: string) => void }) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
  },
};

import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from './api-error.js';

let transport: Transporter | null = null;

const getTransport = () => {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      // In production, refuse to send codes over an unencrypted connection.
      requireTLS: env.isProduction && env.SMTP_PORT !== 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transport;
};

async function sendCode(email: string, code: string, subject: string, text: string, devLabel: string) {
  if (!env.SMTP_HOST) {
    if (env.isProduction) {
      throw new ApiError(503, 'Email delivery is not configured');
    }
    console.log(`${devLabel} for ${email}: ${code}`);
    return;
  }

  await getTransport().sendMail({ from: env.SMTP_FROM, to: email, subject, text });
}

export function sendSignupCode(email: string, code: string) {
  return sendCode(
    email,
    code,
    'Your Yaad verification code',
    `Your Yaad verification code is ${code}. It expires in 10 minutes.\n\nIf you did not try to create an account, you can ignore this email.`,
    'Signup verification code'
  );
}

export function sendPasswordResetCode(email: string, code: string) {
  return sendCode(
    email,
    code,
    'Reset your Yaad password',
    `Your Yaad password reset code is ${code}. It expires in 10 minutes.\n\nIf you did not ask to reset your password, ignore this email. Your password stays the same.`,
    'Password reset code'
  );
}

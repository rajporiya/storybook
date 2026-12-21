import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// Always load backend/.env, even when the dev server is started from the repo root.
config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/storybook',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@zippix.local').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin12345',
  adminName: process.env.ADMIN_NAME ?? 'Platform Admin',
  adminJwtExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN ?? '12h',
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  emailFrom:
    process.env.EMAIL_FROM ??
    (process.env.SMTP_USER ? `StoryBook <${process.env.SMTP_USER.trim()}>` : 'StoryBook <no-reply@storybook.local>'),
  smtpHost: process.env.SMTP_HOST ?? '',
  smtpService: (process.env.SMTP_SERVICE ?? '').trim(),
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: (process.env.SMTP_USER ?? '').trim(),
  smtpPass: process.env.SMTP_PASS ?? process.env.SMTP_PASSWORD ?? '',
  digestEnabled: process.env.EMAIL_DIGESTS !== 'false',
  openaiApiKey: process.env.OPENAI_API_KEY ?? '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID ?? '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET ?? '').trim(),
  razorpayCurrency: (process.env.RAZORPAY_CURRENCY ?? 'INR').trim().toUpperCase() || 'INR',
  // Price is in the smallest currency unit: 39900 paise = ₹399.
  premiumPricePaise: Math.max(
    100,
    Math.round(Number(process.env.PREMIUM_PRICE_PAISE ?? 39900)) || 39900,
  ),
};

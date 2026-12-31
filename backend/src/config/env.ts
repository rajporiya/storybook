import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// Always load backend/.env, even when the dev server is started from the repo root.
config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

function numberEnv(name: string, fallback: number) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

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
  openaiTranscribeModel: process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-4o-mini-transcribe',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  geminiTranscribeModel: process.env.GEMINI_TRANSCRIBE_MODEL ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL ?? 'text-embedding-004',
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID ?? '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET ?? '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET ?? '').trim(),
  razorpayCurrency: (process.env.RAZORPAY_CURRENCY ?? 'INR').trim().toUpperCase() || 'INR',
  // Price is in the smallest currency unit: 39900 paise = ₹399.
  premiumPricePaise: Math.max(
    100,
    Math.round(Number(process.env.PREMIUM_PRICE_PAISE ?? 39900)) || 39900,
  ),
  premiumMonthlyPaise: Math.max(100, numberEnv('PREMIUM_MONTHLY_PAISE', numberEnv('PREMIUM_PRICE_PAISE', 39900))),
  premiumYearlyPaise: Math.max(100, numberEnv('PREMIUM_YEARLY_PAISE', 399000)),
  // AI-dependent features are on by default; set to false to disable without removing keys.
  semanticSearchEnabled: process.env.SEMANTIC_SEARCH !== 'false',
  // Local media storage directory (relative to backend/).
  mediaDir: process.env.MEDIA_DIR ?? 'storage/media',
  mediaSignSecret: process.env.MEDIA_SIGN_SECRET ?? process.env.JWT_SECRET ?? 'change-me-in-production',
  // Optional S3/R2-compatible endpoint details (kept for deployments that mount shared storage).
  mediaPublicBase: (process.env.MEDIA_PUBLIC_BASE ?? '').trim(),
  maxVoiceBytes: numberEnv('MAX_VOICE_BYTES', 25 * 1024 * 1024),
  // Web Push (VAPID). When empty, ephemeral keys are generated at boot for development.
  vapidPublicKey: (process.env.VAPID_PUBLIC_KEY ?? '').trim(),
  vapidPrivateKey: (process.env.VAPID_PRIVATE_KEY ?? '').trim(),
  vapidSubject: process.env.VAPID_SUBJECT ?? 'mailto:support@storybook.local',
  // Google OAuth (optional). Leave empty to hide the Google button.
  googleClientId: (process.env.GOOGLE_CLIENT_ID ?? '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET ?? '').trim(),
  // WhatsApp Cloud API (optional) for answering questions over WhatsApp.
  whatsappVerifyToken: (process.env.WHATSAPP_VERIFY_TOKEN ?? '').trim(),
  whatsappToken: (process.env.WHATSAPP_TOKEN ?? '').trim(),
  whatsappPhoneId: (process.env.WHATSAPP_PHONE_ID ?? '').trim(),
  // Default locale for new accounts.
  defaultLocale: process.env.DEFAULT_LOCALE ?? 'en',
};

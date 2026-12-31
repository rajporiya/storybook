import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { connectDb } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { onboardingRouter } from './routes/onboarding.js';
import { familyRouter } from './routes/family.js';
import { adminRouter } from './routes/admin.js';
import { notificationRouter } from './routes/notifications.js';
import { aiRouter } from './routes/ai.js';
import { publicRouter } from './routes/public.js';
import { paymentsRouter, paymentsWebhook } from './routes/payments.js';
import { chatRouter } from './routes/chat.js';
import { mediaRouter } from './routes/media.js';
import { startScheduler } from './services/scheduler.js';
import { initRealtime } from './services/realtime.js';
import { startJobWorker } from './services/jobs.js';
import { registerDefaultJobHandlers } from './services/job-handlers.js';
import { getMaintenance } from './services/settings.js';

const app = express();
app.use(cors());

// Razorpay webhooks need the exact raw bytes for signature verification,
// so this route must be registered before the JSON body parser.
app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '2mb' }), (req, res) => {
  void paymentsWebhook(req, res);
});

app.use(express.json({ limit: '40mb' }));

// Maintenance mode (set from Admin → Operations): blocks normal APIs while
// admins can still sign in and operate the platform.
app.use(async (req, res, next) => {
  if (!req.path.startsWith('/api')) return next();
  if (
    req.path === '/health' ||
    req.path.startsWith('/api/admin') ||
    req.path.startsWith('/api/auth') ||
    req.path.startsWith('/api/public')
  ) {
    return next();
  }
  try {
    const maintenance = await getMaintenance();
    if (maintenance.enabled) {
      res.status(503).json({
        error: maintenance.message || 'StoryBook is being updated. Please try again in a few minutes.',
        code: 'MAINTENANCE',
      });
      return;
    }
  } catch {
    // Never let a settings lookup outage take the app down.
  }
  next();
});

app.get('/health', (_req, res) =>
  res.json({ ok: true, service: 'storybook-backend', email: Boolean(env.smtpHost || env.smtpService) }),
);

app.use('/api/auth', authRouter);
app.use('/api/onboarding', onboardingRouter);
app.use('/api/family', familyRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/ai', aiRouter);
app.use('/api/admin', adminRouter);
app.use('/api/public', publicRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/media', mediaRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

async function main() {
  await connectDb();
  await connectRedis();
  registerDefaultJobHandlers();
  startJobWorker();
  startScheduler();
  const httpServer = createServer(app);
  initRealtime(httpServer);
  httpServer.listen(env.port, () => console.log(`Backend listening on ${env.port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

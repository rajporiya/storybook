import express from 'express';
import cors from 'cors';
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
import { paymentsRouter } from './routes/payments.js';
import { chatRouter } from './routes/chat.js';
import { startScheduler } from './services/scheduler.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '40mb' }));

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

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

async function main() {
  await connectDb();
  await connectRedis();
  startScheduler();
  app.listen(env.port, () => console.log(`Backend listening on ${env.port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

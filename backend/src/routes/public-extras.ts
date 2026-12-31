import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { EmailLog } from '../models/EmailLog.js';
import { Appeal } from '../models/Appeal.js';
import { DataRequest } from '../models/DataRequest.js';
import { DemoRequest } from '../models/DemoRequest.js';
import { ReportRun } from '../models/ReportRun.js';
import { User } from '../models/User.js';
import { rateLimit } from '../services/safety.js';

export const publicExtrasRouter = Router();

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** 1×1 tracking pixel for campaign emails (marks an EmailLog as opened). */
publicExtrasRouter.get('/email/open/:token', async (req, res) => {
  try {
    const token = String(req.params.token ?? '');
    if (/^[a-f0-9]{16,64}$/i.test(token)) {
      const log = await EmailLog.findOne({ trackingToken: token });
      if (log) {
        log.openCount = (log.openCount ?? 0) + 1;
        if (!log.openedAt) log.openedAt = new Date();
        await log.save().catch(() => undefined);
      }
    }
  } catch {
    // Pixel must always render.
  }
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.send(PIXEL);
});

/** Moderation appeals from families or readers. */
publicExtrasRouter.post('/appeals', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`appeal:${ip}`, 10, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many appeals in a short time.' });
    const data = z
      .object({
        name: z.string().trim().max(120).optional(),
        email: z.string().trim().toLowerCase().email('Enter a valid email').max(160),
        targetType: z.string().trim().max(60).optional(),
        targetId: z.string().trim().max(80).optional(),
        message: z.string().trim().min(10, 'Tell us a little more').max(2000),
      })
      .parse(req.body ?? {});
    const user = await User.findOne({ email: data.email }).select('familyId').lean();
    await Appeal.create({
      family: (user as any)?.familyId ?? null,
      name: data.name ?? '',
      email: data.email,
      targetType: data.targetType ?? 'moderation',
      targetId: data.targetId ?? '',
      message: data.message,
    });
    res.status(201).json({ ok: true, message: 'Thank you — our moderation team will review your appeal.' });
  } catch (error) {
    fail(res, error, 'Could not submit that appeal');
  }
});

/** Data export / erasure requests (DSAR) from families or readers. */
publicExtrasRouter.post('/data-requests', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`data-request:${ip}`, 10, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests in a short time.' });
    const data = z
      .object({
        type: z.enum(['export', 'erasure']),
        name: z.string().trim().max(120).optional(),
        email: z.string().trim().toLowerCase().email('Enter a valid email').max(160),
        familyName: z.string().trim().max(120).optional(),
        message: z.string().trim().max(1000).optional(),
      })
      .parse(req.body ?? {});
    const user = await User.findOne({ email: data.email }).select('familyId name').lean();
    await DataRequest.create({
      type: data.type,
      family: (user as any)?.familyId ?? null,
      familyName: data.familyName ?? '',
      requesterEmail: data.email,
      requesterName: data.name ?? (user as any)?.name ?? '',
      message: data.message ?? '',
    });
    res.status(201).json({
      ok: true,
      message:
        data.type === 'export'
          ? 'Your request is received. We will prepare the archive and reply by email.'
          : 'Your erasure request is received. We will verify your identity before deleting anything.',
    });
  } catch (error) {
    fail(res, error, 'Could not submit that request');
  }
});

/** Demo / concierge onboarding requests from the marketing site. */
publicExtrasRouter.post('/demo-requests', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`demo-request:${ip}`, 10, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests in a short time.' });
    const data = z
      .object({
        name: z.string().trim().max(120).optional(),
        email: z.string().trim().toLowerCase().email('Enter a valid email').max(160),
        phone: z.string().trim().max(40).optional(),
        familyName: z.string().trim().max(120).optional(),
        message: z.string().trim().max(1000).optional(),
      })
      .parse(req.body ?? {});
    await DemoRequest.create({
      name: data.name ?? '',
      email: data.email,
      phone: data.phone ?? '',
      familyName: data.familyName ?? '',
      message: data.message ?? '',
    });
    res.status(201).json({ ok: true, message: 'Thank you! Our team will reach out within one working day.' });
  } catch (error) {
    fail(res, error, 'Could not submit that request');
  }
});

/** Shareable read-only snapshot of a scheduled report run. */
publicExtrasRouter.get('/reports/:token', async (req, res) => {
  try {
    const token = String(req.params.token ?? '');
    if (!/^[a-f0-9]{16,80}$/i.test(token)) return res.status(404).json({ error: 'That report link was not found' });
    const run = await ReportRun.findOne({ token }).lean();
    if (!run) return res.status(404).json({ error: 'That report link was not found' });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      report: {
        name: (run as any).name,
        section: (run as any).section,
        createdAt: (run as any).createdAt,
        summary: (run as any).summary,
        csv: (run as any).rows,
      },
    });
  } catch {
    res.status(500).json({ error: 'Could not open that report' });
  }
});

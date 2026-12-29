import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User, type IUser } from '../models/User.js';
import type { IFamily } from '../models/Family.js';
import { PaymentOrder, type IPaymentOrder } from '../models/PaymentOrder.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import { registerSchema } from '../validators/auth.js';
import { ensureFamily } from './family-helpers.js';

export const paymentsRouter = Router();

type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status?: string;
};

function paymentsConfigured(): boolean {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

function publicUser(user: { _id: unknown; name: string; email: string; onboardingCompleted?: boolean; familyId?: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    onboardingComplete: user.onboardingCompleted === true,
    familyId: user.familyId ? String(user.familyId) : null,
  };
}

/** Same JWT + Redis session strategy as the regular auth routes. */
function issueSession(user: { _id: unknown; email: string; sessionVersion?: number }): string {
  const token = jwt.sign(
    { sub: user._id, email: user.email, sessionVersion: Number(user.sessionVersion ?? 0) },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as any },
  );
  if (redis.status === 'ready') {
    void redis.set(`session:${String(user._id)}`, token, 'EX', 60 * 60 * 24 * 7).catch(() => {});
  }
  return token;
}

/** Calls the Razorpay REST API with HTTP Basic auth (key id : key secret). */
async function razorpayRequest<T>(path: string, init: { method?: string; body?: string } = {}): Promise<T> {
  const basic = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method ?? 'GET',
    body: init.body,
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/json',
    },
  });
  const payload = (await response.json().catch(() => null)) as any;
  if (!response.ok) {
    const detail = payload?.error?.description ?? payload?.message ?? `Razorpay request failed (${response.status})`;
    throw new Error(detail);
  }
  return payload as T;
}

function shortReceipt(prefix: string): string {
  // Razorpay receipts have a 40 character limit.
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

async function createRazorpayOrder(receipt: string, notes: Record<string, string>): Promise<RazorpayOrder> {
  return razorpayRequest<RazorpayOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: env.premiumPricePaise,
      currency: env.razorpayCurrency,
      receipt,
      notes,
    }),
  });
}

/** Reads an optional Bearer token and distinguishes "no token" from "bad token". */
async function resolveUser(req: Request): Promise<{ user: IUser | null; hadToken: boolean }> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return { user: null, hadToken: false };
  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as { sub?: string; sessionVersion?: number };
    if (!decoded?.sub) return { user: null, hadToken: true };
    const user = await User.findById(decoded.sub);
    if (!user) return { user: null, hadToken: true };
    if (user.suspended) return { user: null, hadToken: true };
    if (Number(user.sessionVersion ?? 0) !== Number(decoded.sessionVersion ?? 0)) {
      return { user: null, hadToken: true };
    }
    return { user, hadToken: true };
  } catch {
    return { user: null, hadToken: true };
  }
}

/* ------------------------------- config -------------------------------- */

paymentsRouter.get('/config', (_req, res) => {
  res.json({
    configured: paymentsConfigured(),
    keyId: env.razorpayKeyId,
    amount: env.premiumPricePaise,
    currency: env.razorpayCurrency,
  });
});

/* ------------------------------ create order --------------------------- */

paymentsRouter.post('/order', async (req, res) => {
  if (!paymentsConfigured()) {
    return res.status(503).json({ error: 'Payments are not configured yet. Please contact support.' });
  }

  try {
    const { user, hadToken } = await resolveUser(req);
    if (hadToken && !user) {
      return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    }

    let order: RazorpayOrder;
    let prefill: { name: string; email: string };
    let kind: 'signup' | 'upgrade';
    let record: IPaymentOrder;

    if (user) {
      // Already signed in: upgrade this family's plan to Premium.
      const family = await ensureFamily(user as any);
      if (family.plan === 'premium') {
        return res.status(409).json({ error: 'Your family is already on Premium.' });
      }
      prefill = { name: user.name, email: user.email };
      kind = 'upgrade';
      order = await createRazorpayOrder(shortReceipt('sb_upgrade'), {
        kind: 'upgrade',
        userId: String(user._id),
        familyId: String(family._id),
      });
      record = await PaymentOrder.create({
        orderId: order.id,
        kind,
        userId: user._id,
        familyId: family._id,
        amount: order.amount ?? env.premiumPricePaise,
        currency: order.currency ?? env.razorpayCurrency,
        status: 'created',
      });
    } else {
      // New account: collect details up front, create the account once paid.
      const data = registerSchema.parse(req.body);
      const email = data.email.trim().toLowerCase();
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({
          error: 'An account with this email already exists. Log in to upgrade to Premium.',
        });
      }
      const passwordHash = await bcrypt.hash(data.password, 10);
      prefill = { name: data.name.trim(), email };
      kind = 'signup';
      order = await createRazorpayOrder(shortReceipt('sb_signup'), {
        kind: 'signup',
        email,
      });
      record = await PaymentOrder.create({
        orderId: order.id,
        kind,
        pending: {
          name: data.name.trim(),
          email,
          passwordHash,
          familyName: data.familyName?.trim() || undefined,
        },
        amount: order.amount ?? env.premiumPricePaise,
        currency: order.currency ?? env.razorpayCurrency,
        status: 'created',
      });
    }

    res.status(201).json({
      orderId: record.orderId,
      amount: record.amount,
      currency: record.currency,
      keyId: env.razorpayKeyId,
      prefill,
      kind,
    });
  } catch (error: any) {
    if (error?.name === 'ZodError') {
      return res.status(400).json({ error: error.issues?.[0]?.message ?? 'Invalid input' });
    }
    console.error('[payments/order]', error);
    res.status(502).json({ error: 'Could not start the payment. Please try again.' });
  }
});

/* ----------------------------- verify payment -------------------------- */

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

paymentsRouter.post('/verify', async (req, res) => {
  if (!paymentsConfigured()) {
    return res.status(503).json({ error: 'Payments are not configured yet. Please contact support.' });
  }

  try {
    const data = verifySchema.parse(req.body);

    // Razorpay signs `${order_id}|${payment_id}` with HMAC-SHA256 using the key secret.
    const expected = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
      .digest('hex');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const givenBuffer = Buffer.from(data.razorpay_signature, 'utf8');
    if (expectedBuffer.length !== givenBuffer.length || !crypto.timingSafeEqual(expectedBuffer, givenBuffer)) {
      return res.status(400).json({
        error: 'Payment verification failed. If money was deducted, please contact support.',
      });
    }

    const record = await PaymentOrder.findOne({ orderId: data.razorpay_order_id });
    if (!record) {
      return res.status(404).json({ error: 'Payment order not found.' });
    }
    if (record.status === 'paid') {
      return res.status(409).json({ error: 'This payment has already been processed. Please log in.' });
    }

    let user: IUser | null = null;
    let family: IFamily;

    if (record.kind === 'signup') {
      const pending = record.pending;
      if (!pending?.email || !pending?.passwordHash || !pending?.name) {
        return res.status(400).json({ error: 'This payment order is missing account details.' });
      }

      const existing = await User.findOne({ email: pending.email });
      if (existing) {
        // Never hand out a session for an account that already existed before this payment.
        record.status = 'paid';
        record.paymentId = data.razorpay_payment_id;
        record.paidAt = new Date();
        await record.save();
        return res.status(409).json({
          error: 'An account with this email already exists. Please log in — contact support if Premium is not active.',
        });
      }

      const created = await User.create({
        name: pending.name,
        email: pending.email,
        passwordHash: pending.passwordHash,
      });
      user = created;
      family = await ensureFamily(user as any);
      if (pending.familyName) family.name = pending.familyName;
      family.plan = 'premium';
      await family.save();
    } else {
      user = record.userId ? await User.findById(record.userId) : null;
      if (!user) {
        return res.status(404).json({ error: 'The account for this payment could not be found.' });
      }
      family = await ensureFamily(user as any);
      family.plan = 'premium';
      await family.save();
    }

    record.status = 'paid';
    record.paymentId = data.razorpay_payment_id;
    record.paidAt = new Date();
    record.pending = null;
    if (!record.userId) record.userId = user._id as any;
    if (!record.familyId) record.familyId = family._id as any;
    await record.save();

    const token = issueSession(user);
    res.json({
      token,
      user: publicUser(user),
      family: { id: String(family._id), name: family.name, plan: family.plan },
      paymentId: data.razorpay_payment_id,
    });
  } catch (error: any) {
    if (error?.name === 'ZodError') {
      return res.status(400).json({ error: error.issues?.[0]?.message ?? 'Invalid payment details' });
    }
    console.error('[payments/verify]', error);
    res.status(500).json({
      error: 'Could not verify the payment. Please contact support if money was deducted.',
    });
  }
});

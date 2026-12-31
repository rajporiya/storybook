import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User, type IUser } from '../models/User.js';
import type { IFamily } from '../models/Family.js';
import { Family } from '../models/Family.js';
import { PaymentOrder, type IPaymentOrder } from '../models/PaymentOrder.js';
import { Subscription } from '../models/Subscription.js';
import { Coupon } from '../models/Coupon.js';
import { Invoice } from '../models/Invoice.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import { registerSchema } from '../validators/auth.js';
import { ensureFamily } from './family-helpers.js';
import { isFamilyPremium } from '../services/trial.js';
import { notifyFamily } from '../services/notifications.js';
import { sendSubscriptionEmail } from '../services/email.js';
import { getSetting } from '../services/settings.js';
import { createSession } from '../services/security.js';
import { WebhookEvent } from '../models/WebhookEvent.js';

export const paymentsRouter = Router();

type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status?: string;
};

type RazorpaySubscription = {
  id: string;
  plan_id?: string;
  status?: string;
  current_start?: number;
  current_end?: number;
  cancel_at_period_end?: boolean;
  short_url?: string;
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
async function issueSession(user: { _id: unknown; email: string; sessionVersion?: number }, req?: Request): Promise<string> {
  let sid = '';
  if (req) {
    sid = await createSession({ userId: String(user._id), req });
  }
  const token = jwt.sign(
    { sub: user._id, email: user.email, sessionVersion: Number(user.sessionVersion ?? 0), ...(sid ? { sid } : {}) },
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

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

async function createRazorpayOrder(
  receipt: string,
  notes: Record<string, string>,
  amount: number = env.premiumPricePaise,
): Promise<RazorpayOrder> {
  return razorpayRequest<RazorpayOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount,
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

/* --------------------------------- coupons -------------------------------- */

type CouponResult =
  | { valid: true; code: string; percentOff: number; amountOffPaise: number; discountPaise: number; finalAmount: number }
  | { valid: false; error: string };

async function evaluateCoupon(codeRaw: string | undefined, baseAmount: number): Promise<CouponResult | null> {
  const code = String(codeRaw ?? '').trim().toUpperCase();
  if (!code) return null;
  const coupon = await Coupon.findOne({ code });
  if (!coupon || !coupon.active) return { valid: false, error: 'That coupon code was not found' };
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) return { valid: false, error: 'That coupon code has expired' };
  if (coupon.maxRedemptions > 0 && coupon.redeemed >= coupon.maxRedemptions) {
    return { valid: false, error: 'That coupon code has already been fully redeemed' };
  }
  let discount = coupon.percentOff > 0 ? Math.round((baseAmount * coupon.percentOff) / 100) : coupon.amountOffPaise;
  discount = Math.max(0, Math.min(discount, baseAmount - 100));
  return {
    valid: true,
    code: coupon.code,
    percentOff: coupon.percentOff,
    amountOffPaise: coupon.amountOffPaise,
    discountPaise: discount,
    finalAmount: Math.max(100, baseAmount - discount),
  };
}

async function consumeCoupon(code: string | undefined | null) {
  const clean = String(code ?? '').trim().toUpperCase();
  if (!clean) return;
  const coupon = await Coupon.findOne({ code: clean });
  if (!coupon) return;
  if (coupon.maxRedemptions > 0 && coupon.redeemed >= coupon.maxRedemptions) return;
  coupon.redeemed += 1;
  await coupon.save().catch(() => undefined);
}

type Pricing = { lifetime: number; monthly: number; yearly: number };

/** Prices can be overridden live from the admin Billing page (Setting key: pricing). */
export async function getPricing(): Promise<Pricing> {
  const stored = await getSetting<{ lifetimePaise?: number; monthlyPaise?: number; yearlyPaise?: number }>('pricing', {});
  return {
    lifetime: Math.max(100, Math.round(Number(stored.lifetimePaise) || env.premiumPricePaise)),
    monthly: Math.max(100, Math.round(Number(stored.monthlyPaise) || env.premiumMonthlyPaise)),
    yearly: Math.max(100, Math.round(Number(stored.yearlyPaise) || env.premiumYearlyPaise)),
  };
}

function planDurationDays(plan: 'monthly' | 'yearly') {
  return plan === 'yearly' ? 365 : 30;
}

export function planCatalog(pricing: Pricing) {
  return {
    lifetime: { amount: pricing.lifetime, currency: env.razorpayCurrency, label: 'One-time Premium' },
    monthly: { amount: pricing.monthly, currency: env.razorpayCurrency, label: 'Premium monthly' },
    yearly: { amount: pricing.yearly, currency: env.razorpayCurrency, label: 'Premium yearly' },
  };
}

/* --------------------------------- invoices ------------------------------- */

async function createInvoice(input: {
  family: unknown;
  user: unknown;
  kind: 'upgrade' | 'subscription' | 'signup' | 'gift';
  amount: number;
  paymentId?: string;
  orderId?: string;
  subscriptionId?: string;
  couponCode?: string;
  notes?: string;
}) {
  const now = new Date();
  const number = `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  try {
    return await Invoice.create({
      number,
      family: input.family,
      user: input.user,
      kind: input.kind,
      status: 'paid',
      amount: input.amount,
      currency: env.razorpayCurrency,
      paymentId: input.paymentId ?? '',
      orderId: input.orderId ?? '',
      subscriptionId: input.subscriptionId ?? '',
      couponCode: input.couponCode ?? '',
      notes: input.notes ?? '',
      createdAt: now,
      paidAt: now,
    });
  } catch {
    return null;
  }
}

/* ------------------------------- config ---------------------------------- */

paymentsRouter.get('/config', async (_req, res) => {
  const pricing = await getPricing();
  res.json({
    configured: paymentsConfigured(),
    keyId: env.razorpayKeyId,
    amount: pricing.lifetime,
    currency: env.razorpayCurrency,
    plans: planCatalog(pricing),
    webhookConfigured: Boolean(env.razorpayWebhookSecret),
  });
});

paymentsRouter.post('/validate-coupon', async (req, res) => {
  try {
    const data = z
      .object({
        code: z.string().trim().min(1, 'Enter a coupon code'),
        plan: z.enum(['lifetime', 'monthly', 'yearly']).optional(),
      })
      .parse(req.body ?? {});
    const pricing = await getPricing();
    const base = data.plan === 'monthly' || data.plan === 'yearly' ? pricing[data.plan] : pricing.lifetime;
    const result = await evaluateCoupon(data.code, base);
    if (!result) return res.status(400).json({ error: 'Enter a coupon code' });
    if (!result.valid) return res.status(400).json({ error: result.error });
    res.json({ ...result, currency: env.razorpayCurrency, baseAmount: base });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not check that coupon' });
  }
});

/* ------------------------------ create order ----------------------------- */

paymentsRouter.post('/order', async (req, res) => {
  if (!paymentsConfigured()) {
    return res.status(503).json({ error: 'Payments are not configured yet. Please contact support.' });
  }

  try {
    const { user, hadToken } = await resolveUser(req);
    if (hadToken && !user) {
      return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    }

    const couponInput = typeof (req.body as any)?.couponCode === 'string' ? (req.body as any).couponCode : undefined;
    let order: RazorpayOrder;
    let prefill: { name: string; email: string };
    let kind: 'signup' | 'upgrade';
    let record: IPaymentOrder;
    let couponCode = '';
    let discountPaise = 0;

    if (user) {
      // Already signed in: upgrade this family's plan to Premium.
      const family = await ensureFamily(user as any);
      if (isFamilyPremium(family)) {
        return res.status(409).json({ error: 'Your family is already on Premium.' });
      }
      prefill = { name: user.name, email: user.email };
      kind = 'upgrade';
      let amount = (await getPricing()).lifetime;
      const coupon = await evaluateCoupon(couponInput, amount);
      if (coupon && !coupon.valid) return res.status(400).json({ error: coupon.error });
      if (coupon?.valid) {
        amount = coupon.finalAmount;
        couponCode = coupon.code;
        discountPaise = coupon.discountPaise;
      }
      order = await createRazorpayOrder(
        shortReceipt('sb_upgrade'),
        { kind: 'upgrade', userId: String(user._id), familyId: String(family._id), ...(couponCode ? { coupon: couponCode } : {}) },
        amount,
      );
      record = await PaymentOrder.create({
        orderId: order.id,
        kind,
        userId: user._id,
        familyId: family._id,
        amount: order.amount ?? amount,
        currency: order.currency ?? env.razorpayCurrency,
        status: 'created',
        couponCode,
        discountPaise,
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
      let amount = (await getPricing()).lifetime;
      const coupon = await evaluateCoupon(couponInput, amount);
      if (coupon && !coupon.valid) return res.status(400).json({ error: coupon.error });
      if (coupon?.valid) {
        amount = coupon.finalAmount;
        couponCode = coupon.code;
        discountPaise = coupon.discountPaise;
      }
      order = await createRazorpayOrder(
        shortReceipt('sb_signup'),
        { kind: 'signup', email, ...(couponCode ? { coupon: couponCode } : {}) },
        amount,
      );
      record = await PaymentOrder.create({
        orderId: order.id,
        kind,
        pending: {
          name: data.name.trim(),
          email,
          passwordHash,
          familyName: data.familyName?.trim() || undefined,
        },
        amount: order.amount ?? amount,
        currency: order.currency ?? env.razorpayCurrency,
        status: 'created',
        couponCode,
        discountPaise,
      });
    }

    res.status(201).json({
      orderId: record.orderId,
      amount: record.amount,
      currency: record.currency,
      keyId: env.razorpayKeyId,
      prefill,
      kind,
      couponCode,
      discountPaise,
    });
  } catch (error: any) {
    if (error?.name === 'ZodError') {
      return res.status(400).json({ error: error.issues?.[0]?.message ?? 'Invalid input' });
    }
    console.error('[payments/order]', error);
    res.status(502).json({ error: 'Could not start the payment. Please try again.' });
  }
});

/* ----------------------------- subscriptions ----------------------------- */

const planCache = new Map<string, string>();

async function ensureRazorpayPlan(plan: 'monthly' | 'yearly', amount: number): Promise<string> {
  const cacheKey = `${plan}:${amount}:${env.razorpayCurrency}`;
  const cached = planCache.get(cacheKey);
  if (cached) return cached;
  const created = await razorpayRequest<{ id: string }>('/plans', {
    method: 'POST',
    body: JSON.stringify({
      period: plan === 'yearly' ? 'yearly' : 'monthly',
      interval: 1,
      item: {
        name: `StoryBook Premium (${plan})`,
        amount,
        currency: env.razorpayCurrency,
        description: 'Unlimited family memories, voices and 100 GB shared storage',
      },
    }),
  });
  planCache.set(cacheKey, created.id);
  return created.id;
}

paymentsRouter.post('/subscribe', async (req, res) => {
  if (!paymentsConfigured()) {
    return res.status(503).json({ error: 'Payments are not configured yet. Please contact support.' });
  }
  try {
    const { user, hadToken } = await resolveUser(req);
    if (!user) {
      return res.status(hadToken ? 401 : 401).json({ error: 'Please log in to start a subscription.' });
    }
    const data = z
      .object({
        plan: z.enum(['monthly', 'yearly']).default('monthly'),
        couponCode: z.string().trim().max(40).optional(),
      })
      .parse(req.body ?? {});

    const family = await ensureFamily(user as any);
    if (isFamilyPremium(family) && family.billingCycle === 'lifetime') {
      return res.status(409).json({ error: 'Your family already has lifetime Premium.' });
    }
    if (isFamilyPremium(family) && family.razorpaySubscriptionId) {
      return res.status(409).json({ error: 'Your family already has an active subscription. Manage it in Settings.' });
    }

    const pricing = await getPricing();
    let amount = data.plan === 'yearly' ? pricing.yearly : pricing.monthly;
    let couponCode = '';
    const coupon = await evaluateCoupon(data.couponCode, amount);
    if (coupon && !coupon.valid) return res.status(400).json({ error: coupon.error });
    if (coupon?.valid) {
      amount = coupon.finalAmount;
      couponCode = coupon.code;
    }

    const planId = await ensureRazorpayPlan(data.plan, amount);
    const subscription = await razorpayRequest<RazorpaySubscription>('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        plan_id: planId,
        customer_notify: 1,
        total_count: data.plan === 'yearly' ? 10 : 120,
        notes: {
          familyId: String(family._id),
          userId: String(user._id),
          plan: data.plan,
          ...(couponCode ? { coupon: couponCode } : {}),
        },
      }),
    });

    const now = new Date();
    const currentEnd = new Date(now.getTime() + planDurationDays(data.plan) * 24 * 60 * 60 * 1000);
    await Subscription.create({
      family: family._id,
      user: user._id,
      plan: data.plan,
      status: 'created',
      razorpaySubscriptionId: subscription.id,
      razorpayPlanId: planId,
      amount,
      currency: env.razorpayCurrency,
      currentStart: now,
      currentEnd,
      couponCode,
    });

    res.status(201).json({
      subscriptionId: subscription.id,
      keyId: env.razorpayKeyId,
      amount,
      currency: env.razorpayCurrency,
      plan: data.plan,
      couponCode,
      prefill: { name: user.name, email: user.email },
    });
  } catch (error: any) {
    if (error?.name === 'ZodError') {
      return res.status(400).json({ error: error.issues?.[0]?.message ?? 'Invalid input' });
    }
    console.error('[payments/subscribe]', error);
    res.status(502).json({ error: 'Could not start the subscription. Please try again.' });
  }
});

/* ----------------------------- verify payment -------------------------- */

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1).optional(),
  razorpay_subscription_id: z.string().min(1).optional(),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

async function fulfilOrderRecord(record: IPaymentOrder, paymentId: string): Promise<{ user: IUser | null; family: IFamily | null; alreadyProcessed?: boolean; error?: string; status?: number }> {
  if (record.status === 'paid') return { user: null, family: null, alreadyProcessed: true };

  let user: IUser | null = null;
  let family: IFamily;

  if (record.kind === 'signup') {
    const pending = record.pending;
    if (!pending?.email || !pending?.passwordHash || !pending?.name) {
      return { user: null, family: null, error: 'This payment order is missing account details.', status: 400 };
    }
    const existing = await User.findOne({ email: pending.email });
    if (existing) {
      record.status = 'paid';
      record.paymentId = paymentId;
      record.paidAt = new Date();
      await record.save();
      return { user: null, family: null, error: 'An account with this email already exists. Please log in — contact support if Premium is not active.', status: 409 };
    }
    const created = await User.create({
      name: pending.name,
      email: pending.email,
      passwordHash: pending.passwordHash,
    });
    user = created;
    family = await ensureFamily(user as any);
    if (pending.familyName) family.name = pending.familyName;
  } else {
    user = record.userId ? await User.findById(record.userId) : null;
    if (!user) return { user: null, family: null, error: 'The account for this payment could not be found.', status: 404 };
    family = await ensureFamily(user as any);
  }

  family.plan = 'premium';
  family.billingCycle = 'lifetime';
  family.planStatus = 'active';
  family.planRenewsAt = null;
  family.razorpaySubscriptionId = '';
  if (record.couponCode) family.couponCode = record.couponCode;
  await family.save();

  const firstTime = true;
  record.status = 'paid';
  record.paymentId = paymentId;
  record.paidAt = new Date();
  record.pending = null;
  if (!record.userId) record.userId = user._id as any;
  if (!record.familyId) record.familyId = family._id as any;
  await record.save();

  if (firstTime) {
    await consumeCoupon(record.couponCode);
    await createInvoice({
      family: family._id,
      user: user._id,
      kind: record.kind === 'signup' ? 'signup' : 'upgrade',
      amount: record.amount,
      paymentId,
      orderId: record.orderId,
      couponCode: record.couponCode,
      notes: record.kind === 'signup' ? 'New account with lifetime Premium' : 'Lifetime Premium upgrade',
    });
    if (user.email) {
      void sendSubscriptionEmail(user.email, {
        name: user.name,
        familyName: family.name,
        heading: 'Premium is now active',
        message: `${family.name} is now on StoryBook Premium (lifetime). Every member can now add memories, voices and photos with 100 GB of shared storage.`,
        actionLabel: 'Open StoryBook',
        actionUrl: `${env.appUrl}/dashboard`,
      }).catch(() => undefined);
    }
    void notifyFamily(family, {
      actor: user._id,
      actorName: user.name,
      type: 'subscription',
      title: 'Premium is now active',
      body: `${user.name} upgraded ${family.name} to Premium.`,
      link: '/dashboard/settings',
    }).catch(() => undefined);
  }

  return { user, family };
}

async function activateSubscriptionEntity(entity: any, paymentId?: string) {
  if (!entity?.id) return null;
  const subscription = await Subscription.findOne({ razorpaySubscriptionId: String(entity.id) });
  if (!subscription) return null;
  const wasCreated = subscription.status === 'created';
  const now = new Date();
  const currentStart = entity.current_start ? new Date(Number(entity.current_start) * 1000) : subscription.currentStart;
  const currentEnd = entity.current_end
    ? new Date(Number(entity.current_end) * 1000)
    : new Date(now.getTime() + planDurationDays(subscription.plan) * 24 * 60 * 60 * 1000);

  subscription.status = entity.status === 'cancelled' ? 'cancelled' : entity.status === 'halted' ? 'halted' : 'active';
  subscription.currentStart = currentStart;
  subscription.currentEnd = currentEnd;
  subscription.cancelAtPeriodEnd = Boolean(entity.cancel_at_period_end);
  await subscription.save();

  const family = await Family.findById(subscription.family);
  if (!family) return subscription;
  family.plan = 'premium';
  family.billingCycle = subscription.plan;
  family.planStatus = subscription.cancelAtPeriodEnd ? 'cancelled' : subscription.status === 'halted' ? 'past_due' : 'active';
  family.planRenewsAt = currentEnd;
  family.razorpaySubscriptionId = subscription.razorpaySubscriptionId;
  if (subscription.couponCode) family.couponCode = subscription.couponCode;
  await family.save();

  if (paymentId) {
    const existing = await Invoice.findOne({ paymentId }).lean();
    if (!existing) {
      await createInvoice({
        family: family._id,
        user: subscription.user,
        kind: 'subscription',
        amount: subscription.amount,
        paymentId,
        subscriptionId: subscription.razorpaySubscriptionId,
        couponCode: subscription.couponCode,
        notes: `Premium ${subscription.plan} subscription`,
      });
    }
  }
  if (wasCreated) {
    await consumeCoupon(subscription.couponCode);
    const user = await User.findById(subscription.user);
    if (user?.email) {
      void sendSubscriptionEmail(user.email, {
        name: user.name,
        familyName: family.name,
        heading: 'Your Premium subscription is active',
        message: `${family.name} is now on StoryBook Premium (${subscription.plan}). It renews on ${currentEnd.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`,
        actionLabel: 'Manage in Settings',
        actionUrl: `${env.appUrl}/dashboard/settings`,
      }).catch(() => undefined);
    }
    void notifyFamily(family, {
      actor: subscription.user,
      type: 'subscription',
      title: 'Premium subscription started',
      body: `${family.name} is on Premium (${subscription.plan}).`,
      link: '/dashboard/settings',
    }).catch(() => undefined);
  }
  return subscription;
}

paymentsRouter.post('/verify', async (req, res) => {
  if (!paymentsConfigured()) {
    return res.status(503).json({ error: 'Payments are not configured yet. Please contact support.' });
  }

  try {
    const data = verifySchema.parse(req.body);

    if (data.razorpay_subscription_id) {
      const expected = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${data.razorpay_payment_id}|${data.razorpay_subscription_id}`)
        .digest('hex');
      if (!safeEqual(expected, data.razorpay_signature)) {
        return res.status(400).json({
          error: 'Payment verification failed. If money was deducted, please contact support.',
        });
      }
      const subscription = await Subscription.findOne({ razorpaySubscriptionId: data.razorpay_subscription_id });
      if (!subscription) return res.status(404).json({ error: 'Subscription not found.' });

      let entity: any = {
        id: subscription.razorpaySubscriptionId,
        status: 'active',
        current_start: Math.floor(Date.now() / 1000),
        current_end: Math.floor(Date.now() / 1000) + planDurationDays(subscription.plan) * 24 * 60 * 60,
        cancel_at_period_end: false,
      };
      try {
        const fetched = await razorpayRequest<any>(`/subscriptions/${subscription.razorpaySubscriptionId}`);
        if (fetched?.id) {
          entity = {
            ...entity,
            ...fetched,
            status: fetched.status === 'cancelled' ? 'cancelled' : 'active',
            current_end: fetched.current_end || entity.current_end,
            current_start: fetched.current_start || entity.current_start,
          };
        }
      } catch {
        // Fall back to a locally computed period when the lookup fails.
      }
      const activated = await activateSubscriptionEntity(entity, data.razorpay_payment_id);
      const family = await Family.findById(subscription.family);
      const user = await User.findById(subscription.user);
      if (!family || !user) return res.status(404).json({ error: 'The account for this payment could not be found.' });
      const token = await issueSession(user, req);
      return res.json({
        token,
        user: publicUser(user),
        family: { id: String(family._id), name: family.name, plan: family.plan },
        subscription: activated
          ? { plan: activated.plan, status: activated.status, currentEnd: activated.currentEnd }
          : null,
        paymentId: data.razorpay_payment_id,
      });
    }

    if (!data.razorpay_order_id) return res.status(400).json({ error: 'Missing order id' });
    // Razorpay signs `${order_id}|${payment_id}` with HMAC-SHA256 using the key secret.
    const expected = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
      .digest('hex');
    if (!safeEqual(expected, data.razorpay_signature)) {
      return res.status(400).json({
        error: 'Payment verification failed. If money was deducted, please contact support.',
      });
    }

    const record = await PaymentOrder.findOne({ orderId: data.razorpay_order_id });
    if (!record) {
      return res.status(404).json({ error: 'Payment order not found.' });
    }
    const fulfilled = await fulfilOrderRecord(record, data.razorpay_payment_id);
    if (fulfilled.alreadyProcessed) {
      return res.status(409).json({ error: 'This payment has already been processed. Please log in.' });
    }
    if (fulfilled.error || !fulfilled.user || !fulfilled.family) {
      return res.status(fulfilled.status ?? 400).json({ error: fulfilled.error ?? 'Could not verify the payment' });
    }

    const token = await issueSession(fulfilled.user, req);
    res.json({
      token,
      user: publicUser(fulfilled.user),
      family: { id: String(fulfilled.family._id), name: fulfilled.family.name, plan: fulfilled.family.plan },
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

/* -------------------------------- webhook --------------------------------- */

/** Applies one parsed Razorpay webhook event. Shared by live webhooks and replays. */
export async function handleRazorpayEvent(event: any): Promise<void> {
  const type = String(event?.event ?? '');
  const payload = event?.payload ?? {};
  if (type === 'payment.captured') {
    const payment = payload.payment?.entity;
    if (payment?.order_id) {
      const record = await PaymentOrder.findOne({ orderId: payment.order_id });
      if (record && record.status !== 'paid') await fulfilOrderRecord(record, String(payment.id ?? ''));
    }
  } else if (type === 'payment.failed') {
    const payment = payload.payment?.entity;
    if (payment?.order_id) {
      const record = await PaymentOrder.findOne({ orderId: payment.order_id });
      if (record && record.status !== 'paid') {
        const user = record.userId ? await User.findById(record.userId).select('email name') : null;
        if (user?.email) {
          void sendSubscriptionEmail(user.email, {
            name: user.name,
            familyName: 'StoryBook',
            heading: 'Your payment did not go through',
            message: 'Your recent StoryBook payment failed. You can try again from the checkout page — no money was taken.',
            actionLabel: 'Try again',
            actionUrl: `${env.appUrl}/checkout`,
          }).catch(() => undefined);
        }
      }
    }
  } else if (type === 'subscription.activated' || type === 'subscription.charged' || type === 'subscription.updated') {
    const entity = payload.subscription?.entity;
    await activateSubscriptionEntity(entity, payload.payment?.entity?.id);
  } else if (type === 'subscription.cancelled') {
    const entity = payload.subscription?.entity;
    if (entity?.id) {
      const subscription = await Subscription.findOne({ razorpaySubscriptionId: String(entity.id) });
      if (subscription) {
        subscription.cancelAtPeriodEnd = true;
        if (!entity.current_end) subscription.status = 'cancelled';
        await subscription.save();
        await Family.updateOne({ _id: subscription.family }, { $set: { planStatus: 'cancelled' } });
      }
    }
  } else if (type === 'subscription.halted' || type === 'subscription.paused') {
    const entity = payload.subscription?.entity;
    if (entity?.id) {
      const subscription = await Subscription.findOne({ razorpaySubscriptionId: String(entity.id) });
      if (subscription) {
        subscription.status = 'halted';
        await subscription.save();
        await Family.updateOne({ _id: subscription.family }, { $set: { planStatus: 'past_due' } });
      }
    }
  } else if (type === 'refund.processed') {
    const refund = payload.refund?.entity;
    const paymentId = String(refund?.payment_id ?? '');
    if (paymentId) {
      const invoice = await Invoice.findOneAndUpdate({ paymentId }, { $set: { status: 'refunded' } }, { new: true });
      const order = await PaymentOrder.findOneAndUpdate({ paymentId }, { $set: { status: 'created' } }, { new: true });
      const familyId = invoice?.family ?? order?.familyId;
      if (familyId) {
        const family = await Family.findById(familyId);
        if (family && family.plan === 'premium' && !family.razorpaySubscriptionId) {
          family.plan = 'free';
          family.planStatus = 'expired';
          family.billingCycle = null;
          family.planRenewsAt = null;
          await family.save();
        }
      }
    }
  }
}

/**
 * Razorpay webhook. Mounted with express.raw() before the JSON parser so the
 * signature can be checked against the exact request bytes.
 */
export async function paymentsWebhook(req: Request, res: Response) {
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));
  const signature = String(req.headers['x-razorpay-signature'] ?? '');
  let signatureValid = true;
  if (env.razorpayWebhookSecret) {
    const expected = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(rawBody).digest('hex');
    signatureValid = Boolean(signature) && safeEqual(expected, signature);
    if (!signatureValid) {
      await WebhookEvent.create({
        provider: 'razorpay',
        event: 'invalid_signature',
        signatureValid: false,
        payload: { header: signature.slice(0, 30) },
        status: 'failed',
        error: 'Invalid webhook signature',
        processedAt: new Date(),
      }).catch(() => undefined);
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }
  } else if (signature && env.razorpayKeySecret) {
    return res.status(400).json({ error: 'Webhook secret is not configured' });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }

  const log = await WebhookEvent.create({
    provider: 'razorpay',
    event: String(event?.event ?? 'unknown'),
    signatureValid,
    payload: event,
    status: 'received',
  }).catch(() => null);

  try {
    await handleRazorpayEvent(event);
    if (log) {
      log.status = 'processed';
      log.processedAt = new Date();
      await log.save().catch(() => undefined);
    }
    res.json({ ok: true, received: event?.event ?? 'unknown' });
  } catch (error: any) {
    console.error('[payments/webhook]', error);
    if (log) {
      log.status = 'failed';
      log.error = String(error?.message ?? error).slice(0, 500);
      log.processedAt = new Date();
      await log.save().catch(() => undefined);
    }
    res.status(500).json({ error: 'Webhook handling failed' });
  }
}

/** Replay a stored webhook event (used by admin "Replay" and the job queue). */
export async function replayStoredWebhook(webhookId: string): Promise<string> {
  const stored = await WebhookEvent.findById(webhookId);
  if (!stored) throw new Error('Webhook event not found');
  await handleRazorpayEvent(stored.payload);
  stored.status = 'replayed';
  stored.error = '';
  stored.processedAt = new Date();
  await stored.save();
  return `Replayed ${stored.event}`;
}

/* --------------------------- subscription status -------------------------- */

paymentsRouter.get('/status', async (req, res) => {
  try {
    const { user } = await resolveUser(req);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const family = await ensureFamily(user as any);
    const [subscription, invoices] = await Promise.all([
      Subscription.findOne({ family: family._id }).sort({ createdAt: -1 }),
      Invoice.find({ family: family._id }).sort({ createdAt: -1 }).limit(24),
    ]);
    res.json({
      plan: family.plan,
      planStatus: family.planStatus ?? null,
      billingCycle: family.billingCycle ?? null,
      planRenewsAt: family.planRenewsAt ?? null,
      couponCode: family.couponCode ?? '',
      subscription: subscription
        ? {
            plan: subscription.plan,
            status: subscription.status,
            amount: subscription.amount,
            currency: subscription.currency,
            currentStart: subscription.currentStart,
            currentEnd: subscription.currentEnd,
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
            couponCode: subscription.couponCode,
            createdAt: subscription.createdAt,
          }
        : null,
      invoices: invoices.map((invoice) => ({
        id: String(invoice._id),
        number: invoice.number,
        kind: invoice.kind,
        status: invoice.status,
        amount: invoice.amount,
        currency: invoice.currency,
        couponCode: invoice.couponCode,
        createdAt: invoice.createdAt,
        paidAt: invoice.paidAt,
      })),
      catalog: planCatalog(await getPricing()),
    });
  } catch {
    res.status(500).json({ error: 'Could not load your billing details' });
  }
});

paymentsRouter.post('/cancel', async (req, res) => {
  try {
    const { user } = await resolveUser(req);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const family = await ensureFamily(user as any);
    const membership = family.members.find((member) => String(member.user) === String(user._id));
    const isHead = String(family.owner) === String(user._id) || membership?.role === 'Owner';
    if (!isHead) return res.status(403).json({ error: 'Only the family head can cancel the subscription' });
    const subscription = await Subscription.findOne({
      family: family._id,
      razorpaySubscriptionId: { $ne: '' },
      status: { $in: ['active', 'created', 'past_due', 'halted'] },
    }).sort({ createdAt: -1 });
    if (!subscription) return res.status(404).json({ error: 'There is no active subscription to cancel' });
    if (!paymentsConfigured()) return res.status(503).json({ error: 'Payments are not configured yet' });

    if (subscription.status !== 'created') {
      await razorpayRequest(`/subscriptions/${subscription.razorpaySubscriptionId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ cancel_at_cycle_end: 1 }),
      });
    }
    subscription.cancelAtPeriodEnd = true;
    await subscription.save();
    family.planStatus = 'cancelled';
    await family.save();
    res.json({
      ok: true,
      message: `Your subscription is cancelled. Premium stays active until ${new Date(subscription.currentEnd).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`,
      currentEnd: subscription.currentEnd,
    });
  } catch (error: any) {
    res.status(502).json({ error: error?.message ?? 'Could not cancel the subscription right now' });
  }
});

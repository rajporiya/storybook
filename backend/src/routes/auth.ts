import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UserSession } from '../models/UserSession.js';
import { registerSchema, loginSchema } from '../validators/auth.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { ensureFamily } from './family-helpers.js';
import { getTrialStatus } from '../services/trial.js';
import { rateLimit } from '../services/safety.js';
import { generateTotpSecret, totpUri, verifyTotp } from '../services/totp.js';
import { qrDataUrl } from '../services/qr.js';
import {
  isEmailConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.js';
import {
  checkFailedLoginBurst,
  checkRapidSignups,
  createSession,
  logLoginEvent,
  requestIp,
  revokeAllUserSessions,
  revokeSession,
} from '../services/security.js';

export const authRouter = Router();

/* ------------------------------- helpers --------------------------------- */

const memoryTokens = new Map<string, { value: string; expiresAt: number }>();

async function storeToken(key: string, value: string, ttlSec: number) {
  if (redis.status === 'ready') {
    await redis.set(key, value, 'EX', ttlSec).catch(() => undefined);
    return;
  }
  memoryTokens.set(key, { value, expiresAt: Date.now() + ttlSec * 1000 });
  if (memoryTokens.size > 2000) {
    for (const [tokenKey, entry] of memoryTokens) if (entry.expiresAt < Date.now()) memoryTokens.delete(tokenKey);
  }
}

async function readToken(key: string): Promise<string | null> {
  if (redis.status === 'ready') {
    const value = await redis.get(key).catch(() => null);
    if (value) return value;
  }
  const entry = memoryTokens.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    memoryTokens.delete(key);
    return null;
  }
  return entry.value;
}

async function deleteToken(key: string) {
  if (redis.status === 'ready') await redis.del(key).catch(() => undefined);
  memoryTokens.delete(key);
}

function limit(req: Request, res: Response, scope: string, max: number, windowMs: number): boolean {
  const key = `${scope}:${req.ip ?? 'unknown'}`;
  if (rateLimit(key, max, windowMs)) return true;
  res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
  return false;
}

function hashRecoveryCode(code: string) {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  onboardingCompleted?: boolean;
  familyId?: unknown;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  locale?: string;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    onboardingComplete: user.onboardingCompleted === true,
    familyId: user.familyId ? String(user.familyId) : null,
    emailVerified: Boolean(user.emailVerified),
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    locale: user.locale ?? 'en',
  };
}

function cacheSession(userId: unknown, token: string) {
  if (redis.status !== 'ready') return;
  void redis.set(`session:${String(userId)}`, token, 'EX', 60 * 60 * 24 * 7).catch(() => {});
}

function issueToken(user: { _id: unknown; email: string; sessionVersion?: number }, sid?: string) {
  return jwt.sign(
    { sub: user._id, email: user.email, sessionVersion: Number(user.sessionVersion ?? 0), ...(sid ? { sid } : {}) },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as any },
  );
}

async function startUserSession(req: Request, user: { _id: unknown; email: string; sessionVersion?: number }) {
  const sid = await createSession({ userId: String(user._id), req });
  const token = issueToken(user, sid);
  cacheSession(user._id, token);
  return { token, sid };
}

function tokenSid(req: Request): string {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return '';
  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as { sid?: string };
    return decoded.sid ?? '';
  } catch {
    return '';
  }
}

async function sendVerification(user: any, origin: string) {
  const token = crypto.randomBytes(24).toString('hex');
  await storeToken(`verify:${token}`, String(user._id), 24 * 60 * 60);
  const verifyUrl = `${origin}/verify-email?token=${token}`;
  const sent = await sendVerificationEmail(user.email, { name: user.name, verifyUrl });
  return { sent, verifyUrl: sent ? '' : verifyUrl };
}

function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

/* -------------------------------- register -------------------------------- */

authRouter.post('/register', async (req, res) => {
  if (!limit(req, res, 'register', 10, 60 * 60 * 1000)) return;
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) return res.status(409).json({ error: 'Email already in use' });
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    const family = await ensureFamily(user as any);
    if (data.familyName) {
      family.name = data.familyName;
      await family.save();
    }
    const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
    void sendVerification(user, origin).catch(() => undefined);
    const { token } = await startUserSession(req, user);
    await logLoginEvent({ req, email: data.email, userId: String(user._id), success: true, reason: 'register' });
    void checkRapidSignups(requestIp(req));
    res.status(201).json({ token, user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Invalid input' });
  }
});

/* ---------------------------------- login --------------------------------- */

authRouter.post('/login', async (req, res) => {
  if (!limit(req, res, 'login', 25, 15 * 60 * 1000)) return;
  const emailInput = String((req.body as { email?: string })?.email ?? '').toLowerCase();
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email });
    if (!user) {
      await logLoginEvent({ req, email: emailInput, success: false, reason: 'no_account' });
      void checkFailedLoginBurst(emailInput, requestIp(req));
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) {
      await logLoginEvent({ req, email: emailInput, userId: String(user._id), success: false, reason: 'bad_password' });
      void checkFailedLoginBurst(emailInput, requestIp(req));
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (user.suspended) {
      await logLoginEvent({ req, email: emailInput, userId: String(user._id), success: false, reason: 'suspended' });
      return res.status(403).json({
        error: 'This account has been suspended. Please contact support.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }
    if (user.twoFactorEnabled) {
      const rawCode = String((req.body as { twoFactorCode?: string })?.twoFactorCode ?? '').trim();
      if (!rawCode) {
        return res.json({ twoFactorRequired: true, message: 'Enter the 6-digit code from your authenticator app.' });
      }
      const totpOk = verifyTotp(user.twoFactorSecret, rawCode);
      if (!totpOk) {
        // Recovery codes are one-time fallbacks when the authenticator is unavailable.
        const hashed = hashRecoveryCode(rawCode);
        const recoveryIndex = (user.recoveryCodes ?? []).indexOf(hashed);
        if (recoveryIndex >= 0) {
          user.recoveryCodes.splice(recoveryIndex, 1);
          await user.save();
        } else {
          await logLoginEvent({ req, email: emailInput, userId: String(user._id), success: false, reason: 'bad_2fa' });
          return res.status(401).json({
            error: 'That code is not valid. Open your authenticator app and try the newest code, or use a recovery code.',
          });
        }
      }
    }
    const family = await ensureFamily(user as any);
    const { token } = await startUserSession(req, user);
    await logLoginEvent({ req, email: emailInput, userId: String(user._id), success: true, reason: 'login' });
    res.json({ token, user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Invalid input' });
  }
});

authRouter.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const family = await ensureFamily(user as any);
    res.json({ user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch {
    res.status(500).json({ error: 'Could not load your account' });
  }
});

authRouter.post('/logout', async (req, res) => {
  const sid = tokenSid(req);
  if (sid) await revokeSession(sid);
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(auth.slice(7), env.jwtSecret) as any;
      if (redis.status === 'ready') await redis.del(`session:${decoded.sub}`).catch(() => undefined);
    } catch {}
  }
  res.json({ ok: true });
});

/* ------------------------------ token refresh ----------------------------- */

authRouter.post('/refresh', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const { token } = await startUserSession(req, user);
    res.json({ token });
  } catch {
    res.status(500).json({ error: 'Could not refresh your session' });
  }
});

/* ---------------------------- password recovery --------------------------- */

authRouter.post('/forgot-password', async (req, res) => {
  if (!limit(req, res, 'forgot', 10, 15 * 60 * 1000)) return;
  try {
    const email = z.string().trim().toLowerCase().email('Enter a valid email').parse((req.body as any)?.email ?? '');
    const user = await User.findOne({ email });
    let resetUrl = '';
    if (user) {
      const token = crypto.randomBytes(24).toString('hex');
      await storeToken(`reset:${token}`, String(user._id), 30 * 60);
      const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
      resetUrl = `${origin}/reset-password?token=${token}`;
      await sendPasswordResetEmail(email, { name: user.name, resetUrl }).catch(() => false);
    }
    res.json({
      ok: true,
      message: 'If that email has a StoryBook account, a reset link is on its way.',
      ...(user && !isEmailConfigured() ? { resetUrl } : {}),
    });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not start the reset' });
  }
});

authRouter.post('/reset-password', async (req, res) => {
  if (!limit(req, res, 'reset', 20, 15 * 60 * 1000)) return;
  try {
    const data = z
      .object({
        token: z.string().min(10, 'That reset link is incomplete'),
        password: z.string().min(8, 'Choose a password with at least 8 characters').max(100),
      })
      .parse(req.body ?? {});
    const userId = await readToken(`reset:${data.token}`);
    if (!userId) return res.status(400).json({ error: 'That reset link is invalid or has expired. Ask for a new one.' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    user.passwordHash = await bcrypt.hash(data.password, 10);
    user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
    await user.save();
    await deleteToken(`reset:${data.token}`);
    await revokeAllUserSessions(String(user._id));
    if (redis.status === 'ready') await redis.del(`session:${String(user._id)}`).catch(() => undefined);
    res.json({ ok: true, message: 'Your password has been changed. You can sign in now.' });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not reset your password' });
  }
});

/* ------------------------------ email verification ------------------------ */

authRouter.post('/verify-email', async (req, res) => {
  try {
    const { token } = z.object({ token: z.string().min(10, 'That verification link is incomplete') }).parse(req.body ?? {});
    const userId = await readToken(`verify:${token}`);
    if (!userId) return res.status(400).json({ error: 'That verification link is invalid or has expired.' });
    await User.updateOne({ _id: userId }, { $set: { emailVerified: true } });
    await deleteToken(`verify:${token}`);
    res.json({ ok: true, verified: true });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not verify your email' });
  }
});

authRouter.post('/verify-email/resend', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    if (!rateLimit(`verify-resend:${userId}`, 5, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Please wait before asking for another email.' });
    }
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    if (user.emailVerified) return res.json({ ok: true, alreadyVerified: true, sent: false });
    const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
    const { sent, verifyUrl } = await sendVerification(user, origin);
    res.json({ ok: true, sent, ...(verifyUrl ? { verifyUrl } : {}) });
  } catch {
    res.status(500).json({ error: 'Could not send a verification email' });
  }
});

/* ---------------------------- password & sessions ------------------------- */

authRouter.post('/change-password', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        currentPassword: z.string().min(1, 'Enter your current password'),
        newPassword: z.string().min(8, 'Choose a password with at least 8 characters').max(100),
      })
      .parse(req.body ?? {});
    const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Your current password is not correct' });
    user.passwordHash = await bcrypt.hash(data.newPassword, 10);
    user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
    await user.save();
    await revokeAllUserSessions(String(user._id));
    const { token } = await startUserSession(req, user);
    res.json({ ok: true, token, message: 'Password changed. Other devices have been signed out.' });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not change your password' });
  }
});

authRouter.post('/logout-all', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    await User.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
    await revokeAllUserSessions(userId);
    if (redis.status === 'ready') await redis.del(`session:${userId}`).catch(() => undefined);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not sign out your other sessions' });
  }
});

authRouter.get('/sessions', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const sessions = await UserSession.find({ user: userId, revokedAt: null }).sort({ lastSeenAt: -1 }).limit(20).lean();
    const currentSid = tokenSid(req);
    res.json({
      currentSessionVersion: Number(user.sessionVersion ?? 0),
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      emailVerified: Boolean(user.emailVerified),
      device: String(req.headers['user-agent'] ?? 'This device').slice(0, 180),
      sessions: (sessions as any[]).map((session) => ({
        sid: session.sid,
        device: session.userAgent || 'Unknown device',
        ip: session.ip || '',
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        current: session.sid === currentSid,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Could not load your sessions' });
  }
});

authRouter.delete('/sessions/:sid', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const session = await UserSession.findOne({ sid: req.params.sid, user: userId });
    if (!session) return res.status(404).json({ error: 'That session was not found' });
    await revokeSession(String(req.params.sid));
    res.json({ ok: true, current: req.params.sid === tokenSid(req) });
  } catch {
    res.status(500).json({ error: 'Could not sign out that device' });
  }
});

/* ---------------------------------- 2FA ----------------------------------- */

authRouter.post('/2fa/setup', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    if (user.twoFactorEnabled) return res.status(409).json({ error: 'Two-factor authentication is already on' });
    const secret = generateTotpSecret();
    user.twoFactorSecret = secret;
    await user.save();
    const uri = totpUri(secret, user.email);
    res.json({ secret, otpauthUrl: uri, qr: await qrDataUrl(uri) });
  } catch {
    res.status(500).json({ error: 'Could not start two-factor setup' });
  }
});

authRouter.post('/2fa/enable', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const code = String((req.body as any)?.code ?? '').trim();
    if (!user.twoFactorSecret || !verifyTotp(user.twoFactorSecret, code)) {
      return res.status(400).json({ error: 'Enter the 6-digit code from your authenticator app' });
    }
    user.twoFactorEnabled = true;
    const recoveryCodes = Array.from({ length: 8 }, () => `SB-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`);
    user.recoveryCodes = recoveryCodes.map(hashRecoveryCode);
    await user.save();
    res.json({ ok: true, twoFactorEnabled: true, recoveryCodes });
  } catch {
    res.status(500).json({ error: 'Could not turn on two-factor authentication' });
  }
});

authRouter.post('/2fa/disable', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    const user = userId ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const body = z.object({ password: z.string().min(1), code: z.string().optional() }).parse(req.body ?? {});
    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'That password is not correct' });
    if (user.twoFactorEnabled && body.code && !verifyTotp(user.twoFactorSecret, body.code)) {
      return res.status(400).json({ error: 'That code is not valid' });
    }
    user.twoFactorEnabled = false;
    user.twoFactorSecret = '';
    user.recoveryCodes = [];
    await user.save();
    res.json({ ok: true, twoFactorEnabled: false });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not turn off two-factor authentication' });
  }
});

/* ------------------------------ Google sign-in ---------------------------- */

function googleConfigured() {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

authRouter.get('/google', (req, res) => {
  if (!googleConfigured()) {
    res.redirect(`${env.appUrl.replace(/\/$/, '')}/login?oauth=unavailable`);
    return;
  }
  const state = crypto.randomBytes(16).toString('hex');
  res.setHeader(
    'Set-Cookie',
    `sb_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=600${req.protocol === 'https' ? '; Secure' : ''}`,
  );
  const redirectUri = `${env.appUrl.replace(/\/$/, '')}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRouter.get('/google/callback', async (req, res) => {
  const appUrl = env.appUrl.replace(/\/$/, '');
  if (!googleConfigured()) {
    res.redirect(`${appUrl}/login?oauth=unavailable`);
    return;
  }
  try {
    const code = String(req.query.code ?? '');
    const state = String(req.query.state ?? '');
    const cookies = parseCookies(req);
    if (!code || !state || state !== cookies.sb_oauth_state) {
      res.redirect(`${appUrl}/login?oauth=failed`);
      return;
    }
    const redirectUri = `${appUrl}/api/auth/google/callback`;
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenResponse.ok) {
      res.redirect(`${appUrl}/login?oauth=failed`);
      return;
    }
    const tokens = (await tokenResponse.json()) as { access_token?: string };
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token ?? ''}` },
    });
    if (!profileResponse.ok) {
      res.redirect(`${appUrl}/login?oauth=failed`);
      return;
    }
    const profile = (await profileResponse.json()) as { sub?: string; email?: string; name?: string; picture?: string; email_verified?: boolean };
    if (!profile.email) {
      res.redirect(`${appUrl}/login?oauth=failed`);
      return;
    }
    const email = profile.email.toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = await User.create({
        name: profile.name ?? email.split('@')[0],
        email,
        passwordHash,
        emailVerified: Boolean(profile.email_verified),
        googleId: profile.sub ?? '',
        avatar: profile.picture ?? '',
        onboardingCompleted: false,
      });
      await ensureFamily(user as any);
    } else {
      if (user.suspended) {
        res.redirect(`${appUrl}/login?oauth=suspended`);
        return;
      }
      if (!user.googleId) user.googleId = profile.sub ?? '';
      if (!user.avatar && profile.picture) user.avatar = profile.picture;
      if (profile.email_verified) user.emailVerified = true;
      await user.save();
      await ensureFamily(user as any);
    }
    const { token } = await startUserSession(req, user);
    await logLoginEvent({ req, email, userId: String(user._id), success: true, reason: 'google' });
    res.setHeader('Set-Cookie', 'sb_oauth_state=; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=0');
    res.redirect(`${appUrl}/login?oauth_token=${encodeURIComponent(token)}`);
  } catch {
    res.redirect(`${appUrl}/login?oauth=failed`);
  }
});

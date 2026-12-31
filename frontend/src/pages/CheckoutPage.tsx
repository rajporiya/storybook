import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { PageSection, StaticShell } from './static/StaticShell';
import { useAppStore } from '../store/useAppStore';
import './checkout.css';

type PlanKey = 'lifetime' | 'monthly' | 'yearly';

type PaymentConfig = {
  configured: boolean;
  keyId: string;
  amount: number;
  currency: string;
  plans?: Record<string, { amount: number; currency: string; label: string }>;
};

type AppliedCoupon = { code: string; discountPaise: number; finalAmount: number };

type Session = {
  name: string;
  email: string;
  plan: 'free' | 'premium';
  familyName: string;
};

type RazorpaySuccess = {
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailure = {
  error?: { description?: string; reason?: string };
};

type RazorpayOptions = {
  key: string;
  amount?: number;
  currency: string;
  name: string;
  description?: string;
  order_id?: string;
  subscription_id?: string;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailure) => void) => void;
};

type VerifyResponse = {
  token: string;
  user: { id: string; name: string; email: string };
  family?: { id: string; name: string; plan: string };
  paymentId?: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
let razorpayScriptPromise: Promise<void> | null = null;

function loadRazorpay(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Checkout is unavailable.'));
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Could not load Razorpay checkout.')), {
          once: true,
        });
        return;
      }
      const script = document.createElement('script');
      script.src = RAZORPAY_SCRIPT;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        razorpayScriptPromise = null;
        reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}

function formatMoney(amount: number, currency: string): string {
  const value = amount / 100;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function errorMessage(value: unknown, fallback: string): string {
  if (value && typeof value === 'object' && 'error' in value && typeof (value as { error?: unknown }).error === 'string') {
    return (value as { error: string }).error;
  }
  return fallback;
}

const premiumFeatures = [
  '100 GB of shared family storage',
  'Videos up to 15 minutes and files up to 500 MB',
  '10% off Memory Books, canvases and acrylic prints',
  'One plan for every member of your family',
];

export function CheckoutPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);

  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [configError, setConfigError] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [plan, setPlan] = useState<PlanKey>('monthly');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');
  const verifyingRef = useRef(false);

  useEffect(() => {
    document.title = 'Premium Checkout · StoryBook';
    let active = true;

    fetch('/api/payments/config')
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(errorMessage(payload, 'Could not load payment settings.'));
        return payload as PaymentConfig;
      })
      .then((payload) => {
        if (active) setConfig(payload);
      })
      .catch((err: unknown) => {
        if (active) setConfigError(err instanceof Error ? err.message : 'Could not load payment settings.');
      });

    const token = window.localStorage.getItem('storybook.token');
    if (!token) {
      setCheckingSession(false);
      return () => {
        active = false;
      };
    }

    fetch('/api/family/overview', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Not signed in');
        return (await response.json()) as {
          me: { name: string; email: string };
          family: { name: string; plan: 'free' | 'premium' };
        };
      })
      .then((payload) => {
        if (!active) return;
        setSession({
          name: payload.me.name,
          email: payload.me.email,
          plan: payload.family.plan,
          familyName: payload.family.name,
        });
      })
      .catch(() => {
        // A stale or expired token just means we show the new-account form.
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const verifyPayment = useCallback(
    async (response: RazorpaySuccess) => {
      verifyingRef.current = true;
      setBusy(true);
      setError('');
      setNotice('Payment received. Verifying and signing you in…');
      try {
        const res = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(response),
        });
        const payload: unknown = await res.json().catch(() => null);
        if (!res.ok) throw new Error(errorMessage(payload, 'We could not verify your payment.'));
        const data = payload as Partial<VerifyResponse> | null;
        const token = data?.token;
        const account = data?.user;
        if (!token || !account || !account.id || !account.name || !account.email) {
          throw new Error('The payment service returned an invalid response.');
        }

        window.localStorage.setItem('storybook.token', token);
        if (data.family?.name) window.localStorage.setItem('storybook.familyName', data.family.name);
        setUser({ id: account.id, name: account.name, email: account.email });
        setNotice('Payment successful — you are signed in. Opening your family library…');
        await navigate({ to: '/dashboard/our-family' });
      } catch (err: unknown) {
        verifyingRef.current = false;
        setBusy(false);
        setNotice('');
        setError(err instanceof Error ? err.message : 'We could not verify your payment.');
      }
    },
    [navigate, setUser],
  );

  const effectivePlan: PlanKey = session ? plan : 'lifetime';
  const baseAmount = config ? config.plans?.[effectivePlan]?.amount ?? config.amount : 0;
  const currency = config?.currency ?? 'INR';
  const payable = coupon ? coupon.finalAmount : baseAmount;
  const priceLabel = config ? formatMoney(payable, currency) : '…';
  const planLabel = effectivePlan === 'yearly' ? 'a year' : effectivePlan === 'monthly' ? 'a month' : 'once, for life';
  const testMode = Boolean(config?.keyId?.startsWith('rzp_test_'));

  const applyCoupon = async () => {
    if (!couponInput.trim() || couponBusy || !config) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const response = await fetch('/api/payments/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), plan: effectivePlan }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { valid?: boolean; code?: string; discountPaise?: number; finalAmount?: number; error?: string }
        | null;
      if (!response.ok || !payload?.valid) throw new Error(payload?.error ?? 'That coupon code is not valid.');
      setCoupon({ code: payload.code ?? couponInput.trim().toUpperCase(), discountPaise: payload.discountPaise ?? 0, finalAmount: payload.finalAmount ?? baseAmount });
    } catch (err) {
      setCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'That coupon code is not valid.');
    } finally {
      setCouponBusy(false);
    }
  };

  const startPayment = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    if (!config) {
      setError(configError || 'Payment settings are still loading. Please try again in a moment.');
      return;
    }
    if (!config.configured) {
      setError('Payments are not configured yet. Please contact support@storybook.com.');
      return;
    }

    let body: Record<string, string> = {};
    if (!session) {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Please use at least 8 characters for your password.');
        return;
      }
      if (!acceptTerms) {
        setError('Please agree to the Terms of Service and Privacy Policy.');
        return;
      }
      body = { name: name.trim(), email: email.trim(), password };
      if (familyName.trim()) body.familyName = familyName.trim();
    }
    if (coupon) body.couponCode = coupon.code;

    setBusy(true);
    try {
      await loadRazorpay();

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session) {
        const token = window.localStorage.getItem('storybook.token');
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const useSubscription = Boolean(session) && effectivePlan !== 'lifetime';
      const res = await fetch(useSubscription ? '/api/payments/subscribe' : '/api/payments/order', {
        method: 'POST',
        headers,
        body: JSON.stringify(useSubscription ? { plan: effectivePlan, ...(coupon ? { couponCode: coupon.code } : {}) } : body),
      });
      const payload: unknown = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorMessage(payload, 'Could not start the payment. Please try again.'));

      const order = payload as {
        orderId?: string;
        subscriptionId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        prefill?: { name?: string; email?: string };
      };
      const RazorpayCtor = window.Razorpay;
      if ((useSubscription ? !order.subscriptionId : !order.orderId) || !order.amount || !order.currency || !order.keyId || !RazorpayCtor) {
        throw new Error('The payment service returned an invalid response. Please try again.');
      }

      const checkout = new RazorpayCtor({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'StoryBook',
        description: useSubscription
          ? `Premium plan — ${effectivePlan === 'yearly' ? 'billed yearly' : 'billed monthly'}`
          : 'Premium plan — lifetime access',
        ...(useSubscription ? { subscription_id: order.subscriptionId } : { order_id: order.orderId }),
        prefill: {
          name: order.prefill?.name ?? session?.name ?? name.trim(),
          email: order.prefill?.email ?? session?.email ?? email.trim(),
        },
        theme: { color: '#4f46e5' },
        handler: (response) => {
          void verifyPayment(response);
        },
        modal: {
          ondismiss: () => {
            if (verifyingRef.current) return;
            setBusy(false);
            setNotice('Payment window closed. You have not been charged.');
          },
        },
      });

      checkout.on('payment.failed', (failure) => {
        if (verifyingRef.current) return;
        setBusy(false);
        setNotice('');
        setError(
          failure?.error?.description ?? 'The payment could not be completed. Please try again.',
        );
      });

      setNotice('Opening secure Razorpay checkout…');
      checkout.open();
    } catch (err: unknown) {
      setBusy(false);
      setNotice('');
      setError(err instanceof Error ? err.message : 'Could not start the payment. Please try again.');
    }
  };

  return (
    <StaticShell
      eyebrow="Premium checkout"
      documentTitle="Premium Checkout"
      title={
        <>
          Give your family the <span className="checkout-accent">whole story.</span>
        </>
      }
      lead="Pay securely with Razorpay and you’re signed in the moment the payment clears. One monthly plan covers every member of your family."
    >
      <PageSection className="static-section-tight static-section-last">
        <div className="checkout-layout">
          <section className="checkout-card">
            {configError ? (
              <p className="checkout-notice is-error" role="alert">
                {configError}
              </p>
            ) : null}

            {!config && !configError ? (
              <p className="checkout-status">Loading secure checkout…</p>
            ) : null}

            {config && !config.configured ? (
              <p className="checkout-notice is-error" role="alert">
                Payments are not configured yet. Add your Razorpay keys on the server to enable checkout, or{' '}
                <a href="/contact">contact us</a> and we’ll set Premium up for your family.
              </p>
            ) : null}

            {checkingSession ? (
              <p className="checkout-status">Checking your account…</p>
            ) : session && session.plan === 'premium' ? (
              <div className="checkout-done">
                <span className="checkout-done-badge">Premium active</span>
                <h2>{session.familyName || 'Your family'} is already on Premium.</h2>
                <p>
                  You’re signed in as {session.name} ({session.email}). Everything in Premium is ready to use in
                  your family library.
                </p>
                <div className="checkout-actions">
                  <a className="anc-btn-primary anc-btn-shadow checkout-submit" href="/dashboard/our-family">
                    Open your family library
                    <span className="anc-arrow-tile" aria-hidden="true">
                      →
                    </span>
                  </a>
                </div>
              </div>
            ) : session ? (
              <form className="checkout-form" onSubmit={startPayment} noValidate>
                <span className="checkout-step">Upgrade your family</span>
                <h2>Make {session.familyName || 'your family'} Premium.</h2>
                <p className="checkout-card-lead">
                  You’re signed in as <strong>{session.name}</strong> ({session.email}). Premium unlocks 100 GB
                  for everyone in your family and applies instantly after payment.
                </p>

                <div className="checkout-session">
                  <span>Paying as</span>
                  <strong>{session.email}</strong>
                </div>

                <div className="feat-kinds" role="tablist" aria-label="Billing plan" style={{ margin: '14px 0' }}>
                  {(['monthly', 'yearly', 'lifetime'] as PlanKey[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      role="tab"
                      aria-selected={plan === option}
                      className={`feat-kind${plan === option ? ' is-active' : ''}`}
                      onClick={() => {
                        setPlan(option);
                        setCoupon(null);
                        setCouponError('');
                      }}
                    >
                      {option === 'monthly'
                        ? `Monthly · ${formatMoney(config?.plans?.monthly?.amount ?? config?.amount ?? 0, currency)}`
                        : option === 'yearly'
                          ? `Yearly · ${formatMoney(config?.plans?.yearly?.amount ?? config?.amount ?? 0, currency)} (save)`
                          : `Lifetime · ${formatMoney(config?.plans?.lifetime?.amount ?? config?.amount ?? 0, currency)}`}
                    </button>
                  ))}
                </div>

                <div className="feat-row" style={{ marginBottom: 12 }}>
                  <input
                    className="feat-input"
                    style={{ maxWidth: 220 }}
                    placeholder="Coupon or gift code"
                    value={couponInput}
                    onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                    aria-label="Coupon code"
                  />
                  <button type="button" className="feat-btn feat-btn-sm" onClick={() => void applyCoupon()} disabled={couponBusy || !couponInput.trim()}>
                    {couponBusy ? 'Checking…' : 'Apply code'}
                  </button>
                  {coupon ? (
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => { setCoupon(null); setCouponInput(''); }}>
                      Remove {coupon.code} · save {formatMoney(coupon.discountPaise, currency)}
                    </button>
                  ) : null}
                </div>
                {couponError ? <p className="checkout-notice is-error" role="alert">{couponError}</p> : null}

                {error ? (
                  <p className="checkout-notice is-error" role="alert">
                    {error}
                  </p>
                ) : null}
                {notice ? (
                  <p className={`checkout-notice${busy ? ' is-info' : ''}`} role="status">
                    {notice}
                  </p>
                ) : null}

                <div className="checkout-actions">
                  <button
                    type="submit"
                    className="anc-btn-primary anc-btn-shadow checkout-submit"
                    disabled={busy || !config?.configured}
                  >
                    {busy ? 'Processing…' : `Upgrade for ${priceLabel} ${planLabel}`}
                    <span className="anc-arrow-tile" aria-hidden="true">
                      →
                    </span>
                  </button>
                  <span className="contact-form-hint">
                    {effectivePlan === 'lifetime'
                      ? 'One-time payment · lifetime access'
                      : effectivePlan === 'yearly'
                        ? 'Billed yearly · cancel anytime'
                        : 'Billed monthly · cancel anytime'}
                  </span>
                </div>
                {testMode ? (
                  <p className="checkout-test-note">
                    Test mode is on — use Razorpay’s test card or UPI details in the checkout window.
                  </p>
                ) : null}
              </form>
            ) : (
              <form className="checkout-form" onSubmit={startPayment} noValidate>
                <span className="checkout-step">Create your account &amp; pay</span>
                <h2>Start Premium in one step.</h2>
                <p className="checkout-card-lead">
                  Enter your details, pay with Razorpay, and your account is created and logged in automatically
                  the moment payment succeeds.
                </p>

                <div className="checkout-row">
                  <div className="static-field">
                    <label htmlFor="checkout-name">Full name</label>
                    <input
                      id="checkout-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Priya Patel"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                  </div>
                  <div className="static-field">
                    <label htmlFor="checkout-email">Email address</label>
                    <input
                      id="checkout-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="checkout-row">
                  <div className="static-field">
                    <label htmlFor="checkout-password">Password</label>
                    <input
                      id="checkout-password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      minLength={8}
                      required
                    />
                  </div>
                  <div className="static-field">
                    <label htmlFor="checkout-family">Family library name (optional)</label>
                    <input
                      id="checkout-family"
                      name="familyName"
                      type="text"
                      autoComplete="organization"
                      placeholder="e.g. The Patel Family"
                      value={familyName}
                      onChange={(event) => setFamilyName(event.target.value)}
                      maxLength={80}
                    />
                  </div>
                </div>

                <label className="checkout-terms" htmlFor="checkout-terms">
                  <input
                    id="checkout-terms"
                    name="terms"
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(event) => setAcceptTerms(event.target.checked)}
                  />
                  <span>
                    I agree to the <a href="/terms">Terms of Service</a> and{' '}
                    <a href="/privacy">Privacy Policy</a>.
                  </span>
                </label>

                <div className="feat-row" style={{ margin: '10px 0' }}>
                  <input
                    className="feat-input"
                    style={{ maxWidth: 220 }}
                    placeholder="Coupon code (optional)"
                    value={couponInput}
                    onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                    aria-label="Coupon code"
                  />
                  <button type="button" className="feat-btn feat-btn-sm" onClick={() => void applyCoupon()} disabled={couponBusy || !couponInput.trim()}>
                    {couponBusy ? 'Checking…' : 'Apply code'}
                  </button>
                  {coupon ? (
                    <span className="feat-chip is-green">{coupon.code} · save {formatMoney(coupon.discountPaise, currency)}</span>
                  ) : null}
                </div>
                {couponError ? <p className="checkout-notice is-error" role="alert">{couponError}</p> : null}
                <p className="checkout-card-lead" style={{ fontSize: 13 }}>
                  New accounts start with lifetime Premium. Already have an account? <a href="/login">Log in</a> to choose monthly or yearly billing instead.
                </p>

                {error ? (
                  <p className="checkout-notice is-error" role="alert">
                    {error}
                  </p>
                ) : null}
                {notice ? (
                  <p className={`checkout-notice${busy ? ' is-info' : ''}`} role="status">
                    {notice}
                  </p>
                ) : null}

                <div className="checkout-actions">
                  <button
                    type="submit"
                    className="anc-btn-primary anc-btn-shadow checkout-submit"
                    disabled={busy || !config?.configured}
                  >
                    {busy ? 'Processing…' : `Pay ${priceLabel} & create account`}
                    <span className="anc-arrow-tile" aria-hidden="true">
                      →
                    </span>
                  </button>
                  <span className="contact-form-hint">
                    Already have an account? <a href="/login">Log in</a> to upgrade your family.
                  </span>
                </div>
                {testMode ? (
                  <p className="checkout-test-note">
                    Test mode is on — use Razorpay’s test card or UPI details in the checkout window. No real
                    money is charged.
                  </p>
                ) : null}
              </form>
            )}
          </section>

          <aside className="checkout-aside">
            <div className="checkout-summary">
              <span className="checkout-kicker">StoryBook Premium</span>
              <div className="checkout-price-row">
                <strong>{priceLabel}</strong>
                <span>{planLabel}, for the whole family</span>
              </div>
              <ul className="checkout-features">
                {premiumFeatures.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </div>
            <p className="checkout-secure">
              <strong>Secure payments by Razorpay.</strong> StoryBook never sees or stores your card or bank
              details. Your session starts automatically once the payment is verified.
            </p>
            <p className="checkout-secure">
              Questions before upgrading? <a href="/contact">Talk to us</a> or compare plans on the{' '}
              <a href="/pricing">pricing page</a>.
            </p>
          </aside>
        </div>
      </PageSection>
    </StaticShell>
  );
}

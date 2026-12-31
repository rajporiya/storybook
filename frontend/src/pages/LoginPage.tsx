import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import { loginSchema, type LoginValues } from '../schemas/auth';
import { useAppStore } from '../store/useAppStore';
import './login.css';

type LoginResponse = {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    onboardingComplete?: boolean;
  };
};

function isLoginResponse(value: unknown): value is LoginResponse {
  if (!value || typeof value !== 'object') return false;
  const response = value as Record<string, unknown>;
  if (typeof response.token !== 'string' || !response.user || typeof response.user !== 'object') return false;
  const user = response.user as Record<string, unknown>;
  return typeof user.id === 'string' && typeof user.name === 'string' && typeof user.email === 'string';
}

function GoogleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.2 0 6 1.1 8.2 3.2l6.1-6.1C34.6 2.4 29.7 0 24 0 14.6 0 6.4 5.8 2.6 14.2l7.5 5.8C12.1 13.2 17.6 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-2.8-.4-4H24v7.6h12.6c-.3 2-1.6 5-4.4 7l6.8 5.3c4-3.7 7.1-9.2 7.1-15.9z"
      />
      <path fill="#FBBC05" d="M10.1 28c-1-3-1-6.2 0-9.2l-7.5-5.8C.9 16.3 0 20 0 24c0 4 1 7.7 2.6 11l7.5-5.8z" />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 12-2.1 16-5.8l-6.8-5.3c-1.9 1.3-4.5 2.2-9.2 2.2-6.4 0-11.9-3.7-13.9-8.5l-7.5 5.8C6.4 42.2 14.6 48 24 48z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="#fff"
        d="M17.05 12.536c-.024-2.51 2.05-3.715 2.145-3.772-1.169-1.71-2.987-1.944-3.632-1.97-1.547-.156-3.02.912-3.804.912-.783 0-1.994-.889-3.276-.865-1.687.025-3.24.98-4.108 2.49-1.751 3.037-.448 7.537 1.256 10.003.833 1.207 1.827 2.56 3.132 2.512 1.256-.05 1.73-.812 3.25-.812 1.518 0 1.945.812 3.276.788 1.352-.024 2.209-1.23 3.036-2.44.957-1.4 1.35-2.755 1.374-2.825-.03-.013-2.637-1.012-2.662-4.013M14.616 5.09c.693-.84 1.16-2.007 1.032-3.17-.998.04-2.206.664-2.922 1.503-.642.744-1.204 1.932-1.052 3.072 1.113.086 2.25-.565 2.942-1.405"
      />
    </svg>
  );
}

function floatStyle(amplitude: number, speed: number, phase: number): CSSProperties {
  return {
    '--float-amp': `${amplitude}px`,
    '--float-dur': `${Math.round((2 * Math.PI * 100) / speed) / 100}s`,
    '--float-delay': `${-phase}s`,
  } as CSSProperties;
}

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotLink, setForgotLink] = useState('');
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    document.title = 'Log In | StoryBook';
    const params = new URLSearchParams(window.location.search);
    const oauthToken = params.get('oauth_token');
    const oauth = params.get('oauth');
    if (oauthToken) {
      window.localStorage.setItem('storybook.token', oauthToken);
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${oauthToken}` } })
        .then(async (response) => {
          if (!response.ok) throw new Error('Sign-in failed');
          const payload = (await response.json()) as { user: { id: string; name: string; email: string } };
          setUser({ id: payload.user.id, name: payload.user.name, email: payload.user.email });
          await navigate({ to: '/dashboard/our-family' });
        })
        .catch(() => {
          window.localStorage.removeItem('storybook.token');
          setServerError('Google sign-in could not be completed. Please try again.');
          window.history.replaceState(null, '', '/login');
        });
    } else if (oauth === 'unavailable') {
      setNotice('Google sign-in is not configured on this server yet. Use your email and password.');
    } else if (oauth === 'suspended') {
      setServerError('This account has been suspended. Please contact support.');
    } else if (oauth === 'failed') {
      setServerError('Google sign-in was cancelled or failed. Please try again.');
    } else if (params.get('reset') === '1') {
      setNotice('Your password has been changed. Sign in with your new password.');
    }
  }, [navigate, setUser]);

  const onSubmit = async (data: LoginValues) => {
    setServerError('');
    setNotice('');
    let response: Response;
    try {
      response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, ...(twoFactorRequired ? { twoFactorCode } : {}) }),
      });
    } catch {
      setServerError('Could not reach the sign-in service. Check your connection and try again.');
      return;
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      setServerError('The sign-in service returned an unreadable response. Please try again.');
      return;
    }

    if (response.ok && payload && typeof payload === 'object' && (payload as { twoFactorRequired?: boolean }).twoFactorRequired) {
      setTwoFactorRequired(true);
      setNotice(
        typeof (payload as { message?: string }).message === 'string'
          ? (payload as { message: string }).message
          : 'Enter the 6-digit code from your authenticator app.',
      );
      return;
    }

    if (!response.ok) {
      const message =
        payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
          ? payload.error
          : 'We could not sign you in. Please check your details and try again.';
      setServerError(message);
      return;
    }

    if (!isLoginResponse(payload)) {
      setServerError('The sign-in service returned an invalid response. Please try again.');
      return;
    }

    window.localStorage.setItem('storybook.token', payload.token);
    setUser({ id: payload.user.id, name: payload.user.name, email: payload.user.email });
    document.title = 'StoryBook';
    await navigate({ to: '/dashboard/our-family' });
  };

  const submitForgot = async (event: FormEvent) => {
    event.preventDefault();
    if (forgotBusy) return;
    setForgotBusy(true);
    setForgotMsg('');
    setForgotLink('');
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() || getValues('email') || '' }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string; resetUrl?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not start the reset');
      setForgotMsg(payload?.message ?? 'Check your email for a reset link.');
      if (payload?.resetUrl) setForgotLink(payload.resetUrl);
    } catch (err) {
      setForgotMsg(err instanceof Error ? err.message : 'Could not start the reset');
    } finally {
      setForgotBusy(false);
    }
  };

  const showProviderNotice = (provider: string) => {
    setServerError('');
    setNotice(`${provider} sign-in is not connected yet. Please use your email and password for now.`);
  };

  return (
    <div className="auth-page">
      <div className="auth-row auth-login">
        <div className="auth-glow auth-glow-pink" aria-hidden="true" />
        <div className="auth-glow auth-glow-blue" aria-hidden="true" />

        <div className="auth-form-col">
          <div className="auth-logo-row">
            <a className="auth-logo" aria-label="StoryBook home" href="/">
              <LogoMark className="auth-logo-mark" />
              StoryBook
            </a>
          </div>

          <main className="auth-form-middle auth-form-middle--form">
            <div className="auth-form-box">
              <h1 className="auth-title">
                Welcome{' '}
                <span className="auth-accent-pink">back.</span>
              </h1>
              <p className="auth-intro">Your family&apos;s stories are right where you left them.</p>

              <button
                type="button"
                className="auth-social auth-form-start"
                onClick={() => {
                  window.location.href = '/api/auth/google';
                }}
              >
                <GoogleIcon />
                Continue with Google
              </button>
              <button
                type="button"
                className="auth-social auth-social-apple auth-social-next"
                onClick={() => showProviderNotice('Apple')}
              >
                <AppleIcon />
                Continue with Apple
              </button>

              <div className="auth-divider">or with email</div>

              {forgotOpen ? (
                <form onSubmit={submitForgot} noValidate>
                  <p className="auth-intro">Enter your account email and we’ll send a link to choose a new password.</p>
                  <label htmlFor="forgot-email" className="auth-label">Email</label>
                  <input
                    id="forgot-email"
                    type="email"
                    className="auth-input"
                    placeholder="you@family.com"
                    value={forgotEmail}
                    onChange={(event) => setForgotEmail(event.target.value)}
                    autoComplete="email"
                    required
                  />
                  {forgotMsg ? (
                    <p className="auth-notice" role="status">
                      {forgotMsg}{' '}
                      {forgotLink ? (
                        <a className="auth-tap-link" href={forgotLink}>Open reset link</a>
                      ) : null}
                    </p>
                  ) : null}
                  <button type="submit" className="auth-submit" disabled={forgotBusy} style={{ marginTop: 14 }}>
                    <span>{forgotBusy ? 'Sending…' : 'Send reset link'}</span>
                    <span className="auth-submit-tile" aria-hidden="true">→</span>
                  </button>
                  <p className="auth-switch">
                    <button type="button" className="auth-link-button" onClick={() => { setForgotOpen(false); setForgotMsg(''); setForgotLink(''); }}>
                      Back to sign in
                    </button>
                  </p>
                </form>
              ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <label htmlFor="login-email" className="auth-label">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  className={errors.email ? 'auth-input auth-input-error' : 'auth-input'}
                  placeholder="you@family.com"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'login-email-error' : undefined}
                  {...register('email')}
                />
                {errors.email ? (
                  <p id="login-email-error" className="auth-field-error">
                    {errors.email.message}
                  </p>
                ) : null}

                <div className="auth-label-row">
                  <label htmlFor="login-password" className="auth-label">
                    Password
                  </label>
                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={() => {
                      setServerError('');
                      setNotice('');
                      setForgotEmail(getValues('email') ?? '');
                      setForgotOpen(true);
                    }}
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="auth-pw-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    className={errors.password ? 'auth-input auth-input-error' : 'auth-input'}
                    placeholder="Your password"
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'login-password-error' : undefined}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="auth-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password ? (
                  <p id="login-password-error" className="auth-field-error">
                    {errors.password.message}
                  </p>
                ) : null}

                {twoFactorRequired ? (
                  <>
                    <label htmlFor="login-2fa" className="auth-label" style={{ marginTop: 12 }}>
                      Authentication code
                    </label>
                    <input
                      id="login-2fa"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="auth-input"
                      placeholder="6-digit code from your app"
                      value={twoFactorCode}
                      onChange={(event) => setTwoFactorCode(event.target.value)}
                      autoComplete="one-time-code"
                      required
                    />
                  </>
                ) : null}

                {notice ? (
                  <p className="auth-notice" role="status">
                    {notice}
                  </p>
                ) : null}
                {serverError ? (
                  <p className="auth-notice auth-notice-error" role="alert">
                    {serverError}
                  </p>
                ) : null}

                <button type="submit" className="auth-submit" disabled={isSubmitting}>
                  <span>{isSubmitting ? 'Logging in…' : twoFactorRequired ? 'Verify & Log In' : 'Log In'}</span>
                  <span className="auth-submit-tile" aria-hidden="true">
                    →
                  </span>
                </button>
              </form>
              )}

              <p className="auth-switch">
                New to StoryBook?{' '}
                <a className="auth-tap-link" href="/signup">
                  Create a free account
                </a>
              </p>
            </div>
          </main>

          <div className="auth-footnote">
            Same account as the app. © {new Date().getFullYear()} StoryBook
          </div>
        </div>

        <div className="auth-cards-col" aria-hidden="true">
          <div className="auth-cluster">
            <div
              className="auth-card-pos"
              style={{ left: '-270px', top: '-300px', transform: 'rotate(-9deg)' }}
            >
              <div
                className="auth-photo-card"
                style={{ width: '240px', height: '310px', '--card': '#ffffff', ...floatStyle(8, 0.6, 0) } as CSSProperties}
              >
                <div className="auth-photo-card-inner">
                  <img
                    alt=""
                    className="auth-photo-img"
                    loading="eager"
                    decoding="async"
                    src="/krishna/krishna-flute-vrindavan.jpg"
                  />
                  <span className="auth-photo-label">Krishna among the gopis</span>
                </div>
              </div>
            </div>

            <div
              className="auth-card-pos"
              style={{ left: '30px', top: '-250px', zIndex: 2, transform: 'rotate(7deg)' }}
            >
              <div
                className="auth-quote-card"
                style={
                  {
                    width: '250px',
                    height: '300px',
                    '--card': '#111827',
                    '--fg': '#ffffff',
                    ...floatStyle(9, 0.5, 2),
                  } as CSSProperties
                }
              >
                <div className="auth-quote-mark">“</div>
                <div className="auth-quote-text">Whenever righteousness declines, I arise.</div>
                <div className="auth-quote-by">
                  <span className="auth-quote-initial">K</span>
                  <span className="auth-quote-name">Lord Krishna, Bhagavad Gita</span>
                </div>
              </div>
            </div>

            <div
              className="auth-card-pos"
              style={{ left: '-220px', top: '20px', zIndex: 1, transform: 'rotate(-2deg)' }}
            >
              <div
                className="auth-photo-card"
                style={{ width: '270px', height: '340px', '--card': '#ffffff', ...floatStyle(7, 0.7, 4) } as CSSProperties}
              >
                <div className="auth-photo-card-inner">
                  <img
                    alt=""
                    className="auth-photo-img"
                    loading="eager"
                    decoding="async"
                    src="/krishna/krishna-with-cow.jpg"
                  />
                  <span className="auth-photo-label">Krishna with the cows</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { loginSchema, type LoginValues } from '../schemas/auth';
import { useAppStore } from '../store/useAppStore';
import { AuthPanel } from './AuthPanel';
import { NewNav } from './NewNav';
import { ArrowRight } from './icons';
import './public-site.css';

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

export function PublicLoginPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    const previous = document.title;
    document.title = 'Log in · StoryBook';
    window.scrollTo(0, 0);
    setSignedIn(Boolean(window.localStorage.getItem('storybook.token')));
    return () => {
      document.title = previous;
    };
  }, []);

  const onSubmit = async (data: LoginValues) => {
    setServerError('');
    setNotice('');
    let response: Response;
    try {
      response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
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
    await navigate({ to: '/dashboard/our-family' });
  };

  return (
    <div className="ps-page ps-auth-page">
      <NewNav />

      <main className="ps-auth-main">
        <div className="ps-wrap ps-auth-grid">
          <section className="ps-auth-card" aria-labelledby="ps-login-title">
            <span className="ps-eyebrow">
              <span className="ps-eyebrow-dot" aria-hidden="true" />
              Welcome back
            </span>
            <h1 id="ps-login-title" className="ps-auth-title">
              Log in to your <em>family stories.</em>
            </h1>
            <p className="ps-auth-lead">Your family’s stories are right where you left them.</p>

            {signedIn ? (
              <p className="ps-auth-notice ps-auth-notice-success ps-auth-signed-in" role="status">
                You’re already signed in.{' '}
                <a href="/dashboard/our-family">Open your dashboard</a>
              </p>
            ) : null}

            <form className="ps-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="ps-field">
                <label htmlFor="ps-login-email">Email</label>
                <input
                  id="ps-login-email"
                  type="email"
                  placeholder="you@family.com"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'ps-login-email-error' : undefined}
                  {...register('email')}
                />
                {errors.email ? (
                  <p id="ps-login-email-error" className="ps-field-error">
                    {errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="ps-field">
                <div className="ps-field-row">
                  <label htmlFor="ps-login-password">Password</label>
                  <button
                    type="button"
                    className="ps-link-btn"
                    onClick={() => {
                      setServerError('');
                      setNotice('Password reset is not available yet. Please contact the StoryBook team for help.');
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="ps-pw-wrap">
                  <input
                    id="ps-login-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Your password"
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'ps-login-password-error' : undefined}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    className="ps-pw-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password ? (
                  <p id="ps-login-password-error" className="ps-field-error">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              {notice ? (
                <p className="ps-auth-notice" role="status">
                  {notice}
                </p>
              ) : null}
              {serverError ? (
                <p className="ps-auth-notice ps-auth-notice-error" role="alert">
                  {serverError}
                </p>
              ) : null}

              <button type="submit" className="ps-btn ps-btn-primary ps-auth-submit" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Logging in…' : 'Log in'}</span>
                <span className="ps-btn-tile" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              </button>
            </form>

            <p className="ps-auth-switch">
              New to StoryBook? <a href="/home/signup">Create a free account</a>
            </p>
          </section>

          <AuthPanel
            image="/landing/hero-nan-twins.jpg"
            imageAlt="A grandmother sitting with her grandchildren"
            kicker="Welcome home"
            quote="It captured the essence of him and the life he lived. Our family will treasure it for years to come."
            by="Andrea · Dudley, UK"
            points={[
              'Only the people you invite can see your family’s memories',
              '46 ready-made questions to get everyone talking',
              'Turn your stories into a printed Memory Book',
            ]}
          />
        </div>
      </main>

      <div className="ps-auth-foot">
        <div className="ps-wrap ps-auth-foot-inner">
          <span>© {new Date().getFullYear()} StoryBook. All rights reserved.</span>
          <span>
            <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/home">Home</a>
          </span>
        </div>
      </div>
    </div>
  );
}

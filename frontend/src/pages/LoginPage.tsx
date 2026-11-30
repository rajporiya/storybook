import { useState } from 'react';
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
  };
};

function isLoginResponse(value: unknown): value is LoginResponse {
  if (!value || typeof value !== 'object') return false;
  const response = value as Record<string, unknown>;
  if (typeof response.token !== 'string' || !response.user || typeof response.user !== 'object') return false;
  const user = response.user as Record<string, unknown>;
  return typeof user.id === 'string' && typeof user.name === 'string' && typeof user.email === 'string';
}

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginValues) => {
    setServerError('');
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
    await navigate({ to: '/' });
  };

  return (
    <main className="login-page">
      <a className="login-brand" href="/" aria-label="StoryBook home">
        <LogoMark className="login-brand-mark" />
        <span>StoryBook</span>
      </a>

      <div className="login-layout">
        <section className="login-panel" aria-labelledby="login-title">
          <span className="login-kicker">Your family, right where you left off</span>
          <h1 id="login-title">Welcome <span>back.</span></h1>
          <p className="login-intro">Sign in to pick up the stories, photos and moments your family is keeping together.</p>

          <form className="login-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <label className="login-field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@family.com"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                {...register('email')}
              />
              {errors.email ? <small id="login-email-error" className="login-field-error">{errors.email.message}</small> : null}
            </label>

            <label className="login-field">
              <span className="login-password-label">
                Password
                <button
                  type="button"
                  className="login-text-button"
                  onClick={() => setResetMessage('Password reset is not available yet. Please contact the StoryBook team for help.')}
                >
                  Forgot password?
                </button>
              </span>
              <span className="login-password-control">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'login-password-error' : undefined}
                  {...register('password')}
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
              {errors.password ? <small id="login-password-error" className="login-field-error">{errors.password.message}</small> : null}
            </label>

            {resetMessage ? <p className="login-notice" role="status">{resetMessage}</p> : null}
            {serverError ? <p className="login-error" role="alert">{serverError}</p> : null}

            <button className="login-submit" type="submit" disabled={isSubmitting}>
              <span>{isSubmitting ? 'Signing in…' : 'Log in'}</span>
              <span className="login-submit-arrow" aria-hidden="true">→</span>
            </button>
          </form>

          <p className="login-signup-prompt">
            New to StoryBook? <a href="/signup">Create a free account</a>
          </p>
        </section>

        <aside className="login-art" aria-label="A glimpse of family memories">
          <div className="login-memory-card login-memory-photo login-memory-photo-one">
            <div className="login-abstract-photo login-photo-table" />
            <span>Sunday around the table</span>
          </div>
          <div className="login-memory-card login-memory-quote">
            <span className="login-quote-mark" aria-hidden="true">“</span>
            <p>We always found a reason to stay for one more cup of tea.</p>
            <span className="login-quote-credit"><i /> A note from the family</span>
          </div>
          <div className="login-memory-card login-memory-photo login-memory-photo-two">
            <div className="login-abstract-photo login-photo-garden" />
            <span>One afternoon in the garden</span>
          </div>
          <div className="login-art-caption"><span /> Little moments, kept together</div>
        </aside>
      </div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { signupSchema, type SignupValues } from '../schemas/auth';
import { useAppStore } from '../store/useAppStore';
import { AuthPanel } from './AuthPanel';
import { NewNav } from './NewNav';
import { ArrowRight, Check } from './icons';
import './public-site.css';

type RegisterResponse = {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
};

function isRegisterResponse(value: unknown): value is RegisterResponse {
  if (!value || typeof value !== 'object') return false;
  const response = value as Record<string, unknown>;
  if (typeof response.token !== 'string' || !response.user || typeof response.user !== 'object') return false;
  const user = response.user as Record<string, unknown>;
  return typeof user.id === 'string' && typeof user.name === 'string' && typeof user.email === 'string';
}

function errorFromPayload(payload: unknown): string {
  if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string') {
    return payload.error;
  }
  return 'We could not create your account. Please check your details and try again.';
}

function passwordScore(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score += 1;
  return password ? Math.max(1, score) : 0;
}

const strengthLabels = ['', 'Weak', 'Okay', 'Good', 'Strong'];

export function PublicSignupPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);
  const inviteCode = new URLSearchParams(window.location.search).get('family')?.trim().toUpperCase() ?? '';
  const [familyName, setFamilyName] = useState('');
  const [familyError, setFamilyError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      promoCode: '',
      acceptTerms: false,
    },
  });

  useEffect(() => {
    const previous = document.title;
    document.title = 'Create account · StoryBook';
    window.scrollTo(0, 0);
    setSignedIn(Boolean(window.localStorage.getItem('storybook.token')));
    return () => {
      document.title = previous;
    };
  }, []);

  const password = watch('password') ?? '';
  const strength = passwordScore(password);

  const onSubmit = async (data: SignupValues) => {
    setServerError('');
    if (!familyName.trim()) {
      setFamilyError('Give your family library a name to continue.');
      return;
    }
    setFamilyError('');
    let response: Response;
    try {
      response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          password: data.password,
          familyName: familyName.trim(),
        }),
      });
    } catch {
      setServerError('Could not reach the sign-up service. Check your connection and try again.');
      return;
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      setServerError('The sign-up service returned an unreadable response. Please try again.');
      return;
    }

    if (!response.ok) {
      setServerError(errorFromPayload(payload));
      return;
    }

    if (!isRegisterResponse(payload)) {
      setServerError('The sign-up service returned an invalid response. Please try again.');
      return;
    }

    window.localStorage.setItem('storybook.token', payload.token);
    window.localStorage.setItem('storybook.familyName', familyName.trim());
    if (inviteCode) {
      try {
        await fetch('/api/family/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${payload.token}` },
          body: JSON.stringify({ code: inviteCode }),
        });
      } catch {
        // A failed invite should never block a new account.
      }
    }
    setUser({ id: payload.user.id, name: payload.user.name, email: payload.user.email });
    await navigate({ to: '/dashboard/our-family' });
  };

  const alertMessage = serverError || errors.name?.message || errors.password?.message || errors.acceptTerms?.message;

  return (
    <div className="ps-page ps-auth-page">
      <NewNav />

      <main className="ps-auth-main">
        <div className="ps-wrap ps-auth-grid">
          <section className="ps-auth-card" aria-labelledby="ps-signup-title">
            <span className="ps-eyebrow">
              <span className="ps-eyebrow-dot" aria-hidden="true" />
              Create your account
            </span>
            <h1 id="ps-signup-title" className="ps-auth-title">
              Start your family’s <em>story.</em>
            </h1>
            <p className="ps-auth-lead">
              Stories, voices, and the moments no photo can capture — all in one private place your family can
              share and grow.
            </p>
            <ul className="ps-auth-perks">
              <li>
                <Check size={13} /> Free to start
              </li>
              <li>
                <Check size={13} /> No credit card
              </li>
              <li>
                <Check size={13} /> Two minutes
              </li>
            </ul>

            {inviteCode ? (
              <p className="ps-auth-notice ps-auth-invite" role="status">
                You’ve been invited to a family on StoryBook. Create your account and you’ll join them automatically.
              </p>
            ) : null}

            {signedIn ? (
              <p className="ps-auth-notice ps-auth-notice-success ps-auth-signed-in" role="status">
                You’re already signed in.{' '}
                <a href="/dashboard/our-family">Open your dashboard</a>
              </p>
            ) : null}

            <form className="ps-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="ps-field">
                <label htmlFor="ps-signup-family">Family Library Name</label>
                <input
                  id="ps-signup-family"
                  type="text"
                  placeholder="e.g. The Sharma Family"
                  value={familyName}
                  aria-invalid={!!familyError}
                  aria-describedby={familyError ? 'ps-signup-family-error' : undefined}
                  onChange={(event) => {
                    setFamilyName(event.target.value);
                    setFamilyError('');
                  }}
                />
                {familyError ? (
                  <p id="ps-signup-family-error" className="ps-field-error">
                    {familyError}
                  </p>
                ) : (
                  <p className="ps-field-hint">You’ll be the owner. Invite family members any time.</p>
                )}
              </div>

              <div className="ps-field-grid">
                <div className="ps-field">
                  <label htmlFor="ps-signup-name">Full Name</label>
                  <input
                    id="ps-signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? 'ps-signup-name-error' : undefined}
                    {...register('name')}
                  />
                  {errors.name ? (
                    <p id="ps-signup-name-error" className="ps-field-error">
                      {errors.name.message}
                    </p>
                  ) : null}
                </div>

                <div className="ps-field">
                  <label htmlFor="ps-signup-email">Email</label>
                  <input
                    id="ps-signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@family.com"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'ps-signup-email-error' : undefined}
                    {...register('email')}
                  />
                  {errors.email ? (
                    <p id="ps-signup-email-error" className="ps-field-error">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="ps-field">
                <label htmlFor="ps-signup-password">Password</label>
                <div className="ps-pw-wrap">
                  <input
                    id="ps-signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'ps-signup-password-error' : undefined}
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
                <div className="ps-meter" data-score={strength}>
                  <div className="ps-meter-bars" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="ps-meter-label" aria-live="polite">
                    {strengthLabels[strength]}
                  </span>
                </div>
                {errors.password ? (
                  <p id="ps-signup-password-error" className="ps-field-error">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <label className="ps-check">
                <input type="checkbox" aria-invalid={!!errors.acceptTerms} {...register('acceptTerms')} />
                <span>
                  I agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.
                </span>
              </label>

              {alertMessage ? (
                <p className="ps-auth-notice ps-auth-notice-error" role="alert">
                  {alertMessage}
                </p>
              ) : null}

              <button type="submit" className="ps-btn ps-btn-primary ps-auth-submit" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Creating your account…' : 'Create free account'}</span>
                <span className="ps-btn-tile" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              </button>
            </form>

            <p className="ps-auth-switch">
              Already have an account? <a href="/home/login">Log in</a>
            </p>
          </section>

          <AuthPanel
            image="/landing/hero-sunday-dinner.jpg"
            imageAlt="A family gathered around the table for Sunday dinner"
            kicker="Free to start"
            quote="StoryBook finally gave those memories a place where they can be easily enjoyed and shared."
            by="Nicole · Nampa, US"
            points={[
              '1 GB of shared family space, free to start',
              'Unlimited family members on every plan',
              'Private by default — nothing goes public unless you choose',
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

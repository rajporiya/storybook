import { useEffect, useState, type CSSProperties } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import { signupSchema, type SignupValues } from '../schemas/auth';
import { useAppStore } from '../store/useAppStore';
import './signup.css';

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

function BackIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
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

export function SignupPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((state) => state.setUser);
  const inviteCode = new URLSearchParams(window.location.search).get('family')?.trim().toUpperCase() ?? '';
  const [step, setStep] = useState<1 | 2>(inviteCode ? 2 : 1);
  const [familyName, setFamilyName] = useState('');
  const [familyError, setFamilyError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [providerNotice, setProviderNotice] = useState('');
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
    document.title = 'Sign Up | StoryBook';
  }, []);

  const password = watch('password') ?? '';
  const strength = passwordScore(password);

  const continueToAccount = () => {
    if (!familyName.trim()) {
      setFamilyError('Give your family library a name to continue.');
      return;
    }
    setFamilyError('');
    setServerError('');
    setProviderNotice('');
    setStep(2);
  };

  const onSubmit = async (data: SignupValues) => {
    setServerError('');
    setProviderNotice('');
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
    if (familyName.trim()) {
      window.localStorage.setItem('storybook.familyName', familyName.trim());
    }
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

  const showProviderNotice = (provider: string) => {
    setServerError('');
    setProviderNotice(`${provider} sign-up is not connected yet. Please continue with your email for now.`);
  };

  const alertMessage =
    serverError ||
    errors.name?.message ||
    errors.password?.message ||
    errors.acceptTerms?.message;

  return (
    <div className="signup-page">
      <div className="signup-row">
        <div className="signup-glow signup-glow-pink" aria-hidden="true" />
        <div className="signup-glow signup-glow-blue" aria-hidden="true" />

        <div className="signup-form-col">
          <div className="signup-logo-row">
            <a className="signup-logo" aria-label="StoryBook home" href="/">
              <LogoMark className="signup-logo-mark" />
              StoryBook
            </a>
          </div>

          <main className="signup-form-middle">
            <div className="signup-form-box">
              <h1 className="signup-title">
                Start your family&apos;s{' '}
                <span className="signup-accent-pink">story.</span>
              </h1>
              <p className="signup-intro">
                Stories, voices, and the moments no photo can capture. All in one place your family can
                share and grow.
              </p>

              <div className="signup-dots">
                <ul className="signup-dots-list">
                  <li>Free to start</li>
                  <li>No credit card</li>
                  <li>Two minutes</li>
                </ul>
              </div>

              <div className="signup-flow">
                {inviteCode ? (
                  <div className="signup-invite-note">
                    <span className="signup-invite-dot" aria-hidden="true" />
                    <p>
                      You’ve been invited to a family on StoryBook. Create your account and you’ll join them automatically.
                    </p>
                  </div>
                ) : null}
                <div className="signup-step-top">
                  {step === 2 && !inviteCode ? (
                    <button
                      type="button"
                      className="signup-back"
                      onClick={() => {
                        setStep(1);
                        setServerError('');
                        setProviderNotice('');
                      }}
                    >
                      <BackIcon />
                      Back
                    </button>
                  ) : null}
                  <div className="signup-steps" aria-hidden="true">
                    <span className={step === 1 ? 'signup-step signup-step-active' : 'signup-step'} />
                    <span className={step === 2 ? 'signup-step signup-step-active' : 'signup-step'} />
                  </div>
                </div>

                {step === 1 ? (
                  <>
                    <h2 className="signup-step-title">
                      Name your <span className="signup-accent-blue">Family Library.</span>
                    </h2>
                    <p className="signup-step-text">
                      You&apos;ll be the owner. Invite family members to contribute memories, photos, and
                      stories together.
                    </p>

                    <div className="signup-first-field">
                      <label htmlFor="signup-family-name" className="signup-label">
                        Family Library Name
                      </label>
                      <input
                        id="signup-family-name"
                        required
                        value={familyName}
                        onChange={(event) => {
                          setFamilyName(event.target.value);
                          setFamilyError('');
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            continueToAccount();
                          }
                        }}
                        placeholder="e.g. The Smith Family"
                        className="signup-input"
                      />
                    </div>

                    {familyName.trim() ? (
                      <div className="signup-preview">
                        <p className="signup-tag signup-preview-label">Your library</p>
                        <p className="signup-preview-name">{familyName.trim()}</p>
                      </div>
                    ) : null}

                    {familyError ? (
                      <div className="signup-notice" role="alert">
                        {familyError}
                      </div>
                    ) : null}

                    <button type="button" className="signup-submit" onClick={continueToAccount}>
                      <span>Continue</span>
                      <span className="signup-submit-tile" aria-hidden="true">
                        →
                      </span>
                    </button>

                    <p className="signup-switch">
                      Already have an account?{' '}
                      <a className="signup-tap-link" href="/login">
                        Log in
                      </a>
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="signup-step-title">
                      Create your <span className="signup-accent-blue">account.</span>
                    </h2>
                    <p className="signup-step-text">Almost there. Just your details now.</p>

                    <button
                      type="button"
                      className="signup-social signup-first-field"
                      onClick={() => showProviderNotice('Google')}
                    >
                      <GoogleIcon />
                      Continue with Google
                    </button>
                    <button
                      type="button"
                      className="signup-social signup-social-apple signup-social-next"
                      onClick={() => showProviderNotice('Apple')}
                    >
                      <AppleIcon />
                      Continue with Apple
                    </button>

                    <p className="signup-google-note">
                      By continuing with Google or Apple you agree to the{' '}
                      <a href="/terms">Terms</a> and <a href="/privacy-policy">Privacy Policy</a>.
                    </p>

                    {providerNotice ? (
                      <p className="signup-provider-note" role="status">
                        {providerNotice}
                      </p>
                    ) : null}

                    <div className="signup-divider">or with email</div>

                    <form onSubmit={handleSubmit(onSubmit)} noValidate>
                      <div>
                        <label htmlFor="signup-full-name" className="signup-label">
                          Full Name
                        </label>
                        <input
                          id="signup-full-name"
                          required
                          autoComplete="name"
                          className="signup-input"
                          aria-invalid={!!errors.name}
                          {...register('name')}
                        />
                      </div>

                      <div className="signup-field">
                        <label htmlFor="signup-email" className="signup-label">
                          Email
                        </label>
                        <input
                          id="signup-email"
                          required
                          type="email"
                          placeholder="you@family.com"
                          autoComplete="email"
                          className={errors.email ? 'signup-input signup-input-error' : 'signup-input'}
                          aria-invalid={!!errors.email}
                          aria-describedby={errors.email ? 'signup-email-error' : undefined}
                          {...register('email')}
                        />
                        {errors.email ? (
                          <p id="signup-email-error" className="signup-field-error">
                            {errors.email.message}
                          </p>
                        ) : null}
                      </div>

                      <div className="signup-field">
                        <label htmlFor="signup-password" className="signup-label">
                          Password
                        </label>
                        <div className="signup-pw-wrap">
                          <input
                            id="signup-password"
                            required
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            className={errors.password ? 'signup-input signup-input-error' : 'signup-input'}
                            aria-invalid={!!errors.password}
                            {...register('password')}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="signup-toggle"
                          >
                            {showPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        <div className="signup-meter" data-score={strength}>
                          <div className="signup-meter-bars" aria-hidden="true">
                            <span className="signup-meter-bar" />
                            <span className="signup-meter-bar" />
                            <span className="signup-meter-bar" />
                            <span className="signup-meter-bar" />
                          </div>
                          <span className="signup-meter-label" aria-live="polite">
                            {strengthLabels[strength]}
                          </span>
                        </div>
                      </div>

                      <div className="signup-field">
                        <label htmlFor="signup-promo-code" className="signup-label">
                          Promo / Referral Code <span className="signup-optional">(optional)</span>
                        </label>
                        <input
                          id="signup-promo-code"
                          className="signup-input"
                          {...register('promoCode')}
                        />
                      </div>

                      <div className="signup-checks">
                        <label className="signup-check signup-check-pad">
                          <input
                            type="checkbox"
                            required
                            aria-invalid={!!errors.acceptTerms}
                            {...register('acceptTerms')}
                          />
                          <span>
                            I agree to the <a href="/terms">Terms</a> and{' '}
                            <a href="/privacy-policy">Privacy Policy</a>.
                          </span>
                        </label>
                      </div>

                      <p className="signup-google-note">
                        We will email you about your account and your family, plus occasional letters from
                        our founder with tips and news about StoryBook and Premium. You can unsubscribe from
                        the family updates and the founder’s letters at any time.
                      </p>

                      {alertMessage ? (
                        <div className="signup-notice" role="alert">
                          {alertMessage}
                        </div>
                      ) : null}

                      <button type="submit" className="signup-submit" disabled={isSubmitting}>
                        <span>{isSubmitting ? 'Creating your account…' : 'Create free account'}</span>
                        <span className="signup-submit-tile" aria-hidden="true">
                          →
                        </span>
                      </button>
                    </form>

                    <p className="signup-switch">
                      Already have an account?{' '}
                      <a className="signup-tap-link" href="/login">
                        Log in
                      </a>
                    </p>
                  </>
                )}
              </div>
            </div>
          </main>

          <div className="signup-footnote">
            Same account as the app. © {new Date().getFullYear()} StoryBook
          </div>
        </div>

        <div className="signup-cards-col" aria-hidden="true">
          <div className="signup-cluster">
            <div
              className="signup-card-pos"
              style={{ left: '-270px', top: '-290px', transform: 'rotate(-7deg)' }}
            >
              <div
                className="signup-photo-card"
                style={{ width: '260px', height: '330px', '--card': '#1746a2', ...floatStyle(8, 0.55, 1) } as CSSProperties}
              >
                <div className="signup-photo-card-inner">
                  <img
                    alt=""
                    className="signup-photo-img"
                    loading="eager"
                    decoding="async"
                    src="/krishna/krishna-nanda-yashoda-baby.jpg"
                  />
                  <span className="signup-photo-label">Nanda and baby Krishna</span>
                </div>
              </div>
            </div>

            <div
              className="signup-card-pos"
              style={{ left: '40px', top: '-220px', zIndex: 2, transform: 'rotate(6deg)' }}
            >
              <div
                className="signup-quote-card"
                style={
                  {
                    width: '250px',
                    height: '290px',
                    '--card': '#d1a450',
                    '--fg': '#091747',
                    ...floatStyle(9, 0.6, 3),
                  } as CSSProperties
                }
              >
                <div className="signup-quote-mark">“</div>
                <div className="signup-quote-text">The soul is never born and never dies.</div>
                <div className="signup-quote-by">
                  <span className="signup-quote-initial">K</span>
                  <span className="signup-quote-name">Lord Krishna, Bhagavad Gita</span>
                </div>
              </div>
            </div>

            <div
              className="signup-card-pos"
              style={{ left: '-220px', top: '90px', zIndex: 1, transform: 'rotate(-3deg)' }}
            >
              <div
                className="signup-photo-card"
                style={{ width: '280px', height: '230px', '--card': '#2e7d5b', ...floatStyle(7, 0.7, 5) } as CSSProperties}
              >
                <div className="signup-photo-card-inner">
                  <img
                    alt=""
                    className="signup-photo-img"
                    loading="eager"
                    decoding="async"
                    src="/krishna/krishna-radha-spring.jpg"
                  />
                  <span className="signup-photo-label">Krishna and Radha</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

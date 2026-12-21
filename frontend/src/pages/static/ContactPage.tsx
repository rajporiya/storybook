import { useState, type FormEvent } from 'react';
import { PageSection, StaticShell } from './StaticShell';

const topics = [
  'General question',
  'Premium and billing',
  'Memory Books and prints',
  'Privacy and my data',
  'Report a problem',
];

const SUPPORT_EMAIL = 'support@storybook.com';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(topics[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(false);

    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your name, email and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    const subject = `[${topic}] Message from ${name.trim()}`;
    const body = [`Name: ${name.trim()}`, `Email: ${email.trim()}`, `Topic: ${topic}`, '', message.trim()].join('\n');
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return (
    <StaticShell
      eyebrow="Contact"
      documentTitle="Contact"
      title="We’re here to help."
      lead="Questions about your family’s space, Premium, Memory Books or privacy? Send us a message and a real person will get back to you."
    >
      <PageSection className="static-section-tight static-section-last">
        <div className="contact-layout">
          <form className="contact-form" onSubmit={handleSubmit} noValidate>
            <div className="contact-form-row">
              <div className="static-field">
                <label htmlFor="contact-name">Your name</label>
                <input
                  id="contact-name"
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
                <label htmlFor="contact-email">Email address</label>
                <input
                  id="contact-email"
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

            <div className="static-field">
              <label htmlFor="contact-topic">What is it about?</label>
              <select id="contact-topic" name="topic" value={topic} onChange={(event) => setTopic(event.target.value)}>
                {topics.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="static-field">
              <label htmlFor="contact-message">Your message</label>
              <textarea
                id="contact-message"
                name="message"
                placeholder="Tell us what you need help with…"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
              />
            </div>

            {error ? (
              <p className="contact-notice is-error" role="alert">
                {error}
              </p>
            ) : null}

            {sent && !error ? (
              <p className="contact-notice" role="status">
                Your email app should now open with your message ready to send to {SUPPORT_EMAIL}. If nothing opens,
                please email us directly at <strong>{SUPPORT_EMAIL}</strong>.
              </p>
            ) : null}

            <div className="contact-form-actions">
              <button type="submit" className="anc-btn-primary anc-btn-shadow">
                Send message
                <span className="anc-arrow-tile" aria-hidden="true">
                  →
                </span>
              </button>
              <span className="contact-form-hint">We usually reply within 2 working days.</span>
            </div>
          </form>

          <aside className="contact-aside" aria-label="Other ways to reach us">
            <div className="contact-channel">
              <span className="contact-channel-kicker">Email us</span>
              <strong>
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </strong>
              <p>For any question, including help with your account or an order.</p>
            </div>

            <div className="contact-channel">
              <span className="contact-channel-kicker">Quick answers</span>
              <strong>Common questions</strong>
              <p>
                Pricing, privacy, the app and your photos are answered in the{' '}
                <a href="/#faq">frequently asked questions</a>.
              </p>
              <div className="contact-topics">
                <a className="contact-topic" href="/pricing">
                  Pricing
                </a>
                <a className="contact-topic" href="/privacy">
                  Privacy
                </a>
                <a className="contact-topic" href="/memory-books">
                  Memory Books
                </a>
                <a className="contact-topic" href="/about">
                  About us
                </a>
              </div>
            </div>

            <div className="contact-channel">
              <span className="contact-channel-kicker">Privacy requests</span>
              <strong>Your data, your choice</strong>
              <p>
                Want a copy of your data or want your account deleted? Read{' '}
                <a href="/privacy#your-rights">your rights</a> and email us from the address on your account.
              </p>
            </div>
          </aside>
        </div>
      </PageSection>
    </StaticShell>
  );
}

import { useEffect, type ReactNode } from 'react';
import { Footer, Header } from '../../landing/Chrome';
import { Badge } from '../../landing/ui';
import '../../landing/landing.css';
import './static.css';

type StaticShellProps = {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  documentTitle?: string;
  actions?: ReactNode;
  children: ReactNode;
};

/**
 * Shared layout for the static / marketing pages (About, Pricing, Contact,
 * Privacy, Terms and 404). Mirrors the landing page chrome — glows, header,
 * footer — so the new pages feel like part of the same site.
 */
export function StaticShell({ eyebrow, title, lead, documentTitle, actions, children }: StaticShellProps) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${documentTitle ?? 'StoryBook'} · StoryBook`;
    return () => {
      document.title = previous;
    };
  }, [documentTitle]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="anc-page static-page" id="top">
      <div className="anc-glows" aria-hidden="true">
        <div className="anc-glow-top" />
        <div className="anc-glow-bottom" />
      </div>
      <Header />
      <main>
        <section className="static-hero">
          <div className="anc-wrap static-hero-inner">
            <Badge dot="var(--c2)">{eyebrow}</Badge>
            <h1 className="static-hero-title">{title}</h1>
            {lead ? <p className="static-hero-lead">{lead}</p> : null}
            {actions ? <div className="static-hero-actions">{actions}</div> : null}
          </div>
        </section>
        {children}
      </main>
      <Footer />
    </div>
  );
}

type PageSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: ReactNode;
  lead?: ReactNode;
  className?: string;
  children?: ReactNode;
};

export function PageSection({ id, eyebrow, title, lead, className = '', children }: PageSectionProps) {
  return (
    <section id={id} className={`anc-section static-section ${className}`}>
      <div className="anc-wrap">
        {eyebrow || title || lead ? (
          <div className="anc-head">
            {eyebrow ? <span className="static-eyebrow">{eyebrow}</span> : null}
            {title ? <h2 className="anc-h2">{title}</h2> : null}
            {lead ? <p className="anc-head-lead">{lead}</p> : null}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}

export type FaqItem = { q: string; a: string };

/** Reuses the landing page's FAQ accordion styling. */
export function PageFaq({ items, title = 'Common questions', lead }: { items: FaqItem[]; title?: string; lead?: string }) {
  return (
    <section id="faq" className="anc-section static-section" aria-labelledby="page-faq-title">
      <div className="anc-wrap anc-faq-layout">
        <div className="anc-head">
          <h2 id="page-faq-title" className="anc-h2">
            {title}
          </h2>
          {lead ? <p className="anc-head-lead">{lead}</p> : null}
        </div>
        <div className="anc-faq-list">
          {items.map((faq) => (
            <details className="anc-faq-item" key={faq.q}>
              <summary className="anc-faq-q">
                {faq.q}
                <span className="anc-faq-icon" aria-hidden="true">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14" />
                    <path d="M12 5v14" />
                  </svg>
                </span>
              </summary>
              <p className="anc-faq-a">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

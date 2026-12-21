import type { ReactNode } from 'react';

export type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

/** Table of contents + numbered legal sections, shared by Privacy and Terms. */
export function LegalBody({
  intro,
  sections,
}: {
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <section className="anc-section static-section static-section-last">
      <div className="anc-wrap legal-layout">
        <nav className="legal-toc" aria-label="On this page">
          <p className="legal-toc-title">On this page</p>
          <ol>
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="legal-body">
          <p className="legal-intro">{intro}</p>

          {sections.map((section, index) => (
            <section id={section.id} className="legal-section" key={section.id}>
              <h2>
                <span className="legal-num">{String(index + 1).padStart(2, '0')}</span>
                {section.title}
              </h2>
              {section.content}
            </section>
          ))}

          <div className="legal-back">
            <a className="anc-btn-outline" href="/contact">
              Contact us
            </a>
            <a className="anc-btn-outline" href="/">
              Back to home
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

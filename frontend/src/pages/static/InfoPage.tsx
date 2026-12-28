import { FinalCTA } from '../../landing/Sections';
import { PageSection, StaticShell } from './StaticShell';
import type { InfoPageContent } from './infoContent';

type InfoPageProps = {
  content: InfoPageContent;
};

/**
 * Data-driven static page used for the marketing, feature, comparison and
 * guide routes linked from the header and footer.
 */
export function InfoPage({ content }: InfoPageProps) {
  const tones = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];

  return (
    <StaticShell
      eyebrow={content.eyebrow}
      documentTitle={content.documentTitle ?? content.eyebrow}
      title={content.title}
      lead={content.lead}
      actions={
        <>
          <a className="anc-btn-primary anc-btn-shadow" href="/signup">
            Start For Free
            <span className="anc-arrow-tile" aria-hidden="true">
              →
            </span>
          </a>
          <a className="anc-btn-outline" href={content.secondaryCta?.href ?? '/pricing'}>
            {content.secondaryCta?.label ?? 'See pricing'}
          </a>
        </>
      }
    >
      <PageSection
        eyebrow={content.introEyebrow ?? 'Overview'}
        title={content.introTitle}
        className="static-section-tight"
      >
        <div className="static-split">
          <div className="static-split-copy">
            {content.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {content.highlights?.length ? (
            <aside className="static-panel" aria-label={content.highlightsTitle ?? 'Highlights'}>
              <p className="static-panel-title">{content.highlightsTitle ?? 'Highlights'}</p>
              <ul className="static-panel-list">
                {content.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </aside>
          ) : null}
        </div>
      </PageSection>

      {content.cards?.length ? (
        <PageSection eyebrow={content.cardsEyebrow ?? 'What you get'} title={content.cardsTitle}>
          <div className={`static-grid ${content.cards.length >= 4 ? 'static-grid-4' : 'static-grid-3'}`}>
            {content.cards.map((card, index) => (
              <article
                className="static-card"
                key={card.title}
                style={{ ['--tone' as string]: tones[index % tones.length] }}
              >
                <span className="static-card-dot" aria-hidden="true" />
                <h3 className="static-card-title">{card.title}</h3>
                <p className="static-card-text">{card.text}</p>
              </article>
            ))}
          </div>
        </PageSection>
      ) : null}

      {content.links?.length ? (
        <PageSection eyebrow={content.linksEyebrow ?? 'Explore'} title={content.linksTitle ?? 'More in this section'}>
          <div className="static-grid static-grid-3">
            {content.links.map((link, index) => (
              <a
                className="static-card"
                href={link.href}
                key={link.href}
                style={{ ['--tone' as string]: tones[index % tones.length], textDecoration: 'none' }}
              >
                <span className="static-card-dot" aria-hidden="true" />
                <h3 className="static-card-title">{link.title}</h3>
                <p className="static-card-text">{link.text}</p>
              </a>
            ))}
          </div>
        </PageSection>
      ) : null}

      <FinalCTA />
    </StaticShell>
  );
}

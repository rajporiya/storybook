import { PageSection, StaticShell } from './StaticShell';

const suggestions = [
  { href: '/', title: 'Home', text: 'Back to the start — how StoryBook works and why families love it.', tone: 'var(--c0)' },
  { href: '/stories', title: 'Our Stories', text: 'Read free family stories from around the world.', tone: 'var(--c3)' },
  { href: '/memory-books', title: 'Memory Books', text: 'Turn your photos and words into a printed hardcover.', tone: 'var(--c2)' },
  { href: '/pricing', title: 'Pricing', text: 'Free and Premium plans, plus Memory Books and prints.', tone: 'var(--c1)' },
  { href: '/about', title: 'About StoryBook', text: 'Why we built StoryBook and what we believe.', tone: 'var(--c0)' },
  { href: '/contact', title: 'Contact us', text: 'Need a hand? Send us a message and we’ll reply.', tone: 'var(--c2)' },
];

export function NotFoundPage() {
  return (
    <StaticShell
      eyebrow="Error 404"
      documentTitle="Page not found"
      title={
        <>
          <span className="nf-code">404</span>
          <span className="nf-title">This page seems to have wandered off.</span>
        </>
      }
      lead="The link may be broken, or the page may have moved. Let’s get you back to somewhere familiar."
      actions={
        <>
          <a className="anc-btn-primary anc-btn-shadow" href="/">
            Go back home
            <span className="anc-arrow-tile" aria-hidden="true">
              →
            </span>
          </a>
          <a className="anc-btn-outline" href="/stories">
            Read Our Stories
          </a>
        </>
      }
    >
      <PageSection
        className="static-section-tight static-section-last"
        title="Looking for something?"
        lead="Here are the places people visit most."
      >
        <div className="nf-grid">
          {suggestions.map((item) => (
            <a className="nf-card" href={item.href} key={item.title} style={{ ['--tone' as string]: item.tone }}>
              <strong>{item.title}</strong>
              <span>{item.text}</span>
            </a>
          ))}
        </div>
      </PageSection>
    </StaticShell>
  );
}

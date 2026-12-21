import { FinalCTA } from '../../landing/Sections';
import { ArrowRight } from '../../landing/ui';
import { PageSection, StaticShell } from './StaticShell';

const values = [
  {
    tone: 'var(--c0)',
    title: 'Private by default',
    text: 'Your family’s memories belong to your family. Nothing goes public unless you choose to publish it on Our Stories, and we never sell your data or show you ads.',
  },
  {
    tone: 'var(--c2)',
    title: 'Every voice matters',
    text: 'A grandparent, a teenager or a cousin on the other side of the world — everyone you invite can add memories, send questions and reply with a voice note.',
  },
  {
    tone: 'var(--c3)',
    title: 'The words behind the picture',
    text: 'A photo is a start, not the story. StoryBook keeps the who, the when and the why right alongside the picture, in the person’s own words.',
  },
  {
    tone: 'var(--c1)',
    title: 'Made to be held',
    text: 'Memory Books, canvas and acrylic prints turn the stories you save into something to give, display and pass down for generations.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Create your family',
    text: 'Start with a name, invite the people you love with one link or a personal email, and your private family space is ready.',
  },
  {
    number: '02',
    title: 'Save the stories',
    text: 'Write a memory, answer one of 46 ready-made questions, or record a voice note. Every member can add their side of the story.',
  },
  {
    number: '03',
    title: 'Keep it, or hold it',
    text: 'Read everything together in your family feed, then turn it into a printed Memory Book or a canvas print to keep forever.',
  },
];

const stats = [
  { value: '46', label: 'ready-made questions to get everyone talking' },
  { value: '∞', label: 'family members on every plan, free included' },
  { value: '1 GB', label: 'of shared family space, free to start' },
  { value: '20', label: 'countries we deliver Memory Books and prints to' },
];

export function AboutPage() {
  return (
    <StaticShell
      eyebrow="About StoryBook"
      documentTitle="About"
      title="A home for the stories only your family tells."
      lead="StoryBook is a private place for families to save memories in their own words and voices — and turn them into something you can hold."
      actions={
        <>
          <a className="anc-btn-primary anc-btn-shadow" href="/signup">
            Start For Free
            <span className="anc-arrow-tile" aria-hidden="true">
              →
            </span>
          </a>
          <a className="anc-btn-outline" href="/#how">
            See how it works
          </a>
        </>
      }
    >
      <PageSection
        id="why"
        eyebrow="Why we exist"
        title="Families remember together, until the details start to fade."
        className="static-section-tight"
      >
        <div className="static-split">
          <div className="static-split-copy">
            <p>
              Most of what makes a family a family lives in the small details: the way a grandfather laughed, the
              recipe nobody wrote down, who met whom and where. Today those details are scattered across camera
              rolls, group chats and boxes in the loft — and too often, they are never written down.
            </p>
            <p>
              <strong>StoryBook was built to change that.</strong> It gives every family one private place to
              collect those stories: 46 ready-made questions to get people talking, memories in their own words,
              photos, video and voice notes, time capsules that open on a date you choose, and loved ones pages
              that keep each person’s chapter together.
            </p>
            <p>
              And because some stories deserve more than a screen, we turn them into{' '}
              <strong>Memory Books, canvas prints and acrylic prints</strong> made to be held, given away and kept
              for the next generation.
            </p>
          </div>
          <aside className="static-panel" aria-label="What makes StoryBook different">
            <p className="static-panel-title">What makes us different</p>
            <ul className="static-panel-list">
              <li>Private by default — only the people you invite can see your family’s memories.</li>
              <li>Built for the whole family, not just the person who sets it up.</li>
              <li>Written in your own words, with writing help when you want it.</li>
              <li>Made to be held — printed books and prints, delivered to your door.</li>
            </ul>
          </aside>
        </div>
      </PageSection>

      <PageSection eyebrow="What we believe" title="Four ideas behind every page.">
        <div className="static-grid static-grid-4">
          {values.map((value) => (
            <article className="static-card" key={value.title} style={{ ['--tone' as string]: value.tone }}>
              <span className="static-card-dot" aria-hidden="true" />
              <h3 className="static-card-title">{value.title}</h3>
              <p className="static-card-text">{value.text}</p>
            </article>
          ))}
        </div>
      </PageSection>

      <PageSection eyebrow="How it works" title="Three simple steps to your family’s story.">
        <div className="static-grid static-grid-3">
          {steps.map((step) => (
            <article className="static-card" key={step.number}>
              <span className="static-card-step">{step.number}</span>
              <h3 className="static-card-title">{step.title}</h3>
              <p className="static-card-text">{step.text}</p>
            </article>
          ))}
        </div>
        <ul className="static-stats" aria-label="StoryBook in numbers">
          {stats.map((stat) => (
            <li className="static-stat" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </li>
          ))}
        </ul>
        <div className="static-hero-actions" style={{ justifyContent: 'flex-start', marginTop: 34 }}>
          <a className="anc-btn-outline" href="/pricing">
            See pricing
            <ArrowRight size={18} />
          </a>
          <a className="anc-btn-outline" href="/stories">
            Read Our Stories
            <ArrowRight size={18} />
          </a>
        </div>
      </PageSection>

      <FinalCTA />
    </StaticShell>
  );
}

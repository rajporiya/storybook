import { useEffect } from 'react';
import { NewNav } from './NewNav';
import { SiteFooter } from './SiteFooter';
import { CountUp, revealDelay, useScrollReveal } from './motion';
import { ArrowRight, BookIcon, Check, FamilyIcon, HeartIcon, LockIcon, PenIcon } from './icons';
import './public-site.css';

const values = [
  {
    icon: <LockIcon />,
    tone: 'indigo',
    title: 'Private by default',
    text: 'Your family’s memories belong to your family. Nothing goes public unless you choose to publish it on Our Stories, and we never sell your data or show you ads.',
  },
  {
    icon: <FamilyIcon />,
    tone: 'ink',
    title: 'Every voice matters',
    text: 'A grandparent, a teenager or a cousin on the other side of the world — everyone you invite can add memories, send questions and reply with a voice note.',
  },
  {
    icon: <PenIcon />,
    tone: 'sky',
    title: 'The words behind the picture',
    text: 'A photo is a start, not the story. StoryBook keeps the who, the when and the why right alongside the picture, in the person’s own words.',
  },
  {
    icon: <BookIcon />,
    tone: 'slate',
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

const stats: { label: string; display?: string; to?: number; suffix?: string }[] = [
  { to: 46, label: 'ready-made questions to get everyone talking' },
  { display: '∞', label: 'family members on every plan, free included' },
  { to: 1, suffix: '\u00a0GB', label: 'of shared family space, free to start' },
  { to: 20, label: 'countries we deliver Memory Books and prints to' },
];

const differences = [
  'Private by default — only the people you invite can see your family’s memories.',
  'Built for the whole family, not just the person who sets it up.',
  'Written in your own words, with writing help when you want it.',
  'Made to be held — printed books and prints, delivered to your door.',
];

export function PublicAboutPage() {
  useScrollReveal();

  useEffect(() => {
    const previous = document.title;
    document.title = 'About · StoryBook';
    window.scrollTo(0, 0);
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="ps-page ps-about">
      <NewNav />

      <main>
        {/* Hero */}
        <section className="ps-about-hero">
          <div className="ps-hero-orbs" aria-hidden="true">
            <span className="ps-orb ps-orb-a" />
            <span className="ps-orb ps-orb-b" />
          </div>
          <div className="ps-wrap ps-about-hero-grid">
            <div className="ps-about-hero-copy">
              <span className="ps-eyebrow" data-reveal>
                <span className="ps-eyebrow-dot" aria-hidden="true" />
                About StoryBook
              </span>
              <h1 className="ps-display" data-reveal style={revealDelay(80)}>
                A home for the stories <em>only your family tells.</em>
              </h1>
              <p className="ps-lead" data-reveal style={revealDelay(160)}>
                StoryBook is a private place for families to save memories in their own words and voices — and turn
                them into something you can hold.
              </p>
              <div className="ps-actions" data-reveal style={revealDelay(240)}>
                <a className="ps-btn ps-btn-primary" href="/home/signup">
                  Start for free
                  <span className="ps-btn-tile" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </a>
                <a className="ps-btn ps-btn-ghost" href="/home#how">
                  See how it works
                </a>
              </div>
            </div>

            <div className="ps-about-hero-media" data-reveal="scale" style={revealDelay(160)}>
              <div className="ps-about-hero-blob" aria-hidden="true" />
              <figure className="ps-about-photo">
                <img
                  src="/landing/hero-became-a-dad.jpg"
                  alt="A father holding his baby while an older relative shows a handmade bird toy"
                />
              </figure>
              <div className="ps-about-quote">
                <span className="ps-about-quote-icon" aria-hidden="true">
                  <HeartIcon size={20} />
                </span>
                <p>“Every family has a story worth sharing.”</p>
                <span>Our belief since day one</span>
              </div>
            </div>
          </div>
        </section>

        {/* Why we exist */}
        <section className="ps-section ps-section-tint" id="why">
          <div className="ps-wrap">
            <div className="ps-section-head ps-section-head-left" data-reveal>
              <span className="ps-kicker">Why we exist</span>
              <h2 className="ps-h2">Families remember together, until the details start to fade.</h2>
            </div>
            <div className="ps-about-split">
              <div className="ps-about-copy" data-reveal="left">
                <p>
                  Most of what makes a family a family lives in the small details: the way a grandfather laughed,
                  the recipe nobody wrote down, who met whom and where. Today those details are scattered across
                  camera rolls, group chats and boxes in the loft — and too often, they are never written down.
                </p>
                <p>
                  <strong>StoryBook was built to change that.</strong> It gives every family one private place to
                  collect those stories: 46 ready-made questions to get people talking, memories in their own
                  words, photos, video and voice notes, time capsules that open on a date you choose, and loved
                  ones pages that keep each person’s chapter together.
                </p>
                <p>
                  And because some stories deserve more than a screen, we turn them into{' '}
                  <strong>Memory Books, canvas prints and acrylic prints</strong> made to be held, given away and
                  kept for the next generation.
                </p>
              </div>
              <aside
                className="ps-about-panel"
                aria-label="What makes StoryBook different"
                data-reveal="right"
                style={revealDelay(120)}
              >
                <p className="ps-about-panel-title">What makes us different</p>
                <ul>
                  {differences.map((item) => (
                    <li key={item}>
                      <span className="ps-check-dot ps-check-dot-light" aria-hidden="true">
                        <Check size={13} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          </div>
        </section>

        {/* Values */}
        <section className="ps-section">
          <div className="ps-wrap">
            <div className="ps-section-head" data-reveal>
              <span className="ps-kicker">What we believe</span>
              <h2 className="ps-h2">Four ideas behind every page.</h2>
            </div>
            <div className="ps-feature-grid ps-feature-grid-4">
              {values.map((value, index) => (
                <article className="ps-feature-card" key={value.title} data-reveal style={revealDelay(index * 90)}>
                  <span className={`ps-feature-icon ps-tone-${value.tone}`} aria-hidden="true">
                    {value.icon}
                  </span>
                  <h3 className="ps-feature-title">{value.title}</h3>
                  <p className="ps-feature-text">{value.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Manifesto */}
        <section className="ps-manifesto" aria-label="Our belief">
          <div className="ps-wrap ps-manifesto-inner" data-reveal="scale">
            <span className="ps-manifesto-mark" aria-hidden="true">
              “
            </span>
            <p className="ps-manifesto-quote">
              Families don’t need more photos. They need a place to keep the <em>stories behind them.</em>
            </p>
            <div className="ps-manifesto-meta">
              <span className="ps-manifesto-line" aria-hidden="true" />
              <span>The StoryBook team</span>
            </div>
          </div>
        </section>

        {/* How it works + stats */}
        <section className="ps-section ps-section-tint">
          <div className="ps-wrap">
            <div className="ps-section-head" data-reveal>
              <span className="ps-kicker">How it works</span>
              <h2 className="ps-h2">Three simple steps to your family’s story.</h2>
            </div>
            <div className="ps-steps">
              {steps.map((step, index) => (
                <article className="ps-step" key={step.number} data-reveal style={revealDelay(index * 100)}>
                  <span className="ps-step-number">{step.number}</span>
                  <h3 className="ps-step-title">{step.title}</h3>
                  <p className="ps-step-text">{step.text}</p>
                </article>
              ))}
            </div>
            <ul className="ps-stats-grid ps-stats-inline" aria-label="StoryBook in numbers">
              {stats.map((stat, index) => (
                <li className="ps-stat" key={stat.label} data-reveal style={revealDelay(index * 80)}>
                  <strong>{stat.display ?? <CountUp to={stat.to ?? 0} suffix={stat.suffix} />}</strong>
                  <span>{stat.label}</span>
                </li>
              ))}
            </ul>
            <div className="ps-section-actions" data-reveal style={revealDelay(100)}>
              <a className="ps-btn ps-btn-ghost" href="/pricing">
                See pricing
                <ArrowRight size={16} />
              </a>
              <a className="ps-btn ps-btn-ghost" href="/stories">
                Read Our Stories
                <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="ps-section ps-cta-section">
          <div className="ps-wrap">
            <div className="ps-cta-panel" data-reveal="scale">
              <div className="ps-cta-glow" aria-hidden="true" />
              <div className="ps-cta-copy">
                <span className="ps-kicker ps-kicker-light">Join us</span>
                <h2>Start your family’s story today.</h2>
                <p>One private place for the memories, voices and people that matter most.</p>
              </div>
              <div className="ps-actions">
                <a className="ps-btn ps-btn-light" href="/home/signup">
                  Start for free
                  <span className="ps-btn-tile ps-btn-tile-indigo" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </a>
                <a className="ps-btn ps-btn-outline-light" href="/home">
                  Back to home
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { faqs } from '../landing/data';
import { NewNav } from './NewNav';
import { SiteFooter } from './SiteFooter';
import { CountUp, revealDelay, useScrollReveal } from './motion';
import {
  AlbumIcon,
  ArrowRight,
  BookIcon,
  Check,
  FamilyIcon,
  QuestionIcon,
  Sparkle,
  TimelineIcon,
  VoiceIcon,
} from './icons';
import './public-site.css';

const stats: { label: string; display?: string; to?: number; suffix?: string }[] = [
  { to: 46, label: 'ready-made questions to get everyone talking' },
  { display: '∞', label: 'family members on every plan, free included' },
  { to: 1, suffix: '\u00a0GB', label: 'of shared family space, free to start' },
  { to: 20, label: 'countries we deliver Memory Books and prints to' },
];

const features = [
  {
    icon: <FamilyIcon />,
    tone: 'indigo',
    title: 'My Family feed',
    text: 'A private space where everyone you invite shares memories, photos, videos and voice notes. Nobody outside your family can open it.',
  },
  {
    icon: <QuestionIcon />,
    tone: 'ink',
    title: 'Family questions',
    text: '46 ready-made questions to get everyone talking — from Sunday dinners to the songs that bring someone straight to mind.',
  },
  {
    icon: <AlbumIcon />,
    tone: 'sky',
    title: 'Albums & Library',
    text: 'Upload photos in one go, add the story under every picture, and tag the people in it so it lands on their page.',
  },
  {
    icon: <TimelineIcon />,
    tone: 'slate',
    title: 'Timelines & Loved Ones',
    text: 'A life in order, and a page for each person in it — with the moments, habits and phrases that made them feel like them.',
  },
  {
    icon: <VoiceIcon />,
    tone: 'ink',
    title: 'Voice notes & Capsules',
    text: 'Keep how they sounded, not just how they looked. Seal photos, letters and voices until the day you choose.',
  },
  {
    icon: <BookIcon />,
    tone: 'indigo',
    title: 'Memory Books & prints',
    text: 'Turn your family’s memories into a printed Memory Book, canvas or acrylic print — delivered to your door.',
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
    text: 'Write a memory, answer a ready-made question or record a voice note. Everyone you invite can add their side of the story.',
  },
  {
    number: '03',
    title: 'Keep it, or hold it',
    text: 'Read everything together in your family feed, then turn it into a printed Memory Book or a print to keep forever.',
  },
];

const reviews = [
  {
    name: 'Andrea',
    place: 'Dudley, UK',
    quote:
      'I recently lost my dad, so this book became incredibly special. It captured the essence of him and the life he lived. Our family will treasure it for years to come.',
    initials: 'A',
    tone: 'indigo',
  },
  {
    name: 'Alison',
    place: 'Nevada, US',
    quote:
      'I walked past my dad’s room and caught him looking through his memory book again. That’s the third time this week. StoryBook helped me turn years of photos into something he genuinely treasures.',
    initials: 'A',
    tone: 'ink',
  },
  {
    name: 'Nicole',
    place: 'Nampa, US',
    quote:
      'In my case, I have external hard drives full of photos I never get to see, but StoryBook finally gave those memories a place where they can be easily enjoyed and shared.',
    initials: 'N',
    tone: 'sky',
  },
];

const marqueePrompts = [
  'Sunday dinners',
  'Family recipes',
  'First jobs',
  'Childhood homes',
  'Love stories',
  'Songs that bring someone to mind',
  'Holidays & traditions',
  'Life lessons',
  'The stories we retell',
  'Adventures & travel',
];

export function HomePage() {
  const [openFaq, setOpenFaq] = useState(0);
  useScrollReveal();

  useEffect(() => {
    const previous = document.title;
    document.title = 'Home · StoryBook';
    window.scrollTo(0, 0);
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="ps-page ps-home">
      <NewNav />

      <main>
        {/* Hero */}
        <section className="ps-hero">
          <div className="ps-hero-orbs" aria-hidden="true">
            <span className="ps-orb ps-orb-a" />
            <span className="ps-orb ps-orb-b" />
            <span className="ps-orb ps-orb-c" />
          </div>
          <div className="ps-wrap ps-hero-grid">
            <div className="ps-hero-copy">
              <span className="ps-eyebrow" data-reveal>
                <span className="ps-eyebrow-dot" aria-hidden="true" />
                A private home for your family’s stories
              </span>
              <h1 className="ps-display" data-reveal style={revealDelay(80)}>
                Every family has a story <em>worth keeping.</em>
              </h1>
              <p className="ps-lead" data-reveal style={revealDelay(160)}>
                Photos sit on phones. Stories stay in heads. StoryBook gives your family one private place to save
                the memories that matter — in your own words and voices — and turn them into something you can hold.
              </p>
              <div className="ps-actions" data-reveal style={revealDelay(240)}>
                <a className="ps-btn ps-btn-primary" href="/home/signup">
                  Start your family story
                  <span className="ps-btn-tile" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </a>
                <a className="ps-btn ps-btn-ghost" href="/stories">
                  Explore Our Stories
                </a>
              </div>
              <ul className="ps-trust-row" data-reveal style={revealDelay(320)}>
                <li>
                  <Check size={15} /> Free to start
                </li>
                <li>
                  <Check size={15} /> No card needed
                </li>
                <li>
                  <Check size={15} /> Private by default
                </li>
              </ul>
            </div>

            <div className="ps-hero-visual" data-reveal="scale" style={revealDelay(160)}>
              <div className="ps-hero-blob" aria-hidden="true" />
              <figure className="ps-hero-photo ps-hero-photo-main">
                <img
                  src="/landing/hero-sunday-dinner.jpg"
                  alt="A family gathered around the table for Sunday dinner"
                />
                <figcaption>Sunday dinner, 1968</figcaption>
              </figure>
              <figure className="ps-hero-photo ps-hero-photo-small">
                <img src="/landing/hero-nan-twins.jpg" alt="A grandmother sitting with her grandchildren" />
              </figure>
              <div className="ps-float-card ps-float-card-top">
                <span className="ps-float-icon" aria-hidden="true">
                  <Sparkle size={19} />
                </span>
                <div>
                  <strong>46 questions</strong>
                  <span>to get everyone talking</span>
                </div>
              </div>
              <div className="ps-float-card ps-float-card-bottom">
                <span className="ps-float-stars" aria-hidden="true">
                  ★★★★★
                </span>
                <p>“It captured the essence of him and the life he lived.”</p>
                <span className="ps-float-by">Andrea · Dudley, UK</span>
              </div>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="ps-stats-band" aria-label="StoryBook in numbers">
          <div className="ps-wrap ps-stats-grid">
            {stats.map((stat, index) => (
              <div className="ps-stat" key={stat.label} data-reveal style={revealDelay(index * 80)}>
                <strong>
                  {stat.display ?? <CountUp to={stat.to ?? 0} suffix={stat.suffix} />}
                </strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Marquee */}
        <div className="ps-marquee" aria-hidden="true">
          <div className="ps-marquee-track">
            {[...marqueePrompts, ...marqueePrompts].map((prompt, index) => (
              <span className="ps-marquee-item" key={`${prompt}-${index}`}>
                <Sparkle size={14} />
                {prompt}
              </span>
            ))}
          </div>
        </div>

        {/* Features */}
        <section className="ps-section" id="features">
          <div className="ps-wrap">
            <div className="ps-section-head" data-reveal>
              <span className="ps-kicker">Everything in one place</span>
              <h2 className="ps-h2">Built for the whole family, not just the person who sets it up.</h2>
              <p className="ps-section-lead">
                A grandparent, a teenager or a cousin on the other side of the world — everyone you invite can add
                memories, send questions and reply with a voice note.
              </p>
            </div>
            <div className="ps-feature-grid">
              {features.map((feature, index) => (
                <article
                  className="ps-feature-card"
                  key={feature.title}
                  data-reveal
                  style={revealDelay((index % 3) * 90)}
                >
                  <span className={`ps-feature-icon ps-tone-${feature.tone}`} aria-hidden="true">
                    {feature.icon}
                  </span>
                  <h3 className="ps-feature-title">{feature.title}</h3>
                  <p className="ps-feature-text">{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="ps-section ps-section-tint" id="how">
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
            <div className="ps-section-actions" data-reveal style={revealDelay(120)}>
              <a className="ps-btn ps-btn-primary" href="/home/signup">
                Start for free
                <span className="ps-btn-tile" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              </a>
              <a className="ps-btn ps-btn-ghost" href="/pricing">
                See pricing
              </a>
            </div>
          </div>
        </section>

        {/* Made to be held */}
        <section className="ps-section">
          <div className="ps-wrap ps-hold-grid">
            <div className="ps-hold-media" data-reveal="left">
              <img
                src="/landing/hero-family-easter.jpg"
                alt="A black-and-white family portrait from an Easter gathering"
                loading="lazy"
              />
              <div className="ps-hold-badge">
                <strong>Memory Books</strong>
                <span>from ₹4,499</span>
              </div>
            </div>
            <div className="ps-hold-copy" data-reveal="right" style={revealDelay(120)}>
              <span className="ps-kicker">Made to be held</span>
              <h2 className="ps-h2">Some stories deserve more than a screen.</h2>
              <p className="ps-body">
                Turn the memories your family saves into a printed keepsake — a Memory Book designed from your
                photos and words, or a canvas or acrylic print ready to hang.
              </p>
              <ul className="ps-check-list">
                <li>
                  <span className="ps-check-dot" aria-hidden="true">
                    <Check size={13} />
                  </span>
                  A4 landscape hardcover Memory Books with your own words on the spine
                </li>
                <li>
                  <span className="ps-check-dot" aria-hidden="true">
                    <Check size={13} />
                  </span>
                  Canvas and acrylic prints, delivered to 20 countries
                </li>
                <li>
                  <span className="ps-check-dot" aria-hidden="true">
                    <Check size={13} />
                  </span>
                  Preview every spread and download a free PDF
                </li>
              </ul>
              <div className="ps-actions">
                <a className="ps-btn ps-btn-primary" href="/memory-books">
                  Explore Memory Books
                  <span className="ps-btn-tile" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Reviews */}
        <section className="ps-section ps-section-tint">
          <div className="ps-wrap">
            <div className="ps-section-head" data-reveal>
              <span className="ps-kicker">Loved by families</span>
              <h2 className="ps-h2">Stories that families come back to.</h2>
            </div>
            <div className="ps-review-grid">
              {reviews.map((review, index) => (
                <figure className="ps-review-card" key={review.name} data-reveal style={revealDelay(index * 90)}>
                  <span className="ps-review-stars" aria-hidden="true">
                    ★★★★★
                  </span>
                  <blockquote>{review.quote}</blockquote>
                  <figcaption>
                    <span className={`ps-avatar ps-tone-${review.tone}`} aria-hidden="true">
                      {review.initials}
                    </span>
                    <span>
                      <strong>{review.name}</strong>
                      <small>{review.place}</small>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="ps-section ps-faq-section" id="faq">
          <div className="ps-wrap ps-faq-layout">
            <div className="ps-faq-intro" data-reveal="left">
              <span className="ps-kicker">Good to know</span>
              <h2 className="ps-h2">Questions families ask before they start.</h2>
              <p className="ps-section-lead">
                Everything you need to know about privacy, plans and printing — and if something is still unclear,
                we’re only an email away.
              </p>
              <a className="ps-btn ps-btn-ghost" href="/contact">
                Contact us
                <ArrowRight size={16} />
              </a>
            </div>
            <div className="ps-faq-list">
              {faqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div
                    className={`ps-faq-item${isOpen ? ' is-open' : ''}`}
                    key={faq.q}
                    data-reveal
                    style={revealDelay(index * 70)}
                  >
                    <button
                      type="button"
                      className="ps-faq-q"
                      aria-expanded={isOpen}
                      aria-controls={`ps-faq-panel-${index}`}
                      onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    >
                      <span>{faq.q}</span>
                      <span className="ps-faq-icon" aria-hidden="true">
                        +
                      </span>
                    </button>
                    <div className="ps-faq-a" id={`ps-faq-panel-${index}`} role="region">
                      <div>
                        <p>{faq.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="ps-section ps-cta-section">
          <div className="ps-wrap">
            <div className="ps-cta-panel" data-reveal="scale">
              <div className="ps-cta-glow" aria-hidden="true" />
              <div className="ps-cta-copy">
                <span className="ps-kicker ps-kicker-light">Start today</span>
                <h2>Your family’s greatest stories are still being told.</h2>
                <p>Create your private family space in minutes. Free to start, no card needed.</p>
              </div>
              <div className="ps-actions">
                <a className="ps-btn ps-btn-light" href="/home/signup">
                  Start for free
                  <span className="ps-btn-tile ps-btn-tile-indigo" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </a>
                <a className="ps-btn ps-btn-outline-light" href="/about-us">
                  Our story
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

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  appBadges,
  albumFacts,
  chapters,
  faqs,
  featureTiles,
  heirloomFacts,
  heirloomProducts,
  lovedChapters,
  perspectiveCards,
  questionRowA,
  questionRowB,
  reviews,
  storiesLead,
  storiesSide,
  storyFacts,
  storyTopics,
  timelineFacts,
  timelineItems,
} from './data';
import { Badge, ChevronDown, Lock, ArrowRight } from './ui';

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */
function Section({
  id,
  className = '',
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`anc-section ${className}`}>
      <div className="anc-wrap">{children}</div>
    </section>
  );
}

function Fold({
  label,
  children,
  defaultOpen = true,
  className = '',
}: {
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (window.matchMedia('(max-width: 599px)').matches) setOpen(false);
  }, []);

  return (
    <details
      ref={ref}
      className={`anc-fold ${className}`}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="anc-fold-summary">
        <span>{label}</span>
        <ChevronDown className="anc-fold-chevron" />
      </summary>
      <div className="anc-fold-body">{children}</div>
    </details>
  );
}

function DotList({ items }: { items: { dot: string; strong: string; text: ReactNode }[] }) {
  return (
    <ul className="anc-facts">
      {items.map((item) => (
        <li key={item.strong} style={{ ['--dot' as string]: item.dot }}>
          <span>
            <strong>{item.strong}</strong>
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Trust                                                              */
/* ------------------------------------------------------------------ */
export function Trust() {
  return (
    <section className="anc-trust" aria-label="Why families choose StoryBook">
      <div className="anc-wrap">
        <ul className="anc-trust-facts">
          <li style={{ ['--dot' as string]: 'var(--c0)' }}>Free to start, no card needed</li>
          <li style={{ ['--dot' as string]: 'var(--c1)' }}>Private to the family you invite</li>
          <li style={{ ['--dot' as string]: 'var(--c3)' }}>On iPhone, Android and the web</li>
        </ul>
        <p className="anc-trust-press">
          <span className="anc-press-label">As featured in</span>
          <span className="anc-outlet">Family Tree Magazine</span>
          <span className="anc-outlet">The Family Histories Podcast</span>
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                       */
/* ------------------------------------------------------------------ */
export function HowItWorks() {
  return (
    <Section id="how">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c1)">How it works</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Everything you can keep, share and print.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            A private space for the people you invite, a public feed for the stories you choose to share, and
            prints made from your family’s photos. Pick one to see how it works.
          </span>
          <span className="anc-lead-short">Pick one to see how it works.</span>
        </p>
      </div>
      <ul className="anc-feature-grid">
        {featureTiles.map((tile) => (
          <li className="anc-feature-item" key={tile.title} style={{ ['--tile' as string]: tile.color, ['--tile-fg' as string]: tile.fg }}>
            <a className="anc-tile" href={tile.href}>
              <h3 className="anc-tile-title">{tile.title}</h3>
              <span className="anc-tile-line">{tile.line}</span>
              <span className="anc-tile-arrow" aria-hidden="true">
                <ArrowRight size={16} strokeWidth={2.6} />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* My Family                                                          */
/* ------------------------------------------------------------------ */
export function MyFamily() {
  return (
    <Section id="my-family">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c0)">My Family&nbsp;· Private</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Share it with the people who were there.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            My Family is your family’s private space. Everyone you invite can share memories, photos and voice
            notes, and nobody else can get in. The private feed is on the website and in the iPhone and Android
            app.
          </span>
          <span className="anc-lead-short">A private space for the people you invite. Nobody else can get in.</span>
        </p>
      </div>

      <div className="anc-mf-feature">
        <figure className="anc-mf-figure">
          <div className="anc-frame" style={{ ['--frame' as string]: 'var(--c1)' }}>
            <div className="anc-photo">
              <img
                className="anc-cover"
                src="https://www.ancestorii.com/_next/image?url=%2Fsnow.jpg&w=640&q=75"
                alt="Dante as a boy in the snow with his little sister, a snowball in his hand"
                style={{ objectPosition: '35% 50%' }}
                loading="lazy"
              />
            </div>
            <span className="anc-story-chip">
              <span className="anc-story-chip-dot" />
              Dante’s family
            </span>
          </div>
          <figcaption className="anc-mf-caption">
            <span className="anc-mf-caption-quote">She still says she won the snowball fight.</span>
            <span className="anc-mf-caption-by">Dante, who built StoryBook, with his sister&nbsp;· March&nbsp;2010</span>
          </figcaption>
        </figure>

        <div className="anc-mf-text">
          <span className="anc-kicker">Multiple perspectives</span>
          <h3 className="anc-mf-title">Remember it differently? Keep both.</h3>
          <p className="anc-mf-body">
            Anyone in the family can add their own version of a memory, in their own words and with up to 10
            photos of their own, and each version sits on the same page as its own tab.
          </p>
        </div>
      </div>

      <Fold label="What you can do">
        <ul className="anc-mf-cards">
          {perspectiveCards.map((card) => (
            <li className="anc-mf-card" key={card.title} style={{ ['--dot' as string]: card.dot }}>
              <span className="anc-mf-card-dot" aria-hidden="true" />
              <div>
                <h3 className="anc-mf-card-title">{card.title}</h3>
                <p className="anc-mf-card-text">{card.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Fold>

      <p className="anc-privacy">
        <span className="anc-lock" aria-hidden="true">
          <Lock size={20} />
        </span>
        <span>
          <strong>Private to your family.</strong> Only the people you invite can open what is inside. Nothing
          goes public unless you choose to publish it on Our Stories, only the person who added something can
          delete it, and there are no ads.
        </span>
      </p>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Reviews                                                            */
/* ------------------------------------------------------------------ */
export function Reviews() {
  return (
    <Section id="reviews">
      <div className="anc-head">
        <h2 className="anc-h2">In their own words.</h2>
        <p className="anc-head-lead">Real families on what it meant to finally give their memories a home.</p>
      </div>
      <div className="anc-reviews">
        {reviews.map((review) => (
          <figure
            className="anc-review"
            key={review.name}
            style={{ ['--frame' as string]: review.dot, ['--pos' as string]: review.pos }}
          >
            <div className="anc-review-frame">
              <div className="anc-review-photo">
                <img className="anc-cover" src={review.src} alt={review.alt} loading="lazy" />
              </div>
              <span className="anc-story-chip" aria-hidden="true">
                <span className="anc-story-chip-dot" />
                {review.name}&nbsp;· {review.place}
              </span>
            </div>
            <blockquote className="anc-review-quote">{review.quote}</blockquote>
            <figcaption className="anc-review-by">
              <strong>{review.name}</strong>
              <span className="anc-review-place">{review.city}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Questions                                                          */
/* ------------------------------------------------------------------ */
function MarqueeRow({ row, reverse }: { row: typeof questionRowA; reverse?: boolean }) {
  const items = [...row, ...row];
  return (
    <div className="anc-marquee-row">
      <div className={`anc-marquee-track ${reverse ? 'anc-marquee-track-rev' : ''}`}>
        {items.map((question, index) => (
          <span
            className="anc-question"
            key={`${question.text}-${index}`}
            style={{ ['--card' as string]: question.color, ['--fg' as string]: question.fg }}
            aria-hidden={index >= row.length ? 'true' : undefined}
          >
            {question.text}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Questions() {
  return (
    <Section id="questions">
      <div className="anc-tags">
        <Badge dot="var(--c1)">Questions</Badge>
      </div>
      <h2 className="anc-h2 anc-questions-title">
        Not sure where to start? <span className="anc-questions-accent">Send them a question.</span>
      </h2>
      <p className="anc-questions-lead">
        <span className="anc-lead-full">
          Pick one of 46 ready-made questions, on the website or in the StoryBook app, and send it to Mum,
          Grandad or anyone in the family. They answer in their own words, and it lands in My Family. You get an
          email when they do.
        </span>
        <span className="anc-lead-short">
          Send one of 46 questions to Mum, Grandad or anyone. They answer on their phone, and it lands in My
          Family.
        </span>
      </p>

      <div className="anc-marquee">
        <MarqueeRow row={questionRowA} />
        <MarqueeRow row={questionRowB} reverse />
      </div>

      <div className="anc-questions-after">
        <Fold label="The 10 chapters and how it works">
          <p className="anc-chapters-label">The 10 chapters</p>
          <ul className="anc-chapter-tags">
            {chapters.map((chapter) => (
              <li key={chapter}>{chapter}</li>
            ))}
          </ul>
          <div className="anc-notes">
            <p className="anc-note" style={{ ['--dot' as string]: 'var(--c0)' }}>
              <span>
                <strong>No answer after a day?</strong> Family members already on StoryBook get one gentle
                reminder, and sending a question by link can invite someone new into the family.
              </span>
            </p>
            <p className="anc-note" style={{ ['--dot' as string]: 'var(--c3)' }}>
              <span>
                <strong>Stuck for words yourself?</strong> Story Assistance on the website asks questions and
                suggests a first line or a caption. You choose what to keep, and you can switch it off.
              </span>
            </p>
          </div>
        </Fold>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Albums                                                             */
/* ------------------------------------------------------------------ */
const libraryFacts = [
  'Every photo and video you add to it, sorted into folders like ‘Holiday 2026’',
  'Photos you add while designing a book or print wait in ‘Uncategorised’',
  'Pick from it for any album, timeline moment, capsule or print',
];

export function Albums() {
  return (
    <Section id="albums">
      <div className="anc-albums-layout">
        <div className="anc-head anc-albums-head">
          <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
            <Badge dot="var(--c2)">Albums and Library</Badge>
          </div>
          <h2 className="anc-h2 anc-albums-title" style={{ marginTop: 22 }}>
            Photos with the story still attached.
          </h2>
          <p className="anc-head-lead">
            <span className="anc-lead-full">
              Gather the photos from one chapter of life into an album, then let the family add what a picture
              can’t say. Albums are unlimited on every plan.
            </span>
            <span className="anc-lead-short">One chapter of life in an album, with the story under every photo.</span>
          </p>
        </div>

        <figure className="anc-albums-figure">
          <div className="anc-albums-frame" style={{ ['--frame' as string]: 'var(--c2)' }}>
            <div className="anc-albums-photo">
              <img
                className="anc-cover"
                src="https://www.ancestorii.com/_next/image?url=%2Fgarden.jpg&w=640&q=75"
                alt="Dante’s little sister on a red toy tractor in the garden, with Dante playing behind her"
                loading="lazy"
              />
            </div>
            <span className="anc-story-chip anc-albums-chip">
              <span className="anc-story-chip-dot" />
              Dante’s family
            </span>
          </div>
          <dl className="anc-albums-label">
            <div className="anc-albums-row">
              <dt className="anc-albums-term">Title</dt>
              <dd className="anc-albums-value">Me and my sister in the garden</dd>
            </div>
            <div className="anc-albums-row">
              <dt className="anc-albums-term">When was this?</dt>
              <dd className="anc-albums-value">May 2013</dd>
            </div>
            <div className="anc-albums-row">
              <dt className="anc-albums-term">The Story</dt>
              <dd className="anc-albums-value">Mum’s favourite photo of us.</dd>
            </div>
          </dl>
          <figcaption className="anc-albums-credit">
            Dante’s photo and his own caption, set out the way an album photo holds them.
          </figcaption>
        </figure>

        <Fold label="What albums do" className="anc-albums-facts-fold">
          <ul className="anc-facts">
            {albumFacts.map((fact) => (
              <li key={fact.strong} style={{ ['--dot' as string]: fact.dot }}>
                <span>
                  <strong>{fact.strong}</strong> {fact.text}
                </span>
              </li>
            ))}
          </ul>
        </Fold>

        <div className="anc-library">
          <h3 className="anc-library-title">One Library for the whole family.</h3>
          <Fold label="What goes in it" className="anc-library-fold">
            <ul className="anc-library-facts">
              {libraryFacts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </Fold>
          <p className="anc-library-fine">
            Everyone you invite shares it, with 1GB of storage on the free plan and 100GB on Premium.
          </p>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Timelines and Loved Ones                                           */
/* ------------------------------------------------------------------ */
export function Timelines() {
  return (
    <Section id="timelines">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c3)">Timelines and Loved Ones</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Put a life in order.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            Give each moment a date and see a life laid out from start to finish. Then give everyone who shaped
            your family a page of their own.
          </span>
          <span className="anc-lead-short">
            A life in date order, and a page for everyone who shaped your family.
          </span>
        </p>
      </div>

      <figure className="anc-timeline-figure">
        <ul className="anc-timeline">
          {timelineItems.map((item) => (
            <li className="anc-node" key={item.date} style={{ ['--tone' as string]: item.color }}>
              <span className="anc-node-dot" aria-hidden="true" />
              <span className="anc-node-date">{item.date}</span>
              <span className="anc-node-thumb-frame">
                <span className="anc-node-thumb">
                  <img className="anc-cover" src={item.src} alt={item.alt} loading="lazy" />
                </span>
              </span>
              <span className="anc-node-caption">{item.caption}</span>
            </li>
          ))}
        </ul>
        <figcaption className="anc-credit">Dante’s family photos, now in date order.</figcaption>
      </figure>

      <div className="anc-split">
        <DotList
          items={timelineFacts.map((fact) => ({
            dot: fact.dot,
            strong: fact.strong,
            text: ` ${fact.text}`,
          }))}
        />
        <div className="anc-people">
          <h3 className="anc-people-title">A page for everyone who shaped you.</h3>
          <p className="anc-people-text">
            Add their photo, how they’re related and their dates, then tell their life story in four chapters,
            each with a photo and gentle questions to start you off. Every album, timeline and capsule they’re
            tagged in gathers on their page.
          </p>
          <ul className="anc-people-chapters">
            {lovedChapters.map((chapter) => (
              <li key={chapter.name} style={{ ['--dot' as string]: chapter.dot }}>
                <span className="anc-chapter-name">{chapter.name}</span>
                <span className="anc-chapter-prompt">{chapter.prompt}</span>
              </li>
            ))}
          </ul>
          <p className="anc-fine">
            Story Assistance can suggest questions for each chapter, and every family can add as many loved ones
            as it likes, on Free or Premium.
          </p>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Voices and Capsules                                                */
/* ------------------------------------------------------------------ */
export function Voices() {
  return (
    <Section id="voices">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c1)">Voice notes and Capsules</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Keep what a photo can’t.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            A photo shows you what someone looked like. A voice note keeps how they sounded, and a capsule keeps
            what you want to say to each other years from now.
          </span>
          <span className="anc-lead-short">
            A voice note keeps how they sounded. A capsule keeps what you want to say years from now.
          </span>
        </p>
      </div>

      <div className="anc-voices-pair">
        <div className="anc-voices">
          <figure className="anc-mf-figure">
            <div className="anc-voices-frame" style={{ ['--frame' as string]: 'var(--c2)' }}>
              <div className="anc-voices-photo">
                <img
                  className="anc-cover"
                  src="https://www.ancestorii.com/_next/image?url=%2Ffamily.jpg&w=640&q=75"
                  alt="Dante as a boy, sitting on the living room floor with his mum"
                  loading="lazy"
                />
              </div>
              <span className="anc-story-chip">
                <span className="anc-story-chip-dot" />
                Me and my mum&nbsp;· May 2011
              </span>
            </div>
          </figure>

          <div className="anc-block">
            <h3 className="anc-block-title">Voice notes</h3>
            <p className="anc-block-text">
              Record or upload a voice note on album photos, timeline moments, capsules, family memories and Our
              Stories posts, or reply to a comment out loud. Every recording is converted so it plays on any
              phone.
            </p>
          </div>

          <blockquote className="anc-voices-quote">
            <span className="anc-voices-mark" aria-hidden="true">
              “
            </span>
            <p>
              The way my grandmother used to hum when she was cooking. … The sound of my mum laughing at her own
              jokes before she even gets to the punchline.
            </p>
          </blockquote>
          <p className="anc-voices-quote-by">Dante Leon, who built StoryBook</p>
        </div>

        <div className="anc-capsules" id="capsules">
          <div className="anc-capsule">
            <p className="anc-capsule-label">Inside a capsule</p>
            <p className="anc-capsule-line">Dear future me…</p>
            <ul className="anc-capsule-chips">
              <li>Photos</li>
              <li>Videos</li>
              <li>A letter</li>
              <li>Voice notes</li>
              <li>Loved ones</li>
            </ul>
            <p className="anc-capsule-foot">Sealed until the date you choose</p>
          </div>
          <div className="anc-block">
            <h3 className="anc-block-title">Capsules</h3>
            <p className="anc-block-text">
              Fill a capsule with photos, videos, a letter and voice notes, tag the loved ones it’s for and pick
              the day it opens. Once it’s sealed, it stays shut until then. Unlimited on every plan.
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Our Stories                                                        */
/* ------------------------------------------------------------------ */
export function Stories() {
  return (
    <Section id="stories">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c3)">Our Stories&nbsp;· Public</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Real stories from real families.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            Our Stories is the public side of StoryBook. Anyone can read it free, without an account, and you
            choose which of your stories go on it.
          </span>
          <span className="anc-lead-short">
            The public side of StoryBook. Free to read, and you choose what goes on it.
          </span>
        </p>
      </div>

      <div className="anc-story-grid">
        <a className="anc-story-lead" href="/stories" style={{ ['--frame' as string]: 'var(--c0)' }}>
          <div className="anc-story-frame anc-story-frame-lead">
            <div className="anc-story-photo">
              <img className="anc-cover" src={storiesLead.src} alt="" loading="lazy" />
            </div>
            <span className="anc-story-chip">
              <span className="anc-story-chip-dot" />
              {storiesLead.chip}
            </span>
          </div>
          <h3 className="anc-story-lead-title">{storiesLead.title}</h3>
          <p className="anc-story-lead-excerpt">{storiesLead.excerpt}</p>
          <p className="anc-story-lead-meta">
            <span>{storiesLead.by}</span>
            <span className="anc-story-read">
              Read story <ArrowRight size={16} />
            </span>
          </p>
        </a>

        <div className="anc-story-list">
          {storiesSide.map((story) => (
            <a className="anc-story-item" href="/stories" key={story.title} style={{ ['--frame' as string]: story.dot }}>
              <div className="anc-story-frame">
                <div className="anc-story-photo">
                  <img className="anc-cover" src={story.src} alt="" loading="lazy" />
                </div>
                <span className="anc-story-chip">
                  <span className="anc-story-chip-dot" />
                  {story.chip}
                </span>
              </div>
              <div className="anc-story-item-body">
                <h3 className="anc-story-item-title">{story.title}</h3>
                <p className="anc-story-item-by">{story.by}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      <ul className="anc-story-facts">
        {storyFacts.map((fact) => (
          <li key={fact.text} style={{ ['--dot' as string]: fact.dot }}>
            {fact.text}
          </li>
        ))}
      </ul>

      <div className="anc-story-foot">
        <div className="anc-story-topics">
          <span className="anc-story-topics-label">Browse by topic</span>
          {storyTopics.map((topic, index) => (
            <a
              className="anc-story-topic"
              href="#stories"
              key={topic}
              style={{ ['--tone' as string]: `var(--c${index % 4})` }}
            >
              {topic}
            </a>
          ))}
        </div>
        <div className="anc-hero-ctas" style={{ marginTop: 0 }}>
          <a className="anc-btn-primary" href="/signup">
            Share Your Story
            <span className="anc-arrow-tile" aria-hidden="true">
              →
            </span>
          </a>
          <a className="anc-btn-outline" href="/stories">
            Read Our Stories
          </a>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Heirlooms                                                          */
/* ------------------------------------------------------------------ */
const spines = [24, 36, 48];
const canvasShapes = [
  { w: 36, h: 16 },
  { w: 32, h: 20 },
  { w: 72, h: 24 },
];
const acrylicShapes = [
  { w: 16, h: 24 },
  { w: 24, h: 24 },
  { w: 24, h: 36 },
];

export function Heirlooms() {
  return (
    <Section id="heirlooms">
      <div className="anc-head">
        <div className="anc-tags" style={{ justifyContent: 'flex-start', marginBottom: 0 }}>
          <Badge dot="var(--c2)">Heirlooms&nbsp;· Print</Badge>
        </div>
        <h2 className="anc-h2" style={{ marginTop: 22 }}>
          Turn the stories into something you can hold.
        </h2>
        <p className="anc-head-lead">
          <span className="anc-lead-full">
            Design a Memory Book, a canvas or an acrylic print from the photos in your Library, on a laptop or
            desktop, and it’s printed and posted to your door.
          </span>
          <span className="anc-lead-short">
            A Memory Book, a canvas or an acrylic print from your photos, posted to your door.
          </span>
        </p>
      </div>

      <ul className="anc-heirloom-products">
        {heirloomProducts.map((product) => {
          const isBooks = product.kind === 'books';
          const shapes = product.kind === 'canvas' ? canvasShapes : acrylicShapes;
          return (
            <li
              className="anc-heirloom"
              key={product.title}
              style={{ ['--panel' as string]: product.panel, ['--panel-fg' as string]: product.panelFg }}
            >
              <div className="anc-heirloom-panel">
                {isBooks ? (
                  <div className="anc-spines">
                    {spines.map((p) => (
                      <span className="anc-spine" key={p} style={{ ['--p' as string]: p }} />
                    ))}
                  </div>
                ) : (
                  <div className="anc-shapes">
                    {shapes.map((shape) => (
                      <span
                        className="anc-shape"
                        key={`${shape.w}-${shape.h}`}
                        style={{ ['--w' as string]: shape.w, ['--h' as string]: shape.h }}
                      />
                    ))}
                  </div>
                )}
                <p className="anc-sizes">{product.sizes}</p>
              </div>
              <div className="anc-heirloom-body">
                <h3 className="anc-heirloom-title">{product.title}</h3>
                <p className="anc-heirloom-text">{product.text}</p>
                <Fold label="Sizes and details">
                  {product.tiers.length > 0 && (
                    <ul className="anc-heirloom-tiers">
                      {product.tiers.map((tier) => (
                        <li key={tier.name}>
                          <span>
                            <strong>{tier.name}</strong> {tier.pages}
                          </span>
                          <strong>{tier.price}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul className="anc-heirloom-points">
                    {product.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </Fold>
                <p className="anc-heirloom-price">
                  From {product.price} <span>plus delivery</span>
                </p>
                <a className="anc-heirloom-more" href={isBooks ? '/memory-books' : '#heirlooms'}>
                  {product.cta} <ArrowRight size={15} />
                </a>
              </div>
            </li>
          );
        })}
      </ul>

      <ul className="anc-facts anc-heirloom-after">
        {heirloomFacts.map((fact) => (
          <li key={fact.strong} style={{ ['--dot' as string]: fact.dot }}>
            <span>
              <strong>{fact.strong}</strong>
              {fact.text}
            </span>
          </li>
        ))}
      </ul>
      <p className="anc-heirloom-fine">
        Reward codes are single-use, last 7 days and are used at checkout on the website. They replace the
        Premium discount rather than adding to it. Delivery still applies.
      </p>
      <div className="anc-heirloom-cta">
        <a className="anc-btn-outline" href="/memory-books">
          Explore Memory Books
          <ArrowRight size={18} />
        </a>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                */
/* ------------------------------------------------------------------ */
export function FAQ() {
  return (
    <section id="faq" className="anc-section" aria-labelledby="faq-title">
      <div className="anc-wrap anc-faq-layout">
        <div className="anc-head">
          <h2 id="faq-title" className="anc-h2">
            Before you start.
          </h2>
          <p className="anc-head-lead">Straight answers on privacy, cost, the app and your photos.</p>
        </div>
        <div className="anc-faq-list">
          {faqs.map((faq) => (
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

/* ------------------------------------------------------------------ */
/* Final CTA                                                          */
/* ------------------------------------------------------------------ */
export function FinalCTA() {
  return (
    <section id="get-started" className="anc-cta-section">
      <div className="anc-wrap anc-cta-slab">
        <div className="anc-cta-pink" aria-hidden="true" />
        <div className="anc-cta-blue" aria-hidden="true" />
        <div className="anc-cta-copy">
          <h2 className="anc-cta-title">Share a memory that lives on.</h2>
          <p className="anc-cta-lead">
            Free to start, no card needed, with unlimited albums, timelines, capsules and loved ones. Premium is
            £3.99 a month for the whole family, not per person: 100GB of shared space, videos up to 15 minutes,
            files up to 500MB each and 10% off Memory Books, canvases and acrylic prints.
          </p>
          <div className="anc-cta-buttons">
            <a className="anc-btn-primary anc-btn-light" href="/signup">
              Start For Free
              <span className="anc-arrow-tile" aria-hidden="true">
                →
              </span>
            </a>
            <a className="anc-btn-outline anc-btn-outline-dark" href="#get-started">
              See pricing
            </a>
          </div>
          <div className="anc-cta-badges">
            <div className="anc-badges">
              <a href="https://apps.apple.com/app/id6784750387" target="_blank" rel="noopener noreferrer">
                <img src={appBadges.white} alt="Download StoryBook on the App Store" width={132} height={44} loading="lazy" />
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.ancestorii.app" target="_blank" rel="noopener noreferrer">
                <img src={appBadges.google} alt="Get StoryBook on Google Play" width={148} height={44} loading="lazy" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

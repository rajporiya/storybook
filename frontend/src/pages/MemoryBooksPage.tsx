import { useState, type CSSProperties } from 'react';
import { Footer, Header } from '../landing/Chrome';
import './memory-books.css';
import '../landing/landing.css';

const coverStyles = [
  { label: 'Garden', title: 'A year of Sundays', note: 'THE PATEL FAMILY · 2025', tone: '#2e7d5b', accent: '#f2d7a4' },
  { label: 'Keepsake', title: 'All the little things', note: 'OUR FAMILY · EST. 1987', tone: '#a66b2e', accent: '#fff5e1' },
  { label: 'Bright', title: 'Growing up together', note: 'THE MARTIN FAMILY · VOL. 1', tone: '#1746a2', accent: '#d1a450' },
];

const steps = [
  { number: '01', title: 'Choose your photos', text: 'Start with a family album, a favourite year or a handful of moments you want to keep close.' },
  { number: '02', title: 'Make each page yours', text: 'Arrange your pictures, add captions and choose a layout that gives every memory room.' },
  { number: '03', title: 'Preview, then print', text: 'Turn through the finished pages on screen, download a PDF, and order your hardcover.' },
];

const details = [
  { question: 'What page counts can I choose?', answer: 'Choose a 24-page, 36-page or 48-page A4 landscape hardcover. Page counts include both covers.' },
  { question: 'Can I add captions and family notes?', answer: 'Yes. Add your own words alongside photos as you design the pages, so the book keeps the stories behind the pictures too.' },
  { question: 'Can I preview the finished book?', answer: 'You can review the book spread by spread before ordering and download a PDF preview to keep.' },
  { question: 'How much does a Memory Book cost?', answer: 'Current options start at £44.99 for 24 pages, £54.99 for 36 pages and £64.99 for 48 pages, plus delivery.' },
  { question: 'Where do you deliver?', answer: 'Delivery is available to 20 countries. Standard delivery takes around 10 to 14 working days.' },
];

export function MemoryBooksPage() {
  const [selectedCover, setSelectedCover] = useState(0);
  const cover = coverStyles[selectedCover];

  return (
    <div className="anc-page memory-books-page" id="top">
      <div className="anc-glows" aria-hidden="true">
        <div className="anc-glow-top" />
        <div className="anc-glow-bottom" />
      </div>
      <Header />
      <main className="memory-main">
        <section className="memory-hero">
          <div className="memory-hero-copy">
            <span className="memory-eyebrow"><span /> Made from your family’s moments</span>
            <h1>Give your favourite photos a life beyond the screen.</h1>
            <p>Bring pictures and the stories behind them together in a hardcover Memory Book, made page by page by you.</p>
            <div className="memory-hero-actions">
              <a className="memory-primary-button" href="/signup">Start designing <span aria-hidden="true">↗</span></a>
              <a className="memory-secondary-button" href="#how-it-works">How it works</a>
            </div>
            <div className="memory-hero-note"><span>✓</span> Preview every spread before you order</div>
          </div>

          <div className="memory-showcase" aria-label="Sample StoryBook hardcover">
            <div className="memory-showcase-halo" />
            <div className="memory-book" style={{ '--book-tone': cover.tone, '--book-accent': cover.accent } as CSSProperties}>
              <div className="memory-book-spine" />
              <div className="memory-book-cover">
                <span className="memory-book-overline">STORYBOOK · FAMILY EDITION</span>
                <span className="memory-book-art"><i /><i /><i /></span>
                <span className="memory-book-title">{cover.title}</span>
                <span className="memory-book-note">{cover.note}</span>
              </div>
              <div className="memory-book-pages" />
            </div>
            <div className="memory-book-caption">
              <span className="memory-caption-dot" />
              A sample cover, designed by a family
            </div>
          </div>
        </section>

        <section className="memory-intro">
          <span className="memory-section-label">A book with more than pictures</span>
          <h2>Keep the little details<br /><span>that make it yours.</span></h2>
          <p>Who was behind the camera? What happened just before the photo? Add the names, notes and stories your family will want to read again.</p>
        </section>

        <section className="memory-steps-section" id="how-it-works">
          <div className="memory-section-heading">
            <span className="memory-section-label">From camera roll to coffee table</span>
            <h2>Three simple steps.<br /><span>One book to keep.</span></h2>
          </div>
          <div className="memory-steps">
            {steps.map((step, index) => (
              <article className={`memory-step memory-step-${index + 1}`} key={step.number}>
                <div className="memory-step-art" aria-hidden="true">
                  <span>{step.number}</span>
                  {index === 0 ? <i className="memory-art-photos"><b /><b /><b /></i> : null}
                  {index === 1 ? <i className="memory-art-layout"><b /><b /><b /><b /></i> : null}
                  {index === 2 ? <i className="memory-art-book"><b /></i> : null}
                </div>
                <div className="memory-step-copy">
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="memory-share-note">
            <span aria-hidden="true">✦</span>
            <p>Make one for yourself, or order extra copies for the people who share the memories.</p>
          </div>
        </section>

        <section className="memory-cover-section">
          <div className="memory-cover-copy">
            <span className="memory-section-label">A cover that feels like yours</span>
            <h2>Choose a look.<br /><span>Make it personal.</span></h2>
            <p>Try a few cover moods and imagine the stories, names and dates you would put on the spine.</p>
            <div className="memory-cover-options" role="group" aria-label="Choose a sample book cover">
              {coverStyles.map((style, index) => (
                <button
                  type="button"
                  key={style.label}
                  className={`memory-cover-option${selectedCover === index ? ' is-selected' : ''}`}
                  aria-pressed={selectedCover === index}
                  onClick={() => setSelectedCover(index)}
                >
                  <span style={{ backgroundColor: style.tone }} />
                  {style.label}
                </button>
              ))}
            </div>
          </div>
          <div className="memory-cover-preview" aria-live="polite">
            <div className="memory-preview-book" style={{ '--book-tone': cover.tone, '--book-accent': cover.accent } as CSSProperties}>
              <span className="memory-preview-art"><i /><i /></span>
              <span className="memory-preview-title">{cover.title}</span>
              <span className="memory-preview-note">{cover.note}</span>
            </div>
            <span className="memory-preview-shadow" />
          </div>
        </section>

        <section className="memory-formats">
          <div className="memory-section-heading">
            <span className="memory-section-label">Pick the size of your story</span>
            <h2>Room for a chapter,<br /><span>or a whole lifetime.</span></h2>
          </div>
          <div className="memory-format-grid">
            <article className="memory-format-card">
              <span className="memory-format-pages">24 PAGES</span>
              <h3>A Chapter</h3>
              <p>A focused collection for one person, place or special season.</p>
              <strong>£44.99</strong><small>plus delivery</small>
            </article>
            <article className="memory-format-card memory-format-card-featured">
              <span className="memory-format-pages">36 PAGES · POPULAR</span>
              <h3>A Story</h3>
              <p>More space for the photos, captions and moments that belong together.</p>
              <strong>£54.99</strong><small>plus delivery</small>
            </article>
            <article className="memory-format-card">
              <span className="memory-format-pages">48 PAGES</span>
              <h3>A Legacy</h3>
              <p>A generous keepsake for a family history that spans the years.</p>
              <strong>£64.99</strong><small>plus delivery</small>
            </article>
          </div>
          <p className="memory-format-footnote">A4 landscape hardcover · Page counts include both covers</p>
        </section>

        <section className="memory-questions">
          <div className="memory-questions-intro">
            <span className="memory-section-label">Good to know</span>
            <h2>Questions before<br /><span>you begin?</span></h2>
            <p>Here are a few details to help you plan your family’s book.</p>
          </div>
          <div className="memory-faq">
            {details.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="memory-final-cta">
          <span className="memory-section-label">Start with the photos you already have</span>
          <h2>Make something your family can hold onto.</h2>
          <p>Gather a few favourite pictures. The stories can come as you build.</p>
          <a className="memory-primary-button memory-primary-button-light" href="/signup">Create your Memory Book <span aria-hidden="true">↗</span></a>
        </section>
      </main>
      <Footer />
    </div>
  );
}

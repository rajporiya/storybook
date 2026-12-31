import { useEffect, useState } from 'react';
import { useParams } from '@tanstack/react-router';
import type { PublicMemoryBook } from '../dashboard/api';
import { DownloadIcon } from '../dashboard/icons';
import './memory-book.css';

function dateLabel(value: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function PublicBookPage() {
  const params = useParams({ strict: false }) as unknown as { token?: string };
  const token = params.token ?? '';
  const [book, setBook] = useState<PublicMemoryBook | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('That share link is incomplete.');
      setLoading(false);
      return;
    }

    let active = true;
    fetch(`/api/public/books/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as
          | { book?: PublicMemoryBook; error?: string }
          | null;
        if (!response.ok || !payload?.book) {
          throw new Error(payload?.error ?? 'That shared book could not be opened.');
        }
        return payload.book;
      })
      .then((next) => {
        if (active) {
          setBook(next);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'That shared book could not be opened.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    document.title = book ? `${book.title} | StoryBook` : 'A StoryBook memory book';
  }, [book]);

  // A link can be shared while the book is still being written; keep checking
  // so the reader does not have to reload by hand.
  useEffect(() => {
    if (!token || book?.status !== 'compiling') return;
    const timer = window.setInterval(() => {
      fetch(`/api/public/books/${encodeURIComponent(token)}`)
        .then(async (response) => {
          if (!response.ok) return null;
          const payload = (await response.json().catch(() => null)) as { book?: PublicMemoryBook } | null;
          return payload?.book ?? null;
        })
        .then((next) => {
          if (next) setBook(next);
        })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [token, book?.status]);

  const sections = book?.sections ?? null;
  const ready = book?.status === 'ready' && Boolean(sections);

  return (
    <div className="pbook">
      <header className="pbook-top">
        <a className="pbook-brand" href="/" aria-label="StoryBook home">
          <span className="pbook-mark" aria-hidden="true">S</span>
          StoryBook
        </a>
        <div className="pbook-top-actions">
          {book ? <span className="pbook-top-note">A family memory book</span> : null}
          {ready ? (
            <a
              className="pbook-download"
              href={`/api/public/books/${encodeURIComponent(token)}/pdf`}
              target="_blank"
              rel="noreferrer"
            >
              <DownloadIcon size={16} />
              Download PDF
            </a>
          ) : null}
        </div>
      </header>

      <main className="pbook-main">
        {loading ? (
          <div className="pbook-state">
            <span className="pbook-spinner" aria-hidden="true" />
            <h1>Opening the book…</h1>
          </div>
        ) : error ? (
          <div className="pbook-state">
            <span className="pbook-label">Nothing here</span>
            <h1>This book is not available.</h1>
            <p>{error}</p>
            <a className="pbook-home-link" href="/">Go to StoryBook</a>
          </div>
        ) : book?.status === 'compiling' ? (
          <div className="pbook-state">
            <span className="pbook-spinner" aria-hidden="true" />
            <h1>The book is still being written.</h1>
            <p>Ask the family to check back in a moment — the pages are being gathered.</p>
          </div>
        ) : book?.status === 'failed' ? (
          <div className="pbook-state">
            <span className="pbook-label">One moment</span>
            <h1>This book needs another try.</h1>
            <p>The family has been asked to rebuild it. Please check back soon.</p>
          </div>
        ) : sections ? (
          <>
            <section className="pbook-cover">
              <span className="pbook-cover-kicker">STORYBOOK · FAMILY EDITION</span>
              <h1>{sections.title}</h1>
              {sections.subtitle ? <p>{sections.subtitle}</p> : null}
              <div className="pbook-cover-foot">
                <span>{sections.familyName}</span>
                <span>{sections.generatedAt}</span>
              </div>
            </section>

            <section className="pbook-sheet pbook-foreword">
              <span className="pbook-label">A note before you begin</span>
              {sections.foreword.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}

              <div className="pbook-stats">
                <div><strong>{sections.stats.memories}</strong><span>{sections.stats.memories === 1 ? 'memory' : 'memories'}</span></div>
                <div><strong>{sections.stats.chapters}</strong><span>{sections.stats.chapters === 1 ? 'chapter' : 'chapters'}</span></div>
                <div><strong>{sections.stats.photos}</strong><span>{sections.stats.photos === 1 ? 'photo' : 'photos'}</span></div>
              </div>

              {sections.members.length ? (
                <p className="pbook-storytellers">
                  <span>Storytellers</span>
                  {sections.members.join(' · ')}
                </p>
              ) : null}
              {sections.aiForeword ? <p className="pbook-ai-note">Foreword shaped by the family AI assistant</p> : null}
            </section>

            <nav className="pbook-toc" aria-label="Contents">
              <h2>Contents</h2>
              {sections.chapters.map((chapter, index) => (
                <a href={`#chapter-${index}`} key={`${chapter.title}-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{chapter.title}</strong>
                  <small>{chapter.subtitle}</small>
                </a>
              ))}
              {sections.questions.length ? (
                <a href="#questions">
                  <span>Q&amp;A</span>
                  <strong>Questions &amp; Answers</strong>
                  <small>{sections.questions.length} answers</small>
                </a>
              ) : null}
              {sections.voiceNotes?.length ? (
                <a href="#voices">
                  <span>🎙</span>
                  <strong>The voices</strong>
                  <small>{sections.voiceNotes.length} recordings</small>
                </a>
              ) : null}
              {sections.lovedOnes.length ? (
                <a href="#loved-ones">
                  <span>♥</span>
                  <strong>Loved ones</strong>
                  <small>{sections.lovedOnes.length} people</small>
                </a>
              ) : null}
            </nav>

            {sections.chapters.map((chapter, index) => (
              <section className="pbook-chapter" id={`chapter-${index}`} key={`${chapter.title}-${index}`}>
                <span className="pbook-label">Chapter {String(index + 1).padStart(2, '0')}</span>
                <h2>{chapter.title}</h2>
                <p className="pbook-intro">{chapter.intro}</p>
                {chapter.aiIntro ? <p className="pbook-ai-note">Introduced by the family AI assistant</p> : null}

                <div className="pbook-memories">
                  {chapter.memories.map((memory, memoryIndex) => (
                    <article className="pbook-memory" key={`${memory.title}-${memoryIndex}`}>
                      <h3>{memory.title}</h3>
                      <p className="pbook-meta">
                        {[memory.author, memory.date].filter(Boolean).join(' · ')}
                      </p>
                      <p className="pbook-body">{memory.body}</p>
                      {memory.photos.length ? (
                        <div className={`pbook-photos${memory.photos.length === 1 ? ' is-single' : ''}`}>
                          {memory.photos.map((photo, photoIndex) => (
                            <img key={photoIndex} src={photo} alt="" loading="lazy" />
                          ))}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ))}

            {sections.voiceNotes?.length ? (
              <section className="pbook-chapter" id="voices">
                <span className="pbook-label">Heard in their own words</span>
                <h2>The voices</h2>
                <p className="pbook-intro">
                  Scan the QR printed beside a voice note in the PDF — or press play on this page to listen while you
                  read the transcript.
                </p>
                <div className="pbook-questions">
                  {sections.voiceNotes.map((voice) => (
                    <article className="pbook-question" id={`voice-${voice.id}`} key={voice.id}>
                      <h3>{voice.title}</h3>
                      <p className="pbook-meta">{[voice.speaker, voice.date].filter(Boolean).join(' · ')}</p>
                      {voice.audio ? (
                        <audio controls preload="metadata" src={voice.audio} style={{ width: '100%', margin: '10px 0' }} />
                      ) : (
                        <p className="pbook-meta">The recording could not be attached to this edition.</p>
                      )}
                      <p>{voice.transcript}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {sections.questions.length ? (
              <section className="pbook-chapter" id="questions">
                <span className="pbook-label">From the question box</span>
                <h2>Questions &amp; Answers</h2>
                <p className="pbook-intro">
                  Sometimes the smallest question opens the best story. These are the answers the family gave in
                  their own words.
                </p>
                <div className="pbook-questions">
                  {sections.questions.map((question, index) => (
                    <article className="pbook-question" key={index}>
                      <h3>{question.prompt}</h3>
                      <p>{question.answer}</p>
                      {question.answeredBy ? (
                        <small>
                          — {question.answeredBy}
                          {question.date ? ` · ${question.date}` : ''}
                        </small>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {sections.lovedOnes.length ? (
              <section className="pbook-chapter" id="loved-ones">
                <span className="pbook-label">The people behind the stories</span>
                <h2>Loved ones</h2>
                <div className="pbook-people">
                  {sections.lovedOnes.map((person, index) => (
                    <article className="pbook-person" key={`${person.name}-${index}`}>
                      {person.photo ? <img src={person.photo} alt="" loading="lazy" /> : null}
                      <div>
                        <h3>{person.name}</h3>
                        <p className="pbook-meta">
                          {[person.relationship, person.birthDate, person.deathDate].filter(Boolean).join(' · ')}
                        </p>
                        {person.whoTheyAre ? <p className="pbook-body">{person.whoTheyAre}</p> : null}
                        {person.earlyYears ? <p className="pbook-body">{person.earlyYears}</p> : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="pbook-closing">
              <p>Kept with love by the</p>
              <strong>{sections.familyName}</strong>
              <span>{sections.generatedAt}</span>
              <small>
                Made on StoryBook
                {book?.createdAt ? ` · ${dateLabel(book.createdAt)}` : ''}
                {book?.pages ? ` · ${book.pages} pages` : ''}
              </small>
            </section>
          </>
        ) : (
          <div className="pbook-state">
            <h1>This book has no pages yet.</h1>
            <a className="pbook-home-link" href="/">Go to StoryBook</a>
          </div>
        )}
      </main>

      <footer className="pbook-foot">
        <span>Made with <a href="/">StoryBook</a></span>
        <span>Private family link</span>
      </footer>
    </div>
  );
}

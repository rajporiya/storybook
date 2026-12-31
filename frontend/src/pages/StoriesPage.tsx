import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Footer, Header } from '../landing/Chrome';
import './stories.css';
import '../landing/landing.css';

const categories = ['All stories', 'Family', 'Food & recipes', 'Childhood', 'Love', 'Life lessons', 'Traditions', 'Travel'] as const;
type Category = (typeof categories)[number];
type StoryCategory = Exclude<Category, 'All stories'>;

type Story = {
  id: string;
  category: StoryCategory;
  title: string;
  author: string;
  role: string;
  excerpt: string;
  publishedAt: number;
  dateLabel: string;
  likes: number;
  theme: string;
  symbol: string;
  body: string[];
};

const stories: Story[] = [
  {
    id: 'lemon-tree',
    category: 'Family',
    title: 'The afternoon we planted a lemon tree',
    author: 'Maya Patel',
    role: 'Daughter and weekend gardener',
    excerpt: 'Grandpa said it would take years to bear fruit. We planted it anyway, with muddy shoes and a promise to come back.',
    publishedAt: 7,
    dateLabel: '2 days ago',
    likes: 42,
    theme: 'lemon',
    symbol: '01',
    body: [
      'Grandpa arrived with a small tree in the back of his car and a pair of gloves that had seen better days. He said the best time to plant it was ten years ago. The second-best time, he told us, was that afternoon.',
      'We took turns digging while he directed from a garden chair. My brother got the hole too wide, I got the soil all over my sleeves, and Grandpa laughed until he had to wipe his eyes.',
      'We visit the tree every spring. It is taller than the fence now, and the first lemons tasted like sunshine and a little bit like that afternoon.',
    ],
  },
  {
    id: 'recipe-card',
    category: 'Food & recipes',
    title: 'A recipe written in the margins',
    author: 'Nina Brooks',
    role: 'Granddaughter and enthusiastic baker',
    excerpt: 'There were no measurements on Nan’s card, just a few notes in the margins and a very important instruction about the butter.',
    publishedAt: 6,
    dateLabel: '4 days ago',
    likes: 35,
    theme: 'recipe',
    symbol: '02',
    body: [
      'The card was tucked into the back of a cookbook, folded twice and soft at the corners. The ingredient list was neat; the instructions were not.',
      '“A good handful,” she wrote beside the flour. “Until it looks right,” she wrote beside the milk. And under the butter: “Leave it out first, Nina.”',
      'I made the cake with my daughter on Sunday. We guessed, tasted, and made a mess of the counter. Nan would have approved.',
    ],
  },
  {
    id: 'red-bicycle',
    category: 'Childhood',
    title: 'The red bicycle and the long way home',
    author: 'Theo Martin',
    role: 'Son, brother and map collector',
    excerpt: 'I was meant to be home before the streetlights came on. My sister knew a shortcut. It was not a shortcut.',
    publishedAt: 5,
    dateLabel: '1 week ago',
    likes: 28,
    theme: 'bicycle',
    symbol: '03',
    body: [
      'My sister was certain there was a shortcut through the park. I was certain we were already late. She was older, so I followed.',
      'The path curved around the pond, past the tennis courts, and somehow back to the same bakery we had passed twenty minutes earlier. By then the sky was turning orange.',
      'We rolled into the driveway just as Dad came out to look for us. He checked the clock, then asked where we had been. My sister started explaining; I started laughing.',
    ],
  },
  {
    id: 'blue-postcard',
    category: 'Travel',
    title: 'A blue postcard from the coast',
    author: 'Elena Ruiz',
    role: 'Mother, daughter and keeper of postcards',
    excerpt: 'The postcard arrived three weeks after we got back. Mum had mailed it to our own address so we would remember the trip.',
    publishedAt: 4,
    dateLabel: '2 weeks ago',
    likes: 24,
    theme: 'coast',
    symbol: '04',
    body: [
      'We spent a week by the sea with a paper map, one suitcase that would not close, and no plan for what to do after lunch.',
      'On our last morning, Mum bought a postcard at the station. She wrote it while we waited for the train and dropped it in the red postbox on the platform.',
      'It arrived at home long after the holiday ended. Her note was short: “The water was cold. The company was perfect. Let’s do it again.”',
    ],
  },
  {
    id: 'saturday-song',
    category: 'Family',
    title: 'The song Dad played every Saturday',
    author: 'Amir Khan',
    role: 'Son and keeper of the family playlist',
    excerpt: 'The house always smelled like toast when that old record started. Nobody remembered who picked the song first.',
    publishedAt: 3,
    dateLabel: '3 weeks ago',
    likes: 19,
    theme: 'music',
    symbol: '05',
    body: [
      'Every Saturday, Dad put the kettle on and played the same record while he made breakfast. My sister and I groaned about it, but we knew every word.',
      'After he moved, we found the record in a box marked “kitchen.” The sleeve had a list of dates and tiny notes from all of us.',
      'Now whoever gets to the kitchen first puts it on. The toast still burns sometimes. We still sing along.',
    ],
  },
  {
    id: 'first-apartment',
    category: 'Love',
    title: 'Our first apartment had one good window',
    author: 'Jo and Sam Lee',
    role: 'Partners, now with two houseplants',
    excerpt: 'The kitchen was barely wide enough for both of us. Somehow, we always ended up there at the end of the day.',
    publishedAt: 2,
    dateLabel: '1 month ago',
    likes: 17,
    theme: 'window',
    symbol: '06',
    body: [
      'We could open the kitchen drawer only if the fridge was shut. The sofa came from a neighbour, and the one window that caught the morning light was our favourite place.',
      'We ate breakfast there, paid bills there, and watched the first houseplant make a brave attempt at surviving.',
      'We have more space now, but we still make coffee together by the window. It is a small ritual we brought with us.',
    ],
  },
  {
    id: 'garden-bench',
    category: 'Life lessons',
    title: 'The bench at the end of the garden',
    author: 'Iris Walker',
    role: 'Aunt, teacher and bird watcher',
    excerpt: 'Aunt June built the bench from leftover wood and said it was for anyone who needed five quiet minutes.',
    publishedAt: 1,
    dateLabel: '2 months ago',
    likes: 13,
    theme: 'garden',
    symbol: '07',
    body: [
      'The bench was a little uneven and painted a shade of green nobody could name. Aunt June put it at the far end of the garden, beneath the old apple tree.',
      'She never asked why someone was sitting there. She would bring out a cup of tea, set it beside them, and go back inside.',
      'When she moved away, we carried the bench to our own garden. It is still a place to sit without needing to explain anything.',
    ],
  },
];

function StoryArtwork({ story, featured = false }: { story: Story; featured?: boolean }) {
  return (
    <div
      className={`story-art story-art-${story.theme}${featured ? ' story-art-featured' : ''}`}
      style={{ '--art-tone': `var(--story-${story.theme})` } as CSSProperties}
      aria-hidden="true"
    >
      <span className="story-art-sun" />
      <span className="story-art-line" />
      <span className="story-art-label">STORYBOOK · {story.symbol}</span>
    </div>
  );
}

function StoryCard({ story, onOpen }: { story: Story; onOpen: (story: Story) => void }) {
  return (
    <button className="story-card" type="button" onClick={() => onOpen(story)}>
      <StoryArtwork story={story} />
      <span className="story-card-copy">
        <span className="story-category">{story.category}</span>
        <span className="story-card-title">{story.title}</span>
        <span className="story-card-excerpt">{story.excerpt}</span>
        <span className="story-card-meta">
          <span>{story.author}</span>
          <span>{story.dateLabel}</span>
        </span>
      </span>
    </button>
  );
}

type ApiStory = {
  id: string;
  title: string;
  body: string;
  excerpt: string;
  category: string;
  coverPhoto: string;
  authorName: string;
  heartsCount: number;
  views: number;
  publishedAt: string | null;
};

export function StoriesPage() {
  const [activeCategory, setActiveCategory] = useState<Category>('All stories');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [apiStories, setApiStories] = useState<ApiStory[]>([]);
  const [storyNotice, setStoryNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/public/stories')
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { stories?: ApiStory[] };
      })
      .then((payload) => {
        if (active && payload?.stories) setApiStories(payload.stories);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const heartStory = async (story: ApiStory) => {
    try {
      const response = await fetch(`/api/public/stories/${encodeURIComponent(story.id)}/heart`, { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as { heartsCount?: number } | null;
      if (response.ok && typeof payload?.heartsCount === 'number') {
        setApiStories((current) => current.map((item) => (item.id === story.id ? { ...item, heartsCount: payload.heartsCount! } : item)));
      }
    } catch {
      // Ignore transient heart failures.
    }
  };

  const reportStory = async (story: ApiStory) => {
    const details = window.prompt('What is wrong with this story? (spam, private details, abuse…)');
    if (!details) return;
    try {
      const response = await fetch(`/api/public/stories/${encodeURIComponent(story.id)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'reader report', details }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      setStoryNotice(payload?.message ?? payload?.error ?? 'Thank you for reporting this story.');
    } catch {
      setStoryNotice('Could not send that report right now.');
    }
  };

  const visibleStories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return stories
      .filter((story) => activeCategory === 'All stories' || story.category === activeCategory)
      .filter((story) => !query || `${story.title} ${story.author} ${story.excerpt} ${story.category}`.toLocaleLowerCase().includes(query))
      .sort((a, b) => sortBy === 'popular' ? b.likes - a.likes : b.publishedAt - a.publishedAt);
  }, [activeCategory, search, sortBy]);

  useEffect(() => {
    if (!selectedStory) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedStory(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedStory]);

  const featuredStory = visibleStories[0];
  const popularStories = [...stories].sort((a, b) => b.likes - a.likes).slice(0, 3);

  return (
    <div className="anc-page story-archive" id="top">
      <div className="anc-glows" aria-hidden="true">
        <div className="anc-glow-top" />
        <div className="anc-glow-bottom" />
      </div>
      <Header />
      <main className="story-archive-main">
        <section className="story-intro">
          <span className="story-eyebrow"><span /> Stories from our community</span>
          <h1>Small moments.<br /><span>Stories worth keeping.</span></h1>
          <p>Read the memories families choose to share: the everyday details, the old traditions, and the people who make them matter.</p>
          <a className="story-share-button" href="/signup">Share a story <span aria-hidden="true">↗</span></a>
        </section>

        <section className="story-promises" aria-label="About community stories">
          <article><span>01</span><p>Real memories, told in each family’s own words.</p></article>
          <article><span>02</span><p>Stories shared by people who were there.</p></article>
          <article><span>03</span><p>A little inspiration for your next family story.</p></article>
        </section>

        {apiStories.length ? (
          <section className="story-browser" aria-label="Published by StoryBook families" style={{ marginBottom: 26 }}>
            <div className="feat-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <span className="feat-eyebrow">Fresh from StoryBook families</span>
                <h2 style={{ fontSize: 26, margin: '4px 0 0' }}>Published memories, with permission</h2>
              </div>
              {storyNotice ? <span className="feat-muted">{storyNotice}</span> : null}
            </div>
            <div className="feat-wall-grid">
              {apiStories.map((story) => (
                <article className="feat-wall-item" key={story.id}>
                  {story.coverPhoto ? <img src={story.coverPhoto} alt="" loading="lazy" /> : null}
                  <div className="feat-wall-body">
                    <span className="feat-chip is-slate" style={{ justifySelf: 'start' }}>{story.category}</span>
                    <strong>{story.title}</strong>
                    <p>{story.excerpt || story.body.slice(0, 200)}</p>
                    <small className="feat-muted">
                      {story.authorName}
                      {story.publishedAt ? ` · ${new Date(story.publishedAt).toLocaleDateString()}` : ''}
                    </small>
                    <div className="feat-row">
                      <button type="button" className="feat-btn feat-btn-sm" onClick={() => void heartStory(story)}>♥ {story.heartsCount}</button>
                      <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void reportStory(story)}>Report</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="story-browser" aria-label="Browse community stories">
          <div className="story-controls">
            <div className="story-category-list" aria-label="Filter by topic">
              {categories.map((category) => (
                <button
                  type="button"
                  className={`story-filter${activeCategory === category ? ' is-active' : ''}`}
                  key={category}
                  aria-pressed={activeCategory === category}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="story-tools">
              <label className="story-search">
                <span className="sr-only">Search stories</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search stories" type="search" />
              </label>
              <label className="story-sort">
                <span className="sr-only">Sort stories</span>
                <select value={sortBy} onChange={(event) => setSortBy(event.target.value as 'newest' | 'popular')}>
                  <option value="newest">Newest first</option>
                  <option value="popular">Most loved</option>
                </select>
              </label>
            </div>
          </div>

          <div className="story-layout">
            <div className="story-results">
              {featuredStory ? (
                <>
                  <button className="story-featured" type="button" onClick={() => setSelectedStory(featuredStory)}>
                    <StoryArtwork story={featuredStory} featured />
                    <span className="story-featured-copy">
                      <span className="story-category">{featuredStory.category} · Featured</span>
                      <span className="story-featured-title">{featuredStory.title}</span>
                      <span className="story-featured-excerpt">{featuredStory.excerpt}</span>
                      <span className="story-featured-by">{featuredStory.author} <span>·</span> {featuredStory.role}</span>
                      <span className="story-read-link">Read this story <span aria-hidden="true">→</span></span>
                    </span>
                  </button>
                  {visibleStories.length > 1 ? (
                    <div className="story-card-grid">
                      {visibleStories.slice(1).map((story) => <StoryCard key={story.id} story={story} onOpen={setSelectedStory} />)}
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="story-empty">
                  <h2>No stories found yet</h2>
                  <p>Try a different search or topic to find a story to read.</p>
                  <button type="button" onClick={() => { setSearch(''); setActiveCategory('All stories'); }}>Show all stories</button>
                </div>
              )}
            </div>

            <aside className="story-sidebar">
              <section className="story-join-card">
                <span className="story-side-kicker">Your memories matter</span>
                <h2>Someone in your family will want to remember this.</h2>
                <p>Save a moment in your own words, then share it with the people who were there.</p>
                <a className="story-share-button story-share-button-light" href="/signup">Start your story <span aria-hidden="true">↗</span></a>
              </section>

              <section className="story-side-panel">
                <h2>Reader favourites</h2>
                <ol className="story-popular-list">
                  {popularStories.map((story) => (
                    <li key={story.id}>
                      <button type="button" onClick={() => setSelectedStory(story)}>
                        <span className={`story-popular-mark story-popular-${story.theme}`}>{story.symbol}</span>
                        <span><strong>{story.title}</strong><small>{story.likes} readers loved this</small></span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="story-side-panel story-topics-panel">
                <h2>Explore a topic</h2>
                {categories.slice(1).map((category, index) => (
                  <button
                    className="story-topic-row"
                    type="button"
                    key={category}
                    onClick={() => { setActiveCategory(category); setSearch(''); }}
                  >
                    <span className={`story-topic-dot story-topic-dot-${index % 4}`} />
                    {category}
                    <span aria-hidden="true">→</span>
                  </button>
                ))}
              </section>
            </aside>
          </div>
        </section>
      </main>
      <Footer />

      {selectedStory ? (
        <div className="story-reader-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedStory(null); }}>
          <article className="story-reader" role="dialog" aria-modal="true" aria-labelledby="story-reader-title">
            <button className="story-reader-close" type="button" aria-label="Close story" onClick={() => setSelectedStory(null)}>×</button>
            <StoryArtwork story={selectedStory} featured />
            <div className="story-reader-copy">
              <span className="story-category">{selectedStory.category} · {selectedStory.dateLabel}</span>
              <h2 id="story-reader-title">{selectedStory.title}</h2>
              <p className="story-reader-author">By {selectedStory.author} · {selectedStory.role}</p>
              {selectedStory.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </article>
        </div>
      ) : null}
    </div>
  );
}

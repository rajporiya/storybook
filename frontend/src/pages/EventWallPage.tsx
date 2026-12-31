import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from '@tanstack/react-router';
import { preparePhotos } from '../dashboard/api';
import { VoiceRecorder, type RecordedVoice } from '../dashboard/VoiceRecorder';
import { VoicePlayer } from '../dashboard/VoicePlayer';
import { XIcon } from '../dashboard/icons';

type WallInfo = {
  title: string;
  occasion: string;
  description: string;
  date: string;
  familyName: string;
  moderation: boolean;
  cover: string;
};

type WallPost = {
  id: string;
  kind: 'voice' | 'photo' | 'text';
  contributorName: string;
  body: string;
  photos: string[];
  audio: string;
  transcript: string;
  createdAt: string;
};

function prettyDate(value: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function EventWallPage() {
  const params = useParams({ strict: false }) as unknown as { token?: string };
  const token = params.token ?? '';
  const [wall, setWall] = useState<WallInfo | null>(null);
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [kind, setKind] = useState<'photo' | 'voice' | 'text'>('photo');
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [audio, setAudio] = useState<RecordedVoice | null>(null);
  const [transcript, setTranscript] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadWall = useCallback(
    async (quiet = false) => {
      if (!token) {
        setLoadError('That event link is incomplete.');
        setLoading(false);
        return;
      }
      try {
        const response = await fetch(`/api/public/walls/${encodeURIComponent(token)}`, { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as
          | { wall?: WallInfo; contributions?: WallPost[]; aiEnabled?: boolean; error?: string }
          | null;
        if (!response.ok || !payload?.wall) throw new Error(payload?.error ?? 'That event wall could not be opened.');
        setWall(payload.wall);
        setPosts(payload.contributions ?? []);
        setAiEnabled(Boolean(payload.aiEnabled));
        setLoadError('');
      } catch (err) {
        if (!quiet) setLoadError(err instanceof Error ? err.message : 'That event wall could not be opened.');
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    document.title = wall ? `${wall.title} · Guest wall` : 'Event wall · StoryBook';
  }, [wall]);

  useEffect(() => {
    void loadWall();
  }, [loadWall]);

  useEffect(() => {
    if (!token || loadError) return;
    const timer = window.setInterval(() => void loadWall(true), 12_000);
    return () => window.clearInterval(timer);
  }, [token, loadError, loadWall]);

  const record = async (next: RecordedVoice) => {
    setAudio(next);
    setTranscript('');
    setError('');
    if (!aiEnabled) return;
    setTranscribing(true);
    try {
      const response = await fetch(`/api/public/walls/${encodeURIComponent(token)}/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: next.dataUrl, mimeType: next.mimeType }),
      });
      const payload = (await response.json().catch(() => null)) as { transcript?: string } | null;
      if (response.ok && payload?.transcript) setTranscript(payload.transcript);
    } catch {
      // Transcription is optional for guest wishes.
    } finally {
      setTranscribing(false);
    }
  };

  const addPhotos = async (files: FileList | File[]) => {
    setPhotoBusy(true);
    setError('');
    try {
      const prepared = await preparePhotos(files, Math.max(0, 6 - photos.length));
      if (!prepared.length) setError('Please choose JPG, PNG or WEBP photos.');
      setPhotos((current) => [...current, ...prepared].slice(0, 6));
    } catch {
      setError('Those photos could not be read. Please try again.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || !wall) return;
    if (kind === 'photo' && !photos.length) return setError('Choose at least one photo.');
    if (kind === 'voice' && !audio) return setError('Record a voice wish first.');
    if (kind === 'text' && !body.trim()) return setError('Write a few words first.');
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/public/walls/${encodeURIComponent(token)}/contributions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          contributorName: name.trim() || undefined,
          body: kind === 'text' || kind === 'photo' ? body.trim() || undefined : undefined,
          photos: kind === 'photo' ? photos : [],
          audio: kind === 'voice' && audio ? audio.dataUrl : undefined,
          audioMime: kind === 'voice' && audio ? audio.mimeType : undefined,
          durationSec: kind === 'voice' && audio ? audio.durationSec : undefined,
          transcript: transcript.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not post that.');
      setNotice(payload?.message ?? 'Thank you!');
      setBody('');
      setPhotos([]);
      setAudio(null);
      setTranscript('');
      await loadWall(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post that.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="feat-public">
        <div className="feat-public-shell"><div className="feat-card">Opening the event wall…</div></div>
      </div>
    );
  }

  if (loadError || !wall) {
    return (
      <div className="feat-public">
        <div className="feat-public-shell">
          <div className="feat-public-head"><a className="feat-public-brand" href="/">StoryBook</a></div>
          <div className="feat-card feat-stack">
            <h1 style={{ margin: 0 }}>This event wall isn’t available</h1>
            <p className="feat-muted">{loadError || 'The wall may have ended or been closed by the hosts.'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="feat-public">
      <div className="feat-public-shell" style={{ maxWidth: 980 }}>
        <div className="feat-public-head">
          <a className="feat-public-brand" href="/">StoryBook</a>
          <span className="feat-chip is-pink">{wall.occasion}</span>
        </div>

        <header className="feat-public-hero">
          <span className="feat-eyebrow">{wall.familyName}{wall.date ? ` · ${prettyDate(wall.date)}` : ''}</span>
          <h1>{wall.title}</h1>
          <p>{wall.description || `Leave a photo, a voice wish or a few words for the ${wall.familyName}.`}</p>
        </header>

        <form className="feat-card feat-stack" onSubmit={submit}>
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <div className="feat-kinds" role="tablist" aria-label="What would you like to add?">
              <button type="button" role="tab" aria-selected={kind === 'photo'} className={`feat-kind${kind === 'photo' ? ' is-active' : ''}`} onClick={() => setKind('photo')}>Photo</button>
              <button type="button" role="tab" aria-selected={kind === 'voice'} className={`feat-kind${kind === 'voice' ? ' is-active' : ''}`} onClick={() => setKind('voice')}>Voice wish</button>
              <button type="button" role="tab" aria-selected={kind === 'text'} className={`feat-kind${kind === 'text' ? ' is-active' : ''}`} onClick={() => setKind('text')}>Message</button>
            </div>
            <input className="feat-input" style={{ maxWidth: 220 }} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" maxLength={80} aria-label="Your name" />
          </div>

          {kind === 'photo' ? (
            <div className="feat-stack">
              <div className="feat-photo-grid">
                {photos.map((photo, index) => (
                  <div className="feat-photo-tile" key={`${photo.slice(-16)}-${index}`}>
                    <img src={photo} alt={`Selected photo ${index + 1}`} />
                    <button type="button" aria-label="Remove photo" onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}>
                      <XIcon size={13} />
                    </button>
                  </div>
                ))}
                {photos.length < 6 ? (
                  <label className="feat-photo-add">
                    {photoBusy ? 'Adding…' : '+ Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = '';
                        if (files.length) void addPhotos(files);
                      }}
                    />
                  </label>
                ) : null}
              </div>
              <input className="feat-input" value={body} onChange={(event) => setBody(event.target.value)} maxLength={5000} placeholder="Add a caption (optional)" aria-label="Caption" />
            </div>
          ) : null}

          {kind === 'voice' ? (
            <div className="feat-stack">
              {!audio ? (
                <VoiceRecorder onRecorded={(next) => void record(next)} onError={setError} label="Record a voice wish" maxSeconds={120} />
              ) : (
                <>
                  <VoicePlayer voice={{ audio: audio.dataUrl, transcript }} />
                  <div className="feat-row">
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => { setAudio(null); setTranscript(''); }}>
                      <XIcon size={13} /> Record again
                    </button>
                    {transcribing ? <span className="feat-muted">Writing a transcript…</span> : null}
                  </div>
                </>
              )}
            </div>
          ) : null}

          {kind === 'text' ? (
            <textarea
              className="feat-textarea"
              rows={4}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={2000}
              placeholder="Write your wish or memory…"
            />
          ) : null}

          {error ? <p className="feat-error" role="alert">{error}</p> : null}
          {notice ? <p className="feat-ok" role="status">{notice}</p> : null}

          <div className="feat-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="feat-btn feat-btn-primary" disabled={submitting}>
              {submitting ? 'Posting…' : 'Add to the wall'}
            </button>
          </div>
        </form>

        <section className="feat-stack">
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <h2 className="feat-section-title">The guest wall</h2>
            <span className="feat-chip is-slate">{posts.length} {posts.length === 1 ? 'memory' : 'memories'}</span>
          </div>
          {posts.length ? (
            <div className="feat-wall-grid">
              {posts.map((post) => (
                <article className="feat-wall-item" key={post.id}>
                  {post.photos.length ? (
                    <div className={`feat-photo-grid${post.photos.length === 1 ? '' : ' is-many'}`} style={{ padding: 8, gap: 6, gridTemplateColumns: post.photos.length === 1 ? '1fr' : '1fr 1fr' }}>
                      {post.photos.map((photo, index) => (
                        <img key={index} src={photo} alt="" loading="lazy" style={{ borderRadius: 12, maxHeight: 260 }} />
                      ))}
                    </div>
                  ) : null}
                  <div className="feat-wall-body">
                    <strong>{post.contributorName}</strong>
                    {post.audio ? <VoicePlayer voice={{ audio: post.audio, transcript: post.transcript }} compact /> : null}
                    {post.body ? <p>{post.body}</p> : null}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="feat-card">
              <p className="feat-muted" style={{ margin: 0 }}>Be the first to add a photo or voice wish to {wall.title}!</p>
            </div>
          )}
        </section>

        <p className="feat-muted" style={{ textAlign: 'center', fontSize: 12 }}>
          Made with <a href="/" style={{ color: '#4f46e5' }}>StoryBook</a> · No account needed
        </p>
      </div>
    </div>
  );
}

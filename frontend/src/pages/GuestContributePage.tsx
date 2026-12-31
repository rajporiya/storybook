import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from '@tanstack/react-router';
import { preparePhotos } from '../dashboard/api';
import { VoiceRecorder, type RecordedVoice } from '../dashboard/VoiceRecorder';
import { VoicePlayer } from '../dashboard/VoicePlayer';
import { CheckIcon, XIcon } from '../dashboard/icons';

type InviteInfo = {
  familyName: string;
  label: string;
  relationship: string;
  prompt: string;
  message: string;
  allowedKinds: ('voice' | 'photo' | 'text')[];
  expiresAt: string | null;
  createdByName: string;
};

const KIND_LABELS: Record<'voice' | 'photo' | 'text', string> = {
  voice: 'Voice note',
  photo: 'Photos',
  text: 'Written memory',
};

export function GuestContributePage() {
  const params = useParams({ strict: false }) as unknown as { token?: string };
  const token = params.token ?? '';
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [kind, setKind] = useState<'voice' | 'photo' | 'text'>('voice');
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [audio, setAudio] = useState<RecordedVoice | null>(null);
  const [transcript, setTranscript] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    document.title = 'Share a family memory · StoryBook';
    if (!token) {
      setLoadError('That link is incomplete.');
      setLoading(false);
      return;
    }
    fetch(`/api/public/guest/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as { invite?: InviteInfo; aiEnabled?: boolean; error?: string } | null;
        if (!response.ok || !payload?.invite) throw new Error(payload?.error ?? 'That guest link could not be opened.');
        return payload;
      })
      .then((payload) => {
        setInvite(payload.invite!);
        setAiEnabled(Boolean(payload.aiEnabled));
        setKind(payload.invite!.allowedKinds[0] ?? 'text');
        setName(payload.invite!.label ?? '');
        setRelationship(payload.invite!.relationship ?? '');
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'That guest link could not be opened.'))
      .finally(() => setLoading(false));
  }, [token]);

  const record = async (next: RecordedVoice) => {
    setAudio(next);
    setTranscript('');
    setError('');
    if (!aiEnabled) return;
    setTranscribing(true);
    try {
      const response = await fetch(`/api/public/guest/${encodeURIComponent(token)}/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: next.dataUrl, mimeType: next.mimeType }),
      });
      const payload = (await response.json().catch(() => null)) as { transcript?: string; error?: string } | null;
      if (response.ok && payload?.transcript) setTranscript(payload.transcript);
      else if (payload?.error) setError(`${payload.error} You can still send the recording as it is.`);
    } catch {
      setError('Could not write a transcript right now. You can still send the recording.');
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
    if (!invite || submitting) return;
    if (kind === 'voice' && !audio) return setError('Record a voice note first.');
    if (kind === 'photo' && !photos.length) return setError('Choose at least one photo.');
    if (kind === 'text' && !body.trim()) return setError('Write a few words first.');
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`/api/public/guest/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          contributorName: name.trim() || undefined,
          relationship: relationship.trim() || undefined,
          body: kind === 'text' ? body.trim() : body.trim() || undefined,
          photos: kind === 'photo' ? photos : [],
          audio: kind === 'voice' && audio ? audio.dataUrl : undefined,
          audioMime: kind === 'voice' && audio ? audio.mimeType : undefined,
          durationSec: kind === 'voice' && audio ? audio.durationSec : undefined,
          transcript: transcript.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not send that contribution.');
      setDone(payload?.message ?? 'Thank you! Your contribution was sent to the family.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send that contribution.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="feat-public">
        <div className="feat-public-shell"><div className="feat-card">Opening the invitation…</div></div>
      </div>
    );
  }

  if (loadError || !invite) {
    return (
      <div className="feat-public">
        <div className="feat-public-shell">
          <div className="feat-public-head">
            <a className="feat-public-brand" href="/">StoryBook</a>
          </div>
          <div className="feat-card feat-stack">
            <h1 style={{ margin: 0 }}>This link isn’t available</h1>
            <p className="feat-muted">{loadError || 'Ask the family for a fresh guest link.'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="feat-public">
        <div className="feat-public-shell">
          <div className="feat-public-head">
            <a className="feat-public-brand" href="/">StoryBook</a>
          </div>
          <div className="feat-card feat-stack" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <span className="feat-source-index" style={{ margin: '0 auto', width: 44, height: 44, borderRadius: 16, fontSize: 20 }}>
              <CheckIcon size={22} />
            </span>
            <h1 style={{ margin: 0 }}>Thank you from the {invite.familyName}!</h1>
            <p className="feat-muted">{done}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="feat-public">
      <div className="feat-public-shell">
        <div className="feat-public-head">
          <a className="feat-public-brand" href="/">StoryBook</a>
          <span className="feat-chip is-slate">Private family link</span>
        </div>

        <header className="feat-public-hero">
          <span className="feat-eyebrow">{invite.createdByName} invited you</span>
          <h1>{invite.prompt || `Leave a memory for the ${invite.familyName}`}</h1>
          <p>
            {invite.message || `The ${invite.familyName} would love to hear your voice and stories. No account or app is needed — just record, write or add photos below.`}
          </p>
        </header>

        <form className="feat-card feat-stack" onSubmit={submit}>
          <div className="feat-kinds" role="tablist" aria-label="What would you like to share?">
            {invite.allowedKinds.map((allowed) => (
              <button
                key={allowed}
                type="button"
                role="tab"
                aria-selected={kind === allowed}
                className={`feat-kind${kind === allowed ? ' is-active' : ''}`}
                onClick={() => { setKind(allowed); setError(''); }}
              >
                {KIND_LABELS[allowed]}
              </button>
            ))}
          </div>

          <div className="feat-row">
            <label className="feat-label" style={{ flex: 1, minWidth: 180 }}>
              Your name
              <input className="feat-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="e.g. Kamala" />
            </label>
            <label className="feat-label" style={{ flex: 1, minWidth: 180 }}>
              How you’re related
              <input className="feat-input" value={relationship} onChange={(event) => setRelationship(event.target.value)} maxLength={80} placeholder="e.g. Dadi / Grandmother" />
            </label>
          </div>

          {kind === 'voice' ? (
            <div className="feat-stack">
              {!audio ? (
                <VoiceRecorder onRecorded={(next) => void record(next)} onError={setError} label="Tap to record your voice note" />
              ) : (
                <>
                  <VoicePlayer voice={{ audio: audio.dataUrl, transcript }} showTranscriptByDefault={false} />
                  <div className="feat-row">
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => { setAudio(null); setTranscript(''); setError(''); }}>
                      <XIcon size={13} /> Record again
                    </button>
                    {transcribing ? <span className="feat-muted">Writing a transcript…</span> : null}
                  </div>
                  <label className="feat-label">
                    Transcript (optional — helps family search for it)
                    <textarea className="feat-textarea" rows={4} value={transcript} onChange={(event) => setTranscript(event.target.value)} placeholder="What you said, in your own words. The family can still listen to the recording." />
                  </label>
                </>
              )}
            </div>
          ) : null}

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
              <label className="feat-label">
                Tell us about these photos (optional)
                <textarea className="feat-textarea" rows={3} value={body} onChange={(event) => setBody(event.target.value)} maxLength={5000} placeholder="Who is in them, when and where were they taken?" />
              </label>
            </div>
          ) : null}

          {kind === 'text' ? (
            <label className="feat-label">
              Your memory
              <textarea
                className="feat-textarea"
                rows={8}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={5000}
                placeholder="Write it the way you would tell it to someone you love…"
              />
            </label>
          ) : null}

          {error ? <p className="feat-error" role="alert">{error}</p> : null}

          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <span className="feat-muted">Your contribution is private to the {invite.familyName} and appears after they approve it.</span>
            <button type="submit" className="feat-btn feat-btn-primary" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send to the family'}
            </button>
          </div>
        </form>

        <p className="feat-muted" style={{ textAlign: 'center', fontSize: 12 }}>
          Made with <a href="/" style={{ color: '#4f46e5' }}>StoryBook</a> · No account needed
        </p>
      </div>
    </div>
  );
}

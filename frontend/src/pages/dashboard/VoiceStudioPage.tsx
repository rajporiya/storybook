import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, formatDate, uploadMedia, type VoiceNote } from '../../dashboard/api';
import { streamAi } from '../../dashboard/ai';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, PageHeader, Spinner } from '../../dashboard/components';
import { VoicePlayer } from '../../dashboard/VoicePlayer';
import { VoiceRecorder, type RecordedVoice } from '../../dashboard/VoiceRecorder';
import { MessageIcon, PlusIcon, SparkleIcon, TrashIcon } from '../../dashboard/icons';

type VersionKey = 'transcript' | 'polished' | 'narrative';

type LovedOneOption = { id: string; name: string; relationship?: string };
type QuestionOption = { id: string; prompt: string };

const VERSION_LABELS: Record<VersionKey, string> = {
  transcript: 'Transcript',
  polished: 'Polished story',
  narrative: 'Narrative story',
};

export function VoiceStudioPage() {
  const { toast, dataVersion } = useDashboard();
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');

  const [recorded, setRecorded] = useState<RecordedVoice | null>(null);
  const [uploadedAudio, setUploadedAudio] = useState<{ url: string; durationSec: number } | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftTranscript, setDraftTranscript] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [prepNote, setPrepNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [activeKey, setActiveKey] = useState<VersionKey>('transcript');
  const [editorText, setEditorText] = useState('');
  const [generating, setGenerating] = useState<VersionKey | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryBusy, setMemoryBusy] = useState(false);

  const [attachType, setAttachType] = useState<'lovedOne' | 'question'>('lovedOne');
  const [attachId, setAttachId] = useState('');
  const [lovedOnes, setLovedOnes] = useState<LovedOneOption[]>([]);
  const [questions, setQuestions] = useState<QuestionOption[]>([]);
  const [attachBusy, setAttachBusy] = useState(false);
  const streamRef = useRef<AbortController | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const payload = await api<{ voiceNotes: VoiceNote[] }>('/family/voice-notes');
        setNotes(payload.voiceNotes);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not load your voice notes');
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  useEffect(() => {
    Promise.all([
      api<{ lovedOnes: LovedOneOption[] }>('/family/loved-ones').catch(() => ({ lovedOnes: [] })),
      api<{ questions: QuestionOption[] }>('/family/questions').catch(() => ({ questions: [] })),
    ]).then(([loved, q]) => {
      setLovedOnes(loved.lovedOnes ?? []);
      setQuestions(q.questions ?? []);
    });
  }, []);

  useEffect(() => () => streamRef.current?.abort(), []);

  const selected = useMemo(() => notes.find((note) => note.id === selectedId) ?? null, [notes, selectedId]);

  useEffect(() => {
    if (!selected) return;
    const version = selected.versions.find((item) => item.key === activeKey);
    setEditorText(version?.text ?? (activeKey === 'transcript' ? selected.transcript : ''));
    setMemoryTitle(selected.title || '');
    setError('');
  }, [selected, activeKey]);

  const previewUrl = useMemo(() => (recorded ? URL.createObjectURL(recorded.blob) : ''), [recorded]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const handleRecorded = async (next: RecordedVoice) => {
    setError('');
    setRecorded(next);
    setDraftTranscript('');
    setDraftTitle(`Voice note · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`);
    setUploadedAudio(null);
    setPreparing(true);
    setPrepNote('Uploading your recording…');
    try {
      const uploaded = await uploadMedia({
        dataUrl: next.dataUrl,
        filename: `voice-note-${Date.now()}.webm`,
        kind: 'audio',
        durationSec: next.durationSec,
      });
      setUploadedAudio({ url: uploaded.url, durationSec: next.durationSec });
      setPrepNote('Listening and writing a transcript…');
      try {
        const transcribed = await api<{ transcript: string }>('/ai/transcribe', {
          method: 'POST',
          body: JSON.stringify({ audioUrl: uploaded.url, mimeType: next.mimeType }),
        });
        setDraftTranscript(transcribed.transcript);
        setPreparing(false);
        setPrepNote('');
      } catch (err) {
        setPreparing(false);
        setPrepNote('');
        setError(
          err instanceof Error
            ? `${err.message} You can type what you said below and still save the recording.`
            : 'Transcription is unavailable — type what you said below.',
        );
      }
    } catch (err) {
      setPreparing(false);
      setPrepNote('');
      setError(err instanceof Error ? err.message : 'Could not upload that recording');
    }
  };

  const discardRecording = () => {
    setRecorded(null);
    setUploadedAudio(null);
    setDraftTranscript('');
    setError('');
    setPrepNote('');
  };

  const saveRecording = async () => {
    if (!uploadedAudio || saving) return;
    setSaving(true);
    setError('');
    try {
      const payload = await api<{ voiceNote: VoiceNote }>('/family/voice-notes', {
        method: 'POST',
        body: JSON.stringify({
          title: draftTitle.trim() || 'Voice note',
          audio: uploadedAudio.url,
          durationSec: uploadedAudio.durationSec,
          transcript: draftTranscript.trim(),
          mimeType: recorded?.mimeType,
        }),
      });
      setNotes((current) => [payload.voiceNote, ...current]);
      setSelectedId(payload.voiceNote.id);
      setActiveKey('transcript');
      discardRecording();
      toast('Voice note saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that voice note');
    } finally {
      setSaving(false);
    }
  };

  const patchNote = async (id: string, body: Record<string, unknown>) => {
    const payload = await api<{ voiceNote: VoiceNote }>(`/family/voice-notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    setNotes((current) => current.map((note) => (note.id === id ? payload.voiceNote : note)));
    return payload.voiceNote;
  };

  const saveVersion = async () => {
    if (!selected || saveBusy) return;
    setSaveBusy(true);
    setError('');
    try {
      const text = editorText.trim();
      if (activeKey === 'transcript') {
        await patchNote(selected.id, { transcript: text });
      } else {
        await patchNote(selected.id, { version: { key: activeKey, text, ai: true } });
      }
      toast(`${VERSION_LABELS[activeKey]} saved`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that version');
    } finally {
      setSaveBusy(false);
    }
  };

  const generateStory = async (style: 'polished' | 'narrative') => {
    if (!selected || generating) return;
    const source = (selected.transcript || '').trim();
    if (!source) {
      setError('Transcribe or type what was said first, then ask for a story.');
      return;
    }
    streamRef.current?.abort();
    const controller = new AbortController();
    streamRef.current = controller;
    setError('');
    setGenerating(style);
    let text = '';
    try {
      await streamAi(
        '/story',
        { transcript: source, style, title: selected.title },
        {
          onDelta: (chunk) => {
            text += chunk;
            setActiveKey(style);
            setEditorText(text.slice(0, 12000));
          },
        },
        controller.signal,
      );
      if (!text.trim()) throw new Error('The assistant did not return a story. Please try again.');
      await patchNote(selected.id, { version: { key: style, text: text.trim(), ai: true } });
      toast(`${VERSION_LABELS[style]} ready`);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Could not write that story');
    } finally {
      setGenerating(null);
      if (streamRef.current === controller) streamRef.current = null;
    }
  };

  const saveAsMemory = async () => {
    if (!selected || memoryBusy) return;
    const body = (editorText.trim() || selected.transcript.trim());
    if (!body) {
      setError('Add a transcript or story first.');
      return;
    }
    setMemoryBusy(true);
    setError('');
    try {
      await api('/family/memories', {
        method: 'POST',
        body: JSON.stringify({
          title: (memoryTitle.trim() || selected.title || 'A voice memory').slice(0, 120),
          body: body.slice(0, 5000),
          photos: [],
          voiceNoteId: selected.id,
        }),
      });
      const refreshed = await api<{ voiceNotes: VoiceNote[] }>('/family/voice-notes');
      setNotes(refreshed.voiceNotes);
      toast('Saved as a memory with the recording attached');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that memory');
    } finally {
      setMemoryBusy(false);
    }
  };

  const attach = async () => {
    if (!selected || !attachId || attachBusy) return;
    setAttachBusy(true);
    setError('');
    try {
      await patchNote(selected.id, { linkedType: attachType, linkedId: attachId });
      toast(`Attached to ${attachType === 'lovedOne' ? 'loved one' : 'question'}`);
      setAttachId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach that voice note');
    } finally {
      setAttachBusy(false);
    }
  };

  const remove = async (note: VoiceNote) => {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    try {
      await api(`/family/voice-notes/${note.id}`, { method: 'DELETE' });
      setNotes((current) => current.filter((item) => item.id !== note.id));
      if (selectedId === note.id) setSelectedId('');
      toast('Voice note deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that voice note');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((note) =>
      `${note.title} ${note.transcript} ${note.versions.map((version) => version.text).join(' ')}`.toLowerCase().includes(q),
    );
  }, [notes, query]);

  const attachedLabel = (note: VoiceNote) => {
    if (note.linkedType === 'memory') return 'Attached to a memory';
    if (note.linkedType === 'none') return 'Not attached yet';
    return `Linked to ${note.linkedType}`;
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="AI Voice Story Studio"
        title="Talk. We’ll shape it into a story."
        description="Record a memory in your own voice. We transcribe it, then help you turn it into a polished or narrative story — and keep the audio forever."
      />

      <div className="feat-studio">
        <div className="feat-studio-main">
          <section className="feat-card feat-stack">
            <div>
              <span className="feat-eyebrow"><MessageIcon size={14} /> New recording</span>
              <h2>Record a voice memory</h2>
              <p className="feat-muted">A sentence or five minutes — both work. The recording stays in your family library, and the words become searchable.</p>
            </div>

            {!recorded ? (
              <VoiceRecorder onRecorded={(next) => void handleRecorded(next)} onError={setError} disabled={preparing} />
            ) : (
              <div className="feat-stack">
                <audio className="feat-preview-audio" controls src={previewUrl} />
                {preparing ? (
                  <p className="feat-muted">{prepNote || 'Preparing…'}</p>
                ) : (
                  <>
                    <label className="feat-label">
                      Title
                      <input className="feat-input" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} maxLength={160} />
                    </label>
                    <label className="feat-label">
                      Transcript {draftTranscript ? <span className="feat-chip is-green">AI transcript — edit freely</span> : null}
                      <textarea
                        className="feat-textarea"
                        rows={6}
                        value={draftTranscript}
                        onChange={(event) => setDraftTranscript(event.target.value)}
                        placeholder="What was said will appear here. You can also type it yourself."
                      />
                    </label>
                    <div className="feat-row">
                      <button type="button" className="feat-btn feat-btn-primary" onClick={() => void saveRecording()} disabled={saving || !uploadedAudio}>
                        {saving ? 'Saving…' : 'Save voice note'}
                      </button>
                      <button type="button" className="feat-btn feat-btn-ghost" onClick={discardRecording}>
                        Discard
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {error ? <p className="feat-error" role="alert">{error}</p> : null}
          </section>

          {selected ? (
            <section className="feat-card feat-stack">
              <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="feat-eyebrow"><SparkleIcon size={14} /> Voice Studio</span>
                  <h2>{selected.title}</h2>
                  <p className="feat-muted">Recorded {formatDate(selected.createdAt)} · {selected.ownerName} · {attachedLabel(selected)}</p>
                </div>
                <button type="button" className="feat-btn feat-btn-danger feat-btn-sm" onClick={() => void remove(selected)}>
                  <TrashIcon size={14} /> Delete
                </button>
              </div>

              <VoicePlayer voice={{ audio: selected.audio, transcript: selected.transcript }} showTranscriptByDefault />

              <div className="feat-tabs" role="tablist" aria-label="Story versions">
                {(['transcript', 'polished', 'narrative'] as VersionKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeKey === key}
                    className={activeKey === key ? 'is-active' : ''}
                    onClick={() => setActiveKey(key)}
                  >
                    {VERSION_LABELS[key]}
                    {selected.versions.some((version) => version.key === key && version.text) || (key === 'transcript' && selected.transcript) ? ' ✓' : ''}
                  </button>
                ))}
              </div>

              <textarea
                className="feat-textarea"
                rows={9}
                value={editorText}
                onChange={(event) => setEditorText(event.target.value)}
                readOnly={Boolean(generating)}
                placeholder={
                  activeKey === 'transcript'
                    ? 'The spoken words appear here. You can fix names and details.'
                    : 'Use the AI buttons below to draft this version, then edit it until it sounds like you.'
                }
              />

              <div className="feat-row">
                <button type="button" className="feat-btn feat-btn-primary" onClick={() => void saveVersion()} disabled={saveBusy || Boolean(generating)}>
                  {saveBusy ? 'Saving…' : `Save ${VERSION_LABELS[activeKey].toLowerCase()}`}
                </button>
                {activeKey === 'polished' ? (
                  <button type="button" className="feat-btn" onClick={() => void generateStory('polished')} disabled={Boolean(generating)}>
                    <SparkleIcon size={14} /> {generating === 'polished' ? 'Polishing…' : 'Regenerate polished'}
                  </button>
                ) : null}
                {activeKey === 'narrative' ? (
                  <button type="button" className="feat-btn" onClick={() => void generateStory('narrative')} disabled={Boolean(generating)}>
                    <SparkleIcon size={14} /> {generating === 'narrative' ? 'Writing…' : 'Regenerate narrative'}
                  </button>
                ) : null}
              </div>

              <hr className="feat-divider" />

              <div className="feat-row">
                <button type="button" className="feat-btn feat-btn-pink" onClick={() => void generateStory('polished')} disabled={Boolean(generating)}>
                  <SparkleIcon size={15} /> {generating === 'polished' ? 'Polishing…' : 'Polish into a story'}
                </button>
                <button type="button" className="feat-btn" onClick={() => void generateStory('narrative')} disabled={Boolean(generating)}>
                  <SparkleIcon size={15} /> {generating === 'narrative' ? 'Writing…' : 'Write a narrative story'}
                </button>
              </div>

              <div className="feat-version-box feat-stack">
                <strong>Save as a family memory</strong>
                <p className="feat-muted">The memory will show the recording and transcript beside the story — and it’s searchable by everyone.</p>
                <label className="feat-label">
                  Memory title
                  <input className="feat-input" value={memoryTitle} onChange={(event) => setMemoryTitle(event.target.value)} maxLength={120} />
                </label>
                <div className="feat-row">
                  <button type="button" className="feat-btn feat-btn-primary" onClick={() => void saveAsMemory()} disabled={memoryBusy}>
                    <PlusIcon size={15} /> {memoryBusy ? 'Saving…' : 'Save as memory with audio'}
                  </button>
                </div>
              </div>

              <div className="feat-version-box feat-stack">
                <strong>Attach to someone or a question</strong>
                <div className="feat-row">
                  <select className="feat-select" value={attachType} onChange={(event) => { setAttachType(event.target.value as 'lovedOne' | 'question'); setAttachId(''); }} style={{ maxWidth: 170 }}>
                    <option value="lovedOne">Loved one</option>
                    <option value="question">Family question</option>
                  </select>
                  <select className="feat-select" value={attachId} onChange={(event) => setAttachId(event.target.value)} style={{ flex: 1, minWidth: 180 }}>
                    <option value="">Choose…</option>
                    {attachType === 'lovedOne'
                      ? lovedOnes.map((person) => (
                          <option key={person.id} value={person.id}>{person.name}{person.relationship ? ` · ${person.relationship}` : ''}</option>
                        ))
                      : questions.map((question) => (
                          <option key={question.id} value={question.id}>{question.prompt.slice(0, 80)}</option>
                        ))}
                  </select>
                  <button type="button" className="feat-btn" onClick={() => void attach()} disabled={!attachId || attachBusy}>
                    {attachBusy ? 'Attaching…' : 'Attach'}
                  </button>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="feat-card feat-stack">
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <div>
              <span className="feat-eyebrow">Family voice notes</span>
              <h2 style={{ marginBottom: 0 }}>{notes.length} {notes.length === 1 ? 'recording' : 'recordings'}</h2>
            </div>
          </div>
          <input
            className="feat-input"
            placeholder="Search inside transcripts…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search transcripts"
          />
          {loading ? (
            <Spinner label="Opening the voice shelf…" />
          ) : filtered.length ? (
            <div className="feat-stack">
              {filtered.map((note) => (
                <article
                  key={note.id}
                  className={`feat-card feat-note-card${selectedId === note.id ? ' is-selected' : ''}`}
                  style={{ padding: 16, cursor: 'pointer' }}
                  onClick={() => { setSelectedId(note.id); setActiveKey('transcript'); }}
                >
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <strong>{note.title}</strong>
                    <span className="feat-chip is-slate">{note.durationSec ? `${Math.max(1, Math.round(note.durationSec))}s` : 'voice'}</span>
                  </div>
                  <p className="feat-muted" style={{ margin: 0 }}>
                    {note.ownerName} · {formatDate(note.createdAt)} · {attachedLabel(note)}
                  </p>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155', lineHeight: 1.55 }}>
                    {(note.transcript || note.versions.find((version) => version.text)?.text || 'No transcript yet').slice(0, 140)}
                    {note.transcript.length > 140 ? '…' : ''}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<MessageIcon size={24} />}
              title={query ? 'No recordings match that search' : 'No voice notes yet'}
              text={query ? 'Try another name, word or place.' : 'Record your first memory above — a grandparent’s voice is worth keeping.'}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { api, type Memory } from './api';
import { Field, Modal, PhotoPicker } from './components';
import { SparkleIcon } from './icons';
import type { ComposerPrefill } from './context';

const writingPrompts = [
  'Where were you? What could you see, hear and smell?',
  'Who else was there, and what do you remember them doing?',
  'What do you want someone to know about this today?',
];

export function MemoryComposer({
  open,
  prefill,
  onClose,
  onSaved,
}: {
  open: boolean;
  prefill: ComposerPrefill;
  onClose: () => void;
  onSaved: (memory: Memory) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [assistOpen, setAssistOpen] = useState(false);
  const assistEnabled = window.localStorage.getItem('storybook.assist') !== 'false';

  useEffect(() => {
    if (!open) return;
    setTitle(prefill.title ?? '');
    setBody('');
    setPhotos([]);
    setError('');
    setBusy(false);
  }, [open, prefill.title, prefill.question]);

  const isQuestion = Boolean(prefill.question);
  const canSave = body.trim().length > 0 && (isQuestion || title.trim().length > 0) && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError('');
    try {
      const payload = await api<{ memory: Memory }>('/family/memories', {
        method: 'POST',
        body: JSON.stringify({
          title: isQuestion ? prefill.question : title.trim(),
          body: body.trim(),
          photos,
          ...(isQuestion ? { question: prefill.question } : {}),
        }),
      });
      onSaved(payload.memory);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your memory');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isQuestion ? 'Answer the question' : 'Add a memory'}
      subtitle={isQuestion ? 'Your answer becomes a memory the whole family can read.' : 'A moment, a story, a few words. It only takes a minute.'}
      wide
      footer={
        <div className="dash-modal-actions">
          <button type="button" className="dash-button dash-button-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="memory-composer" className="dash-button dash-button-primary" disabled={!canSave}>
            {busy ? 'Saving…' : 'Save memory'}
          </button>
        </div>
      }
    >
      <form id="memory-composer" className="dash-form" onSubmit={submit}>
        {isQuestion ? (
          <div className="dash-question-prefill">
            <span className="dash-question-prefill-icon"><SparkleIcon size={18} /></span>
            <div>
              <span className="dash-question-prefill-label">In response to</span>
              <p>{prefill.question}</p>
            </div>
          </div>
        ) : (
          <Field label="Title">
            <input
              className="dash-input"
              value={title}
              maxLength={120}
              placeholder="e.g. The flute at the Yamuna"
              onChange={(event) => setTitle(event.target.value)}
              autoFocus
            />
          </Field>
        )}

        <Field label={isQuestion ? 'Your answer' : 'Your memory'} hint={isQuestion ? undefined : 'What happened? Who was there? How did it feel?'}>
          <textarea
            className="dash-textarea"
            value={body}
            maxLength={5000}
            rows={isQuestion ? 6 : 5}
            placeholder={isQuestion ? 'Type your answer, or write it the way you would say it out loud…' : 'Write a few sentences about this memory…'}
            onChange={(event) => setBody(event.target.value)}
            autoFocus={isQuestion}
          />
        </Field>

        {assistEnabled ? (
          <div className="dash-assist">
            <button type="button" className="dash-assist-toggle" onClick={() => setAssistOpen((value) => !value)} aria-expanded={assistOpen}>
              <SparkleIcon size={15} />
              {assistOpen ? 'Hide writing help' : 'Need a hand?'}
            </button>
            {assistOpen ? (
              <div className="dash-assist-prompts">
                <p>A prompt you can answer in your own words. Nothing is added until you choose it.</p>
                {writingPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setBody((value) => `${value}${value.trim() ? '\n\n' : ''}${prompt}\n`);
                      setAssistOpen(false);
                    }}
                  >
                    <span className="dash-dot dash-dot-pink" />
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <Field label="Photos" optional>
          <PhotoPicker photos={photos} onChange={setPhotos} max={10} label="Add photos to this memory" />
        </Field>

        {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
      </form>
    </Modal>
  );
}

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type Memory } from './api';
import { streamAi } from './ai';
import { Field, Modal, PhotoPicker } from './components';
import { QuestionIcon, SparkleIcon } from './icons';
import type { ComposerPrefill } from './context';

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
  const [aiQuestions, setAiQuestions] = useState<string[]>([]);
  const [polishBusy, setPolishBusy] = useState(false);
  const [questionsBusy, setQuestionsBusy] = useState(false);
  const [assistError, setAssistError] = useState('');
  const [polishedFrom, setPolishedFrom] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'family' | 'private'>('family');
  const polishController = useRef<AbortController | null>(null);
  const assistEnabled = window.localStorage.getItem('storybook.assist') !== 'false';

  useEffect(() => {
    if (!open) {
      const controller = polishController.current;
      polishController.current = null;
      controller?.abort();
      return;
    }
    polishController.current?.abort();
    setTitle(prefill.title ?? '');
    setBody(prefill.body ?? '');
    setVisibility('family');
    setPhotos([]);
    setError('');
    setBusy(false);
    setAiQuestions([]);
    setAssistError('');
    setPolishBusy(false);
    setQuestionsBusy(false);
    setPolishedFrom(null);
  }, [open, prefill.title, prefill.question, prefill.body]);

  useEffect(
    () => () => {
      polishController.current?.abort();
    },
    [],
  );

  const isQuestion = Boolean(prefill.question);
  const canSave =
    body.trim().length > 0 &&
    (isQuestion || title.trim().length > 0) &&
    !busy &&
    !polishBusy &&
    !questionsBusy;

  const close = useCallback(() => {
    const controller = polishController.current;
    polishController.current = null;
    controller?.abort();
    onClose();
  }, [onClose]);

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
          visibility,
          ...(isQuestion ? { question: prefill.question } : {}),
        }),
      });
      onSaved(payload.memory);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your memory');
    } finally {
      setBusy(false);
    }
  };

  const improve = async () => {
    if (!body.trim() || polishBusy || polishController.current) return;
    setAssistError('');
    setAiQuestions([]);
    setPolishBusy(true);
    const original = body;
    const controller = new AbortController();
    polishController.current = controller;
    let streamed = '';
    let started = false;

    try {
      await streamAi(
        '/polish',
        {
          text: original,
          ...(title.trim() && !isQuestion ? { title: title.trim() } : {}),
          ...(isQuestion ? { question: prefill.question } : {}),
        },
        {
          onDelta: (chunk) => {
            if (!started) {
              started = true;
              setBody('');
            }
            streamed += chunk;
            setBody(streamed.slice(0, 5000));
          },
        },
        controller.signal,
      );
      if (!streamed.trim()) throw new Error('The assistant did not return a rewrite.');
      setPolishedFrom(original);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setBody(original);
      setAssistError(err instanceof Error ? err.message : 'Could not improve that memory');
    } finally {
      setPolishBusy(false);
      if (polishController.current === controller) polishController.current = null;
    }
  };

  const askMore = async () => {
    if (!body.trim() || questionsBusy) return;
    setAssistError('');
    setQuestionsBusy(true);
    try {
      const payload = await api<{ questions: string[] }>('/ai/questions', {
        method: 'POST',
        body: JSON.stringify({
          body: body.trim(),
          ...(title.trim() && !isQuestion ? { title: title.trim() } : {}),
        }),
      });
      setAiQuestions(payload.questions);
    } catch (err) {
      setAssistError(err instanceof Error ? err.message : 'Could not think of follow-up questions');
    } finally {
      setQuestionsBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={isQuestion ? 'Answer the question' : 'Add a memory'}
      subtitle={isQuestion ? 'Your answer becomes a memory the whole family can read.' : 'A moment, a story, a few words. It only takes a minute.'}
      wide
      footer={
        <div className="dash-modal-actions">
          <button type="button" className="dash-button dash-button-ghost" onClick={close}>
            Cancel
          </button>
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
            readOnly={polishBusy}
            placeholder={isQuestion ? 'Type your answer, or write it the way you would say it out loud…' : 'Write a few sentences about this memory…'}
            onChange={(event) => {
              setBody(event.target.value);
              setPolishedFrom(null);
            }}
            autoFocus={isQuestion}
          />
        </Field>

        {assistEnabled ? (
          <div className="dash-ai">
            <div className="dash-ai-bar">
              <button
                type="button"
                className="dash-ai-button"
                onClick={() => void improve()}
                disabled={!body.trim() || polishBusy || questionsBusy || busy}
                aria-busy={polishBusy}
              >
                <SparkleIcon size={15} />
                {polishBusy ? 'Improving…' : 'Improve'}
              </button>
              <button
                type="button"
                className="dash-ai-button"
                onClick={() => void askMore()}
                disabled={!body.trim() || questionsBusy || polishBusy || busy}
                aria-busy={questionsBusy}
              >
                <QuestionIcon size={15} />
                {questionsBusy ? 'Thinking…' : 'Ask me more'}
              </button>
              {polishedFrom ? (
                <button
                  type="button"
                  className="dash-ai-undo"
                  onClick={() => {
                    if (polishedFrom) setBody(polishedFrom);
                    setPolishedFrom(null);
                  }}
                >
                  Restore my words
                </button>
              ) : null}
            </div>

            <p className="dash-ai-note">
              The assistant polishes wording and suggests follow-ups. Your facts stay yours — review before saving.
            </p>

            {aiQuestions.length ? (
              <div className="dash-ai-questions">
                <p>Tap a question to add it, then answer in your own words.</p>
                {aiQuestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setBody((value) => `${value}${value.trim() ? '\n\n' : ''}${prompt}\n`);
                      setAiQuestions([]);
                    }}
                  >
                    <span className="dash-dot dash-dot-blue" />
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}

            {assistError ? <p className="dash-form-error" role="alert">{assistError}</p> : null}
          </div>
        ) : null}

        <Field label="Photos" optional>
          <PhotoPicker photos={photos} onChange={setPhotos} max={10} label="Add photos to this memory" />
        </Field>

        <Field label="Who can see this?" hint="Private memories are visible only to you until you choose to share them.">
          <div className="dash-segmented" role="tablist" aria-label="Memory visibility">
            <button type="button" role="tab" aria-selected={visibility === 'family'} className={visibility === 'family' ? 'is-active' : ''} onClick={() => setVisibility('family')}>
              Whole family
            </button>
            <button type="button" role="tab" aria-selected={visibility === 'private'} className={visibility === 'private' ? 'is-active' : ''} onClick={() => setVisibility('private')}>
              Only me (private)
            </button>
          </div>
        </Field>

        {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
      </form>
    </Modal>
  );
}

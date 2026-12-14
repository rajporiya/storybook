import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, relativeTime, type FamilyQuestion, type QuestionChapter } from '../../dashboard/api';
import { streamAi } from '../../dashboard/ai';
import { useDashboard } from '../../dashboard/context';
import { Avatar, Field, Modal, PageHeader, Spinner } from '../../dashboard/components';
import { ArrowRightIcon, CheckIcon, PlusIcon, QuestionIcon, SparkleIcon, TrashIcon, UsersIcon } from '../../dashboard/icons';

type Tab = 'bank' | 'asked';

export function QuestionsPage() {
  const { overview, refresh, openComposer, toast, dataVersion } = useDashboard();
  const [tab, setTab] = useState<Tab>('bank');
  const [chapters, setChapters] = useState<QuestionChapter[]>([]);
  const [asked, setAsked] = useState<FamilyQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChapter, setActiveChapter] = useState(0);
  const [askOpen, setAskOpen] = useState(false);
  const [askPrompt, setAskPrompt] = useState('');
  const [askChapter, setAskChapter] = useState('Growing Up');
  const [askTo, setAskTo] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [answering, setAnswering] = useState<FamilyQuestion | null>(null);
  const [bankAnswer, setBankAnswer] = useState<{ prompt: string; chapter: string } | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [answerBusy, setAnswerBusy] = useState(false);
  const [questionOffset, setQuestionOffset] = useState(0);
  const [today, setToday] = useState(overview?.question ?? null);
  const [todayBusy, setTodayBusy] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [summaryMeta, setSummaryMeta] = useState<{ count: number; chapter: string } | null>(null);
  const summaryController = useRef<AbortController | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api<{ chapters: QuestionChapter[] }>('/family/questions/bank'),
      api<{ questions: FamilyQuestion[] }>('/family/questions'),
    ])
      .then(([bank, list]) => {
        setChapters(bank.chapters);
        setAsked(list.questions);
      })
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load the questions'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  useEffect(() => {
    setToday(overview?.question ?? null);
  }, [overview?.question]);

  useEffect(
    () => () => {
      summaryController.current?.abort();
    },
    [],
  );

  const currentChapter = chapters[activeChapter];
  const answeredCount = useMemo(() => asked.filter((question) => question.answer).length, [asked]);

  const openAsk = (prompt: string, chapter: string) => {
    setAskPrompt(prompt);
    setAskChapter(chapter);
    setAskTo(overview?.members.find((member) => member.id !== overview.me.id)?.name ?? '');
    setCustomTo('');
    setError('');
    setAskOpen(true);
  };

  const sendQuestion = async (event: FormEvent) => {
    event.preventDefault();
    if (!askPrompt.trim()) {
      setError('Write the question first');
      return;
    }
    setBusy(true);
    setError('');
    const recipient = askTo === '__custom' ? customTo.trim() : askTo.trim();
    try {
      const payload = await api<{ question: FamilyQuestion }>('/family/questions', {
        method: 'POST',
        body: JSON.stringify({ prompt: askPrompt.trim(), chapter: askChapter, askedTo: recipient }),
      });
      setAsked((current) => [payload.question, ...current]);
      setAskOpen(false);
      setTab('asked');
      toast(recipient ? `Question sent to ${recipient}` : 'Question added to the family');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send that question');
    } finally {
      setBusy(false);
    }
  };

  const saveAnswer = async (event: FormEvent) => {
    event.preventDefault();
    if (!answerText.trim()) return;
    setAnswerBusy(true);
    setError('');
    try {
      if (answering) {
        const payload = await api<{ question: FamilyQuestion }>(`/family/questions/${answering.id}/answer`, {
          method: 'POST',
          body: JSON.stringify({ answer: answerText.trim() }),
        });
        setAsked((current) => current.map((entry) => (entry.id === payload.question.id ? payload.question : entry)));
        toast('Your answer is saved as a memory');
      } else if (bankAnswer) {
        const created = await api<{ question: FamilyQuestion }>('/family/questions', {
          method: 'POST',
          body: JSON.stringify({ prompt: bankAnswer.prompt, chapter: bankAnswer.chapter, askedTo: overview?.me.name ?? '' }),
        });
        const payload = await api<{ question: FamilyQuestion }>(`/family/questions/${created.question.id}/answer`, {
          method: 'POST',
          body: JSON.stringify({ answer: answerText.trim() }),
        });
        setAsked((current) => [payload.question, ...current]);
        toast('Your answer is saved as a memory');
      }
      setAnswering(null);
      setBankAnswer(null);
      setAnswerText('');
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that answer');
    } finally {
      setAnswerBusy(false);
    }
  };

  const removeQuestion = async (question: FamilyQuestion) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      await api(`/family/questions/${question.id}`, { method: 'DELETE' });
      setAsked((current) => current.filter((entry) => entry.id !== question.id));
      toast('Question deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that question');
    }
  };

  const showAnotherToday = async () => {
    setTodayBusy(true);
    try {
      const payload = await api<{ prompt: string; chapter: string; answered: boolean }>(`/family/question-of-day?offset=${questionOffset + 1}`);
      setToday(payload);
      setQuestionOffset((value) => value + 1);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load another question');
    } finally {
      setTodayBusy(false);
    }
  };

  const openSummary = async () => {
    if (summaryBusy || summaryController.current) return;
    setSummaryOpen(true);
    setSummaryText('');
    setSummaryError('');
    setSummaryMeta(null);
    setSummaryBusy(true);
    const controller = new AbortController();
    summaryController.current = controller;

    try {
      await streamAi(
        '/chapter-summary',
        {},
        {
          onStart: (data) =>
            setSummaryMeta({
              count: typeof data.count === 'number' ? data.count : 0,
              chapter: typeof data.chapter === 'string' ? data.chapter : '',
            }),
          onDelta: (chunk) => setSummaryText((value) => value + chunk),
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as { name?: string }).name !== 'AbortError') {
        setSummaryError(err instanceof Error ? err.message : 'Could not write that chapter');
      }
    } finally {
      setSummaryBusy(false);
      if (summaryController.current === controller) summaryController.current = null;
    }
  };

  const closeSummary = useCallback(() => {
    const controller = summaryController.current;
    summaryController.current = null;
    controller?.abort();
    setSummaryOpen(false);
  }, []);

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Questions"
        description="Forty-six questions in ten chapters. Send one to a relative, or answer one yourself; every answer becomes a memory."
        actions={
          <>
            <button
              type="button"
              className="dash-button dash-button-ghost"
              onClick={() => void openSummary()}
              disabled={!answeredCount || summaryBusy}
            >
              <SparkleIcon size={16} />
              {summaryBusy ? 'Reading answers…' : 'Summarize answers'}
            </button>
            <button type="button" className="dash-button dash-button-primary" onClick={() => openAsk('', 'Only You Would Know')}>
              <PlusIcon size={17} />
              Ask a question
            </button>
          </>
        }
      />

      {today ? (
        <section className="questions-today">
          <div className="questions-today-copy">
            <span className="family-question-label"><span className="dash-dot dash-dot-mint" />A question for you · {today.chapter}</span>
            <h2>{today.prompt}</h2>
            <div className="questions-today-actions">
              <button type="button" className="family-answer-button" onClick={() => openComposer({ question: today.prompt })}>
                <span>Answer</span>
                <span className="family-answer-tile"><ArrowRightIcon size={18} /></span>
              </button>
              <button type="button" className="family-question-secondary" onClick={() => void showAnotherToday()} disabled={todayBusy}>
                {todayBusy ? 'Finding one…' : 'Show another'}
              </button>
              {today.answered ? <span className="family-answered-pill"><CheckIcon size={14} /> Answered</span> : null}
            </div>
          </div>
          <span className="questions-today-spark" aria-hidden="true"><SparkleIcon size={34} /></span>
        </section>
      ) : null}

      <div className="dash-toolbar">
        <div className="dash-segmented" role="tablist" aria-label="Questions view">
          <button type="button" role="tab" aria-selected={tab === 'bank'} className={tab === 'bank' ? 'is-active' : ''} onClick={() => setTab('bank')}>
            Question bank
          </button>
          <button type="button" role="tab" aria-selected={tab === 'asked'} className={tab === 'asked' ? 'is-active' : ''} onClick={() => setTab('asked')}>
            Asked <span className="dash-tab-count">{asked.length}</span>
          </button>
        </div>
        {tab === 'asked' ? (
          <span className="dash-toolbar-note">{answeredCount} answered · answers become memories</span>
        ) : (
          <button type="button" className="dash-button dash-button-ghost" onClick={() => openAsk('', 'Only You Would Know')}>
            <PlusIcon size={16} />
            Write your own
          </button>
        )}
      </div>

      {loading ? (
        <Spinner label="Opening the question bank…" />
      ) : tab === 'bank' ? (
        <div className="question-bank">
          <aside className="question-chapters" aria-label="Question chapters">
            {chapters.map((chapter, index) => (
              <button
                key={chapter.chapter}
                type="button"
                className={`question-chapter${activeChapter === index ? ' is-active' : ''}`}
                onClick={() => setActiveChapter(index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {chapter.chapter}
                <small>{chapter.questions.length}</small>
              </button>
            ))}
          </aside>
          <section className="question-list-panel">
            <div className="question-list-head">
              <div>
                <span className="dash-eyebrow"><span className="dash-dot dash-dot-blue" />Chapter {String(activeChapter + 1).padStart(2, '0')}</span>
                <h2>{currentChapter?.chapter}</h2>
                <p>Pick a question to send, or answer it yourself. A small answer, one at a time, becomes a life story.</p>
              </div>
              <span className="dash-pill dash-pill-soft">{currentChapter?.questions.length} questions</span>
            </div>
            <div className="question-list">
              {currentChapter?.questions.map((prompt) => (
                <article className="question-row" key={prompt}>
                  <span className="question-row-mark"><QuestionIcon size={16} /></span>
                  <p>{prompt}</p>
                  <div className="question-row-actions">
                    <button type="button" className="dash-text-button" onClick={() => openAsk(prompt, currentChapter.chapter)}>
                      <UsersIcon size={15} /> Ask someone
                    </button>
                    <button
                      type="button"
                      className="dash-button dash-button-ghost dash-button-small"
                      onClick={() => {
                        setBankAnswer({ prompt, chapter: currentChapter.chapter });
                        setAnswerText('');
                        setError('');
                      }}
                    >
                      Answer
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      ) : asked.length ? (
        <div className="asked-list">
          {asked.map((question) => (
            <article className={`asked-card${question.answer ? ' is-answered' : ''}`} key={question.id}>
              <div className="asked-card-head">
                <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />{question.chapter}</span>
                <span className={`dash-pill ${question.answer ? 'dash-pill-mint' : 'dash-pill-warm'}`}>
                  {question.answer ? 'Answered' : 'Waiting'}
                </span>
              </div>
              <h3>{question.prompt}</h3>
              <div className="asked-meta">
                {question.askedTo ? (
                  <span className="asked-to"><Avatar name={question.askedTo} size={26} /> Asked {question.askedTo}</span>
                ) : (
                  <span className="asked-to">Added to the family</span>
                )}
                <span>{relativeTime(question.createdAt)}</span>
                {question.mine ? (
                  <button type="button" className="dash-icon-button asked-delete" onClick={() => void removeQuestion(question)} aria-label="Delete question">
                    <TrashIcon size={15} />
                  </button>
                ) : null}
              </div>
              {question.answer ? (
                <div className="asked-answer">
                  <strong>{question.answeredByName} answered</strong>
                  <p>{question.answer}</p>
                </div>
              ) : (
                <button
                  type="button"
                  className="dash-button dash-button-ghost dash-button-small"
                  onClick={() => {
                    setAnswering(question);
                    setAnswerText('');
                    setError('');
                  }}
                >
                  Answer this question
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="questions-empty">
          <span className="questions-empty-icon"><QuestionIcon size={26} /></span>
          <h3>No questions sent yet</h3>
          <p>Pick a question from the bank and send it to someone in the family. Their answer comes back as a memory everyone can read.</p>
          <button type="button" className="dash-button dash-button-primary" onClick={() => setTab('bank')}>Browse the question bank</button>
        </div>
      )}

      <Modal
        open={askOpen}
        onClose={() => setAskOpen(false)}
        title="Ask someone a question"
        subtitle="They will see it waiting in their family, and their answer becomes a memory."
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setAskOpen(false)}>Cancel</button>
            <button type="submit" form="ask-question-form" className="dash-button dash-button-primary" disabled={busy}>
              {busy ? 'Sending…' : 'Send question'}
            </button>
          </div>
        }
      >
        <form id="ask-question-form" className="dash-form" onSubmit={sendQuestion}>
          <Field label="The question">
            <textarea className="dash-textarea" rows={3} value={askPrompt} onChange={(event) => setAskPrompt(event.target.value)} maxLength={400} placeholder="What would you like to ask?" autoFocus />
          </Field>
          <Field label="Ask" hint="Choose someone in the family, or type a name for a relative who has not joined yet.">
            <select className="dash-input" value={askTo} onChange={(event) => setAskTo(event.target.value)}>
              <option value="">The whole family</option>
              {overview?.members.filter((member) => member.id !== overview.me.id).map((member) => (
                <option key={member.id} value={member.name}>{member.name}</option>
              ))}
              <option value="__custom">Someone else…</option>
            </select>
          </Field>
          {askTo === '__custom' ? (
            <Field label="Their name">
              <input className="dash-input" value={customTo} onChange={(event) => setCustomTo(event.target.value)} placeholder="e.g. Aunt June" autoFocus />
            </Field>
          ) : null}
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(answering || bankAnswer)}
        onClose={() => {
          setAnswering(null);
          setBankAnswer(null);
        }}
        title="Answer the question"
        subtitle={answering?.askedTo ? `In answer to ${answering.askedTo}` : 'Your answer becomes a memory in the family feed.'}
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => { setAnswering(null); setBankAnswer(null); }}>Cancel</button>
            <button type="submit" form="answer-question-form" className="dash-button dash-button-primary" disabled={!answerText.trim() || answerBusy}>
              {answerBusy ? 'Saving…' : 'Save answer'}
            </button>
          </div>
        }
      >
        <form id="answer-question-form" className="dash-form" onSubmit={saveAnswer}>
          <div className="dash-question-prefill">
            <span className="dash-question-prefill-icon"><QuestionIcon size={18} /></span>
            <div>
              <span className="dash-question-prefill-label">The question</span>
              <p>{answering?.prompt ?? bankAnswer?.prompt}</p>
            </div>
          </div>
          <Field label="Your answer">
            <textarea className="dash-textarea" rows={6} value={answerText} onChange={(event) => setAnswerText(event.target.value)} placeholder="Write it the way you would say it…" autoFocus />
          </Field>
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>
      <Modal
        open={summaryOpen}
        onClose={closeSummary}
        title="A chapter of your family"
        subtitle={
          summaryMeta
            ? `${summaryMeta.count} ${summaryMeta.count === 1 ? 'answer' : 'answers'}${summaryMeta.chapter ? ` · ${summaryMeta.chapter}` : ''}`
            : 'Reading the answers your family has shared…'
        }
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={closeSummary}>
              Close
            </button>
          </div>
        }
      >
        <div className="dash-ai-summary" aria-live="polite">
          {summaryText.trim()
            ? summaryText
                .trim()
                .split(/\n{2,}/)
                .map((paragraph, index) => <p key={index}>{paragraph}</p>)
            : summaryBusy
              ? <p className="dash-ai-summary-wait">Gathering the threads…</p>
              : null}
          {summaryBusy && summaryText.trim() ? <span className="dash-ai-caret" aria-hidden="true" /> : null}
        </div>
        {summaryError ? <p className="dash-form-error" role="alert">{summaryError}</p> : null}
      </Modal>
    </div>
  );
}

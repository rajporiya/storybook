import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { api } from '../../dashboard/api';
import { streamAi } from '../../dashboard/ai';
import { useDashboard } from '../../dashboard/context';
import { PageHeader, Spinner } from '../../dashboard/components';
import { SearchIcon, SparkleIcon } from '../../dashboard/icons';

type ArchiveStatus = {
  provider: string | null;
  embeddingModel: string;
  indexed: number;
  byType: Record<string, number>;
  voiceNotes: number;
  semanticReady: boolean;
};

type Source = {
  index?: number;
  sourceType: string;
  sourceLabel: string;
  sourceId: string;
  title: string;
  text: string;
  href: string;
  photo?: string;
  score?: number;
};

const SUGGESTIONS = [
  'Grandma’s favourite festival memories',
  'What did my grandfather do for work?',
  'Which memories mention a favourite recipe or food?',
  'Stories about childhood holidays',
  'Advice the family wants to pass on',
];

export function ArchivePage() {
  const { toast } = useDashboard();
  const navigate = useNavigate();
  const [status, setStatus] = useState<ArchiveStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [mode, setMode] = useState<'ask' | 'search'>('ask');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [results, setResults] = useState<Source[]>([]);
  const [resultMode, setResultMode] = useState('');
  const [error, setError] = useState('');
  const [reindexing, setReindexing] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const payload = await api<ArchiveStatus>('/ai/archive/status');
      setStatus(payload);
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = async (event?: FormEvent, preset?: string) => {
    event?.preventDefault();
    const q = (preset ?? query).trim();
    if (!q || busy) return;
    if (preset) setQuery(preset);
    setError('');
    setAnswer('');
    setSources([]);
    setResults([]);
    setResultMode('');
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);

    try {
      if (mode === 'search') {
        const payload = await api<{ mode: string; results: Source[] }>('/ai/archive/search', {
          method: 'POST',
          body: JSON.stringify({ query: q }),
        });
        setResults(payload.results);
        setResultMode(payload.mode);
      } else {
        let streamed = '';
        await streamAi(
          '/archive/ask',
          { question: q },
          {
            onStart: (data) => {
              const incoming = (data.sources as Source[] | undefined) ?? [];
              setSources(incoming);
              setResultMode(String(data.mode ?? ''));
            },
            onDelta: (chunk) => {
              streamed += chunk;
              setAnswer(streamed);
            },
          },
          controller.signal,
        );
        if (streamed) {
          setSources((current) => {
            return current;
          });
        }
      }
    } catch (err) {
      if ((err as { name?: string }).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Could not search the family archive');
      }
    } finally {
      setBusy(false);
    }
  };

  const reindex = async () => {
    if (reindexing) return;
    setReindexing(true);
    setError('');
    try {
      const payload = await api<{ ok?: boolean; indexed: number; total: number; message: string }>('/ai/archive/reindex', { method: 'POST' });
      toast(payload.message || `Indexed ${payload.indexed} entries`);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rebuild the search index');
    } finally {
      setReindexing(false);
    }
  };

  const go = (href: string) => {
    void navigate({ to: href });
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="Ask my family archive"
        title="Every story, one question away."
        description="Search the whole family archive by meaning — memories, voice transcripts, answered questions, loved ones — and get answers with citations pointing to the exact source."
        actions={
          <button type="button" className="feat-btn" onClick={() => void reindex()} disabled={reindexing}>
            <SparkleIcon size={15} /> {reindexing ? 'Rebuilding index…' : 'Rebuild search index'}
          </button>
        }
      />

      {loadingStatus ? (
        <Spinner label="Checking the family archive…" />
      ) : (
        <div className="feat-stack">
          <section className="feat-card feat-stack">
            <div className="feat-row" style={{ justifyContent: 'space-between' }}>
              <div className="feat-tabs" role="tablist" aria-label="Archive mode">
                <button type="button" role="tab" aria-selected={mode === 'ask'} className={mode === 'ask' ? 'is-active' : ''} onClick={() => setMode('ask')}>
                  Ask the archivist
                </button>
                <button type="button" role="tab" aria-selected={mode === 'search'} className={mode === 'search' ? 'is-active' : ''} onClick={() => setMode('search')}>
                  Semantic search
                </button>
              </div>
              <div className="feat-row">
                {status?.semanticReady ? (
                  <span className="feat-chip is-green">Semantic index ready · {status.indexed} entries</span>
                ) : status?.provider ? (
                  <span className="feat-chip is-amber">{status.indexed ? `${status.indexed} indexed` : 'Index not built yet — click rebuild'}</span>
                ) : (
                  <span className="feat-chip is-amber">AI key not configured — keyword search only</span>
                )}
              </div>
            </div>

            <form className="feat-row" onSubmit={(event) => void run(event)}>
              <input
                className="feat-input"
                style={{ flex: '1 1 320px' }}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={mode === 'ask' ? 'Ask anything, e.g. “What was grandpa’s shop called?”' : 'Describe what you remember, e.g. “Diwali sweets in the old house”'}
                aria-label="Search the family archive"
              />
              <button type="submit" className="feat-btn feat-btn-primary" disabled={!query.trim() || busy}>
                <SearchIcon size={15} /> {busy ? (mode === 'ask' ? 'Reading…' : 'Searching…') : mode === 'ask' ? 'Ask' : 'Search'}
              </button>
            </form>

            <div className="feat-row">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="feat-chip is-slate"
                  style={{ border: 0, cursor: 'pointer' }}
                  onClick={() => void run(undefined, suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            {error ? <p className="feat-error" role="alert">{error}</p> : null}

            {mode === 'ask' && (busy || answer) ? (
              <div className="feat-answer">
                {answer || (busy ? 'Searching the archive…' : '')}
                {busy && answer ? <span className="feat-typing"> ▍</span> : null}
              </div>
            ) : null}

            {mode === 'ask' && sources.length ? (
              <div className="feat-stack">
                <span className="feat-eyebrow">Sources cited {resultMode ? `· ${resultMode} match` : ''}</span>
                <div className="feat-grid">
                  {sources.map((source, index) => (
                    <button key={`${source.sourceId}-${index}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go(source.href)}>
                      <span className="feat-source-index">{index + 1}</span>
                      <span>
                        <strong>{source.title}</strong>
                        <small>{source.sourceLabel} · {source.text}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {mode === 'search' && results.length ? (
              <div className="feat-stack">
                <span className="feat-eyebrow">{results.length} matches · {resultMode === 'semantic' ? 'meaning-based' : 'keyword'} search</span>
                <div className="feat-grid">
                  {results.map((result, index) => (
                    <button key={`${result.sourceId}-${index}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go(result.href)}>
                      <span className="feat-source-index">{index + 1}</span>
                      <span>
                        <strong>{result.title}</strong>
                        <small>{result.sourceLabel} · {result.text}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {!busy && !answer && !results.length && !error ? (
              <div className="feat-version-box">
                <strong>How it works</strong>
                <ol className="feat-steps">
                  <li>Memories, voice transcripts, answered questions, loved ones and more are split into small entries.</li>
                  <li>Each entry gets a numeric “meaning fingerprint” (embedding) stored only in your family’s records.</li>
                  <li>When you ask a question, the closest entries are found and the assistant answers using only those, with citations.</li>
                  <li>If the archive does not contain an answer, the archivist says so instead of guessing.</li>
                </ol>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}

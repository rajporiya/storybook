import { useEffect, useMemo, useState } from 'react';
import { api, mergeRealtimeMemory, type Memory } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { onRealtime } from '../../dashboard/realtime';
import { MemoryCard } from '../../dashboard/MemoryCard';
import { EmptyState, PageHeader, Spinner } from '../../dashboard/components';
import { FamilyIcon, PlusIcon, SearchIcon, SparkleIcon } from '../../dashboard/icons';

type Filter = 'all' | 'mine' | 'questions';

export function MemoriesPage() {
  const { overview, openComposer, toast, dataVersion } = useDashboard();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [liveTick, setLiveTick] = useState(0);

  useEffect(() => {
    const offCreated = onRealtime('memory:created', () => setLiveTick((value) => value + 1));
    const offDeleted = onRealtime('memory:deleted', (data) => {
      if (data?.id) setMemories((current) => current.filter((memory) => memory.id !== data.id));
    });
    const offUpdated = onRealtime('memory:updated', (data) => {
      const incoming = data?.memory as Memory | undefined;
      if (!incoming?.id) return;
      setMemories((current) => current.map((memory) => (memory.id === incoming.id ? mergeRealtimeMemory(memory, incoming) : memory)));
    });
    return () => {
      offCreated();
      offDeleted();
      offUpdated();
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api<{ memories: Memory[] }>(`/family/memories?filter=${filter}`)
      .then((payload) => {
        if (active) setMemories(payload.memories);
      })
      .catch((err) => {
        if (active) toast(err instanceof Error ? err.message : 'Could not load memories');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, dataVersion, toast, liveTick]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return memories;
    return memories.filter((memory) => `${memory.title} ${memory.body} ${memory.author.name}`.toLowerCase().includes(query));
  }, [memories, search]);

  const counts = {
    all: filter === 'all' ? memories.length : overview?.stats.memories ?? memories.length,
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Memories"
        description="Every story your family has written down, with the photos and the voices that go with them."
        actions={
          <button type="button" className="dash-button dash-button-primary" onClick={() => openComposer()}>
            <PlusIcon size={17} />
            Add memory
          </button>
        }
      />

      <div className="dash-toolbar">
        <div className="dash-segmented" role="tablist" aria-label="Filter memories">
          <button type="button" role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>
            All memories
          </button>
          <button type="button" role="tab" aria-selected={filter === 'mine'} className={filter === 'mine' ? 'is-active' : ''} onClick={() => setFilter('mine')}>
            Mine
          </button>
          <button type="button" role="tab" aria-selected={filter === 'questions'} className={filter === 'questions' ? 'is-active' : ''} onClick={() => setFilter('questions')}>
            Question answers
          </button>
        </div>
        <label className="dash-inline-search">
          <SearchIcon size={17} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search memories" aria-label="Search memories" />
        </label>
      </div>

      {loading ? (
        <Spinner label="Gathering your memories…" />
      ) : visible.length ? (
        <div className="memories-grid">
          {visible.map((memory) => (
            <MemoryCard
              key={memory.id}
              memory={memory}
              onChange={(updated) => setMemories((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)))}
              onDelete={(id) => {
                setMemories((current) => current.filter((entry) => entry.id !== id));
              }}
              onToast={toast}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={filter === 'questions' ? <SparkleIcon size={26} /> : <FamilyIcon size={26} />}
          title={search ? 'No memories match that search' : filter === 'mine' ? 'You have not added a memory yet' : 'The first memory is waiting'}
          text={
            search
              ? 'Try a different word, a name or a place.'
              : 'A photograph, a few sentences, a moment you do not want to lose. It only takes a minute.'
          }
          action={
            search ? (
              <button type="button" className="dash-button dash-button-ghost" onClick={() => setSearch('')}>Clear search</button>
            ) : (
              <button type="button" className="dash-button dash-button-primary" onClick={() => openComposer()}>
                <PlusIcon size={17} />
                Add a memory
              </button>
            )
          }
        />
      )}
      <p className="dash-footnote">{counts.all} {counts.all === 1 ? 'memory' : 'memories'} kept in {overview?.family.name ?? 'your family'}.</p>
    </div>
  );
}

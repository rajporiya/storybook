import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type LovedOne } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, PhotoPicker, Spinner } from '../../dashboard/components';
import { HeartIcon, PencilIcon, PlusIcon, TrashIcon } from '../../dashboard/icons';

const chapters = [
  { key: 'earlyYears' as const, label: 'Early years', hint: 'Where they began, the people around them, the places that shaped them.' },
  { key: 'importantMoments' as const, label: 'Important moments', hint: 'The days that changed things: love, work, moves, arrivals, losses.' },
  { key: 'specialMemories' as const, label: 'Special memories', hint: 'The small things the family still talks about.' },
  { key: 'whoTheyAre' as const, label: 'Who they are', hint: 'The way they laugh, what they always said, what they would want us to remember.' },
];

type Draft = {
  name: string;
  relationship: string;
  birthDate: string;
  deathDate: string;
  photo: string;
  earlyYears: string;
  importantMoments: string;
  specialMemories: string;
  whoTheyAre: string;
};

const emptyDraft: Draft = {
  name: '',
  relationship: '',
  birthDate: '',
  deathDate: '',
  photo: '',
  earlyYears: '',
  importantMoments: '',
  specialMemories: '',
  whoTheyAre: '',
};

export function LovedOnesPage() {
  const { toast, dataVersion } = useDashboard();
  const [people, setPeople] = useState<LovedOne[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<LovedOne | null>(null);
  const [editing, setEditing] = useState<LovedOne | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [photo, setPhoto] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    api<{ lovedOnes: LovedOne[] }>('/family/loved-ones')
      .then((payload) => setPeople(payload.lovedOnes))
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load your loved ones'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return people;
    return people.filter((person) => `${person.name} ${person.relationship}`.toLowerCase().includes(search));
  }, [people, query]);

  const openCreate = () => {
    setEditing(null);
    setDraft(emptyDraft);
    setPhoto([]);
    setError('');
    setEditorOpen(true);
  };

  const openEdit = (person: LovedOne) => {
    setEditing(person);
    setDraft({
      name: person.name,
      relationship: person.relationship,
      birthDate: person.birthDate,
      deathDate: person.deathDate,
      photo: person.photo,
      earlyYears: person.earlyYears,
      importantMoments: person.importantMoments,
      specialMemories: person.specialMemories,
      whoTheyAre: person.whoTheyAre,
    });
    setPhoto(person.photo ? [person.photo] : []);
    setError('');
    setDetail(null);
    setEditorOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError('Add their name to continue');
      return;
    }
    setBusy(true);
    setError('');
    const body = { ...draft, name: draft.name.trim(), photo: photo[0] ?? '' };
    try {
      if (editing) {
        const payload = await api<{ lovedOne: LovedOne }>(`/family/loved-ones/${editing.id}`, { method: 'PATCH', body: JSON.stringify(body) });
        setPeople((current) => current.map((entry) => (entry.id === editing.id ? payload.lovedOne : entry)));
        setDetail(payload.lovedOne);
        toast(`${payload.lovedOne.name}’s page is updated`);
      } else {
        const payload = await api<{ lovedOne: LovedOne }>('/family/loved-ones', { method: 'POST', body: JSON.stringify(body) });
        setPeople((current) => [...current, payload.lovedOne].sort((a, b) => a.name.localeCompare(b.name)));
        toast(`${payload.lovedOne.name} now has a page`);
      }
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this person');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (person: LovedOne) => {
    if (!window.confirm(`Delete ${person.name}’s page? The family will lose the stories kept here.`)) return;
    try {
      await api(`/family/loved-ones/${person.id}`, { method: 'DELETE' });
      setPeople((current) => current.filter((entry) => entry.id !== person.id));
      setDetail(null);
      toast(`${person.name}’s page was deleted`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete this person');
    }
  };

  const filledChapters = (person: LovedOne) => chapters.filter((chapter) => person[chapter.key]?.trim()).length;

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Loved ones"
        description="A page for each person who shaped the family, living or passed. Their photo, their story, and what the family remembers."
        actions={
          <>
            <label className="dash-inline-search">
              <HeartIcon size={17} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a person" aria-label="Find a loved one" />
            </label>
            <button type="button" className="dash-button dash-button-primary" onClick={openCreate}>
              <PlusIcon size={17} />
              Add a loved one
            </button>
          </>
        }
      />

      {loading ? (
        <Spinner label="Gathering the people who matter…" />
      ) : visible.length ? (
        <div className="loved-grid">
          {visible.map((person) => (
            <button type="button" className="loved-card" key={person.id} onClick={() => setDetail(person)}>
              <span className="loved-photo">
                {person.photo ? <img src={person.photo} alt="" loading="lazy" /> : <span className="loved-initials">{person.name.slice(0, 2).toUpperCase()}</span>}
                <span className="loved-chapters-badge">{filledChapters(person)}/4 chapters</span>
              </span>
              <span className="loved-card-copy">
                <strong>{person.name}</strong>
                <small>{person.relationship || 'Family'}</small>
                {(person.birthDate || person.deathDate) ? (
                  <span className="loved-dates">
                    {person.birthDate ? new Date(person.birthDate).getFullYear() || person.birthDate : '—'}
                    {' – '}
                    {person.deathDate ? new Date(person.deathDate).getFullYear() || person.deathDate : 'present'}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
          <button type="button" className="loved-card loved-card-new" onClick={openCreate}>
            <span className="loved-new-icon"><PlusIcon size={24} /></span>
            <strong>Add someone</strong>
            <small>A parent, a grandparent, a friend</small>
          </button>
        </div>
      ) : (
        <EmptyState
          icon={<HeartIcon size={26} />}
          title="Who shaped your family?"
          text="Give each person a page of their own: their photo, their early years, the moments that mattered and the small things nobody wants to forget."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={openCreate}>
              <PlusIcon size={17} />
              Add the first loved one
            </button>
          }
        />
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ''}
        subtitle={detail ? [detail.relationship, detail.birthDate && detail.deathDate ? `${detail.birthDate} – ${detail.deathDate}` : ''].filter(Boolean).join(' · ') : ''}
        wide
        footer={
          detail ? (
            <div className="dash-modal-actions dash-modal-actions-between">
              <button type="button" className="dash-button dash-button-danger-ghost" onClick={() => void remove(detail)}>
                <TrashIcon size={16} /> Delete page
              </button>
              <div className="dash-modal-actions">
                <button type="button" className="dash-button dash-button-ghost" onClick={() => setDetail(null)}>Close</button>
                <button type="button" className="dash-button dash-button-primary" onClick={() => openEdit(detail)}>
                  <PencilIcon size={15} /> Edit page
                </button>
              </div>
            </div>
          ) : null
        }
      >
        {detail ? (
          <div className="loved-detail">
            <div className="loved-detail-portrait">
              {detail.photo ? <img src={detail.photo} alt={detail.name} /> : <span>{detail.name.slice(0, 2).toUpperCase()}</span>}
              <div className="loved-detail-facts">
                <strong>{detail.relationship || 'Family'}</strong>
                {detail.birthDate ? <small>Born {detail.birthDate}</small> : null}
                {detail.deathDate ? <small>Remembered {detail.deathDate}</small> : null}
              </div>
            </div>
            <div className="loved-detail-chapters">
              {chapters.map((chapter) => (
                <section key={chapter.key} className="loved-chapter">
                  <h4>{chapter.label}</h4>
                  {detail[chapter.key] ? <p>{detail[chapter.key]}</p> : <p className="dash-muted">Nothing written in this chapter yet.</p>}
                </section>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? `Edit ${editing.name}’s page` : 'Add a loved one'}
        subtitle="Start with what you know. The family can add more over time."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setEditorOpen(false)}>Cancel</button>
            <button type="submit" form="loved-one-form" className="dash-button dash-button-primary" disabled={busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create the page'}
            </button>
          </div>
        }
      >
        <form id="loved-one-form" className="dash-form" onSubmit={save}>
          <div className="dash-form-row">
            <Field label="Their name">
              <input className="dash-input" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={80} placeholder="e.g. Krishna" autoFocus />
            </Field>
            <Field label="Relationship" optional>
              <input className="dash-input" value={draft.relationship} onChange={(event) => setDraft({ ...draft, relationship: event.target.value })} maxLength={80} placeholder="e.g. Granny" />
            </Field>
          </div>
          <div className="dash-form-row">
            <Field label="Birth date" optional>
              <input className="dash-input" type="date" value={draft.birthDate} onChange={(event) => setDraft({ ...draft, birthDate: event.target.value })} />
            </Field>
            <Field label="Date remembered" optional>
              <input className="dash-input" type="date" value={draft.deathDate} onChange={(event) => setDraft({ ...draft, deathDate: event.target.value })} />
            </Field>
          </div>
          <Field label="Their photo" optional>
            <PhotoPicker photos={photo} onChange={setPhoto} max={1} label="Add a photo of them" hint="A portrait, or a photo that feels like them" />
          </Field>
          {chapters.map((chapter) => (
            <Field key={chapter.key} label={chapter.label} hint={chapter.hint} optional>
              <textarea
                className="dash-textarea"
                rows={3}
                value={draft[chapter.key]}
                maxLength={8000}
                placeholder={chapter.hint}
                onChange={(event) => setDraft({ ...draft, [chapter.key]: event.target.value })}
              />
            </Field>
          ))}
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>
    </div>
  );
}

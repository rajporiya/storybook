import { useEffect, useState, type FormEvent } from 'react';
import { api, formatDate, type Timeline } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, PhotoPicker, Spinner } from '../../dashboard/components';
import { CalendarIcon, DownloadIcon, PlusIcon, TimelineIcon, TrashIcon } from '../../dashboard/icons';

export function TimelinePage() {
  const { overview, toast, dataVersion } = useDashboard();
  const [timelines, setTimelines] = useState<Timeline[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventOpen, setEventOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api<{ timelines: Timeline[] }>('/family/timelines')
      .then((payload) => setTimelines(payload.timelines))
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load the timeline'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  const timeline = timelines[0];

  const ensureTimeline = async (): Promise<Timeline | null> => {
    if (timeline) return timeline;
    try {
      const payload = await api<{ timeline: Timeline }>('/family/timelines', {
        method: 'POST',
        body: JSON.stringify({ title: `${overview?.family.name ?? 'Our family'} timeline` }),
      });
      setTimelines([payload.timeline]);
      return payload.timeline;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create the timeline');
      return null;
    }
  };

  const openAdd = async () => {
    setError('');
    setTitle('');
    setDate('');
    setPlace('');
    setDescription('');
    setPhoto([]);
    await ensureTimeline();
    setEventOpen(true);
  };

  const addEvent = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Add a title for this moment');
      return;
    }
    const target = await ensureTimeline();
    if (!target) return;
    setBusy(true);
    setError('');
    try {
      const payload = await api<{ timeline: Timeline }>(`/family/timelines/${target.id}/events`, {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), date, place: place.trim(), description: description.trim(), photo: photo[0] ?? '' }),
      });
      setTimelines((current) => current.map((entry) => (entry.id === payload.timeline.id ? payload.timeline : entry)));
      setEventOpen(false);
      toast('Moment added to the timeline');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that moment');
    } finally {
      setBusy(false);
    }
  };

  const removeEvent = async (eventId: string) => {
    if (!timeline) return;
    if (!window.confirm('Remove this moment from the timeline?')) return;
    try {
      const payload = await api<{ timeline: Timeline }>(`/family/timelines/${timeline.id}/events/${eventId}`, { method: 'DELETE' });
      setTimelines((current) => current.map((entry) => (entry.id === payload.timeline.id ? payload.timeline : entry)));
      toast('Moment removed');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove that moment');
    }
  };

  const events = timeline?.events ?? [];

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Timeline"
        description="A life in order. Add a birth, a wedding, a move, a first job, and each moment falls into place by date."
        actions={
          <>
            {events.length ? (
              <button type="button" className="dash-button dash-button-ghost" onClick={() => window.print()}>
                <DownloadIcon size={17} />
                Download PDF
              </button>
            ) : null}
            <button type="button" className="dash-button dash-button-primary" onClick={() => void openAdd()}>
              <PlusIcon size={17} />
              Add a moment
            </button>
          </>
        }
      />

      {loading ? (
        <Spinner label="Laying out the years…" />
      ) : events.length ? (
        <div className="timeline-shell">
          <div className="timeline-head">
            <div>
              <span className="dash-eyebrow"><span className="dash-dot dash-dot-blue" />{timeline?.title}</span>
              <h2>{events.length} moments, in their own order</h2>
            </div>
            <span className="dash-pill dash-pill-soft">Oldest first</span>
          </div>

          <ol className="timeline-list">
            {events.map((event, index) => (
              <li className="timeline-item" key={event.id}>
                <div className="timeline-rail">
                  <span className="timeline-dot" data-tone={index % 4} />
                  {index < events.length - 1 ? <span className="timeline-line" /> : null}
                </div>
                <article className="timeline-card">
                  {event.photo ? (
                    <div className="timeline-photo">
                      <img src={event.photo} alt="" loading="lazy" />
                    </div>
                  ) : null}
                  <div className="timeline-card-body">
                    <div className="timeline-card-top">
                      <span className="timeline-date">
                        <CalendarIcon size={14} />
                        {event.date ? formatDate(event.date) : 'Date not set'}
                      </span>
                      <button type="button" className="dash-icon-button timeline-delete" onClick={() => void removeEvent(event.id)} aria-label="Remove moment">
                        <TrashIcon size={16} />
                      </button>
                    </div>
                    <h3>{event.title}</h3>
                    {event.place ? <span className="timeline-place">{event.place}</span> : null}
                    {event.description ? <p>{event.description}</p> : null}
                  </div>
                </article>
              </li>
            ))}
          </ol>

          <button type="button" className="timeline-add-row" onClick={() => void openAdd()}>
            <span><PlusIcon size={18} /></span>
            Add another moment
          </button>
        </div>
      ) : (
        <EmptyState
          icon={<TimelineIcon size={26} />}
          title="Put a life in order"
          text="Start with a birth, a marriage, a move or a first job. Add the dates you know and build the story from there. You can download the finished timeline as a PDF."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={() => void openAdd()}>
              <PlusIcon size={17} />
              Add the first moment
            </button>
          }
        />
      )}

      <Modal
        open={eventOpen}
        onClose={() => setEventOpen(false)}
        title="Add a moment"
        subtitle="It can be a whole event or a small day you do not want to lose."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setEventOpen(false)}>Cancel</button>
            <button type="submit" form="timeline-event-form" className="dash-button dash-button-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Add to timeline'}
            </button>
          </div>
        }
      >
        <form id="timeline-event-form" className="dash-form" onSubmit={addEvent}>
          <Field label="What happened?">
            <input className="dash-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="e.g. The day Govardhan rose" autoFocus />
          </Field>
          <div className="dash-form-row">
            <Field label="Date" optional>
              <input className="dash-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <Field label="Place" optional>
              <input className="dash-input" value={place} onChange={(event) => setPlace(event.target.value)} maxLength={160} placeholder="e.g. Maerdy, Wales" />
            </Field>
          </div>
          <Field label="The story" optional>
            <textarea className="dash-textarea" rows={4} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} placeholder="What do you remember about this moment?" />
          </Field>
          <Field label="A photo" optional>
            <PhotoPicker photos={photo} onChange={setPhoto} max={1} label="Add a photo to this moment" hint="One photo for this point in the timeline" />
          </Field>
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>
    </div>
  );
}

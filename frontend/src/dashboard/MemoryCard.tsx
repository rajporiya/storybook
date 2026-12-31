import { useState, type FormEvent } from 'react';
import { api, relativeTime, toneFor, type Memory } from './api';
import { Avatar, Modal } from './components';
import { VoicePlayer } from './VoicePlayer';
import { HeartIcon, MessageIcon, PencilIcon, SparkleIcon, TrashIcon } from './icons';

export function MemoryCard({
  memory,
  onChange,
  onDelete,
  onToast,
  featured = false,
}: {
  memory: Memory;
  onChange: (memory: Memory) => void;
  onDelete?: (id: string) => void;
  onToast: (message: string) => void;
  featured?: boolean;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [heartBusy, setHeartBusy] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [version, setVersion] = useState('');
  const [versionBusy, setVersionBusy] = useState(false);
  const [activeVersion, setActiveVersion] = useState<'original' | string>('original');
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(memory.title);
  const [editBody, setEditBody] = useState(memory.body);
  const [editVisibility, setEditVisibility] = useState<'family' | 'private'>(memory.visibility ?? 'family');
  const [editBusy, setEditBusy] = useState(false);

  const openEdit = () => {
    setEditTitle(memory.title);
    setEditBody(memory.body);
    setEditVisibility(memory.visibility ?? 'family');
    setEditOpen(true);
  };

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editTitle.trim() || !editBody.trim() || editBusy) return;
    setEditBusy(true);
    try {
      const payload = await api<{ memory: Memory }>(`/family/memories/${memory.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editTitle.trim(), body: editBody.trim(), visibility: editVisibility }),
      });
      onChange(payload.memory);
      setEditOpen(false);
      onToast('Memory updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update that memory');
    } finally {
      setEditBusy(false);
    }
  };

  const toggleHeart = async () => {
    if (heartBusy) return;
    setHeartBusy(true);
    try {
      const payload = await api<{ memory: Memory }>(`/family/memories/${memory.id}/heart`, { method: 'POST' });
      onChange(payload.memory);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update that heart');
    } finally {
      setHeartBusy(false);
    }
  };

  const addComment = async (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim() || commentBusy) return;
    setCommentBusy(true);
    setError('');
    try {
      const payload = await api<{ memory: Memory }>(`/family/memories/${memory.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: comment.trim() }),
      });
      onChange(payload.memory);
      setComment('');
      setCommentsOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that comment');
    } finally {
      setCommentBusy(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      const payload = await api<{ memory: Memory }>(`/family/memories/${memory.id}/comments/${commentId}`, { method: 'DELETE' });
      onChange(payload.memory);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete that comment');
    }
  };

  const remove = async () => {
    if (!onDelete) return;
    if (!window.confirm('Delete this memory for everyone in the family? This cannot be undone.')) return;
    try {
      await api(`/family/memories/${memory.id}`, { method: 'DELETE' });
      onDelete(memory.id);
      onToast('Memory deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete that memory');
    }
  };

  const addVersion = async (event: FormEvent) => {
    event.preventDefault();
    if (!version.trim() || versionBusy) return;
    setVersionBusy(true);
    try {
      const payload = await api<{ memory: Memory }>(`/family/memories/${memory.id}/perspectives`, {
        method: 'POST',
        body: JSON.stringify({ body: version.trim() }),
      });
      onChange(payload.memory);
      setVersion('');
      setVersionOpen(false);
      setActiveVersion(payload.memory.perspectives[payload.memory.perspectives.length - 1]?.id ?? 'original');
      onToast('Your version is saved beside theirs');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add your version');
    } finally {
      setVersionBusy(false);
    }
  };

  const activePerspective = memory.perspectives.find((entry) => entry.id === activeVersion);
  const displayBody = activePerspective?.body ?? memory.body;
  const photoCount = memory.photos.length;

  return (
    <article className={`dash-memory-card${featured ? ' is-featured' : ''}`}>
      {photoCount > 0 ? (
        <div className={`dash-memory-photos dash-memory-photos-${Math.min(photoCount, 4)}`}>
          {memory.photos.slice(0, 4).map((photo, index) => (
            <figure key={`${photo.slice(-20)}-${index}`} className="dash-memory-photo">
              <img src={photo} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
            </figure>
          ))}
          {photoCount > 4 ? <span className="dash-memory-more">+{photoCount - 4}</span> : null}
          <span className="dash-memory-author-chip">
            <span className="dash-dot dash-dot-pink" />
            {memory.author.name.split(' ')[0]}
          </span>
        </div>
      ) : null}

      <div className="dash-memory-body">
        <div className="dash-memory-topline">
          <div className="dash-memory-byline">
            <Avatar name={memory.author.name} size={32} />
            <span>
              <strong>{memory.author.name}</strong>
              <small>{relativeTime(memory.createdAt)}</small>
            </span>
          </div>
          {memory.visibility === 'private' ? <span className="dash-pill dash-pill-warm">Private</span> : null}
          {memory.mine ? <span className="dash-pill dash-pill-soft">You</span> : null}
          {memory.mine ? (
            <button type="button" className="dash-icon-button" onClick={openEdit} aria-label="Edit memory" title="Edit memory">
              <PencilIcon size={15} />
            </button>
          ) : null}
          {memory.mine && onDelete ? (
            <button type="button" className="dash-icon-button dash-memory-delete" onClick={() => void remove()} aria-label="Delete memory">
              <TrashIcon size={17} />
            </button>
          ) : null}
        </div>

        {memory.source === 'question' ? (
          <span className="dash-memory-source"><SparkleIcon size={13} /> Answered a family question</span>
        ) : null}

        <h3 className="dash-memory-title">{memory.title}</h3>

        {memory.perspectives.length > 0 ? (
          <div className="dash-perspective-tabs" role="tablist" aria-label="Versions of this memory">
            <button
              type="button"
              role="tab"
              aria-selected={activeVersion === 'original'}
              className={activeVersion === 'original' ? 'is-active' : ''}
              onClick={() => setActiveVersion('original')}
            >
              {memory.author.name.split(' ')[0]}’s version
            </button>
            {memory.perspectives.map((entry) => (
              <button
                type="button"
                role="tab"
                key={entry.id}
                aria-selected={activeVersion === entry.id}
                className={activeVersion === entry.id ? 'is-active' : ''}
                onClick={() => setActiveVersion(entry.id)}
              >
                {entry.name.split(' ')[0]}’s version
              </button>
            ))}
          </div>
        ) : null}

        <p className="dash-memory-text">{displayBody}</p>

        {memory.voiceNote ? (
          <div style={{ margin: '4px 0 12px' }}>
            <VoicePlayer voice={memory.voiceNote} compact />
          </div>
        ) : null}

        <div className="dash-memory-foot">
          <button
            type="button"
            className={`dash-reaction${memory.hearted ? ' is-on' : ''}`}
            onClick={() => void toggleHeart()}
            aria-pressed={memory.hearted}
            aria-label={memory.hearted ? 'Remove your heart' : 'Love this memory'}
          >
            <HeartIcon size={18} filled={memory.hearted} />
            <span>{memory.hearts.length || 'Love'}</span>
          </button>
          <button type="button" className="dash-reaction" onClick={() => setCommentsOpen((value) => !value)} aria-expanded={commentsOpen}>
            <MessageIcon size={18} />
            <span>{memory.comments.length || 'Comment'}</span>
          </button>
          <button type="button" className="dash-memory-version" onClick={() => setVersionOpen(true)}>
            <PencilIcon size={15} />
            Add your version
          </button>
        </div>

        {commentsOpen ? (
          <div className="dash-comments">
            <div className="dash-comments-head">
              <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />{memory.comments.length} {memory.comments.length === 1 ? 'comment' : 'comments'}</span>
            </div>
            {memory.comments.map((entry) => (
              <div className="dash-comment" key={entry.id}>
                <Avatar name={entry.name} size={34} />
                <div className="dash-comment-copy">
                  <span className="dash-comment-meta"><strong>{entry.name}</strong><small>{relativeTime(entry.createdAt)}</small></span>
                  <p>{entry.body}</p>
                </div>
                {entry.mine ? (
                  <button type="button" className="dash-icon-button dash-comment-delete" onClick={() => void deleteComment(entry.id)} aria-label="Delete comment">
                    <TrashIcon size={15} />
                  </button>
                ) : null}
              </div>
            ))}
            <form className="dash-comment-form" onSubmit={addComment}>
              <Avatar name="You" size={34} tone={toneFor('you')} />
              <input
                className="dash-input dash-comment-input"
                value={comment}
                placeholder="Add a comment…"
                onChange={(event) => setComment(event.target.value)}
                maxLength={2000}
              />
              <button type="submit" className="dash-comment-send" disabled={!comment.trim() || commentBusy} aria-label="Send comment">
                →
              </button>
            </form>
            {error ? <p className="dash-form-error">{error}</p> : null}
          </div>
        ) : null}
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit memory"
        subtitle="Fix a name, add a detail or change who can see it."
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setEditOpen(false)}>Cancel</button>
            <button type="submit" form="edit-memory-form" className="dash-button dash-button-primary" disabled={!editTitle.trim() || !editBody.trim() || editBusy}>
              {editBusy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        }
      >
        <form id="edit-memory-form" className="dash-form" onSubmit={saveEdit}>
          <label className="dash-field">
            <span className="dash-field-label">Title</span>
            <input className="dash-input" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={120} />
          </label>
          <label className="dash-field">
            <span className="dash-field-label">Memory</span>
            <textarea className="dash-textarea" rows={6} value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={5000} />
          </label>
          <div className="dash-segmented" role="tablist" aria-label="Memory visibility">
            <button type="button" role="tab" aria-selected={editVisibility === 'family'} className={editVisibility === 'family' ? 'is-active' : ''} onClick={() => setEditVisibility('family')}>
              Whole family
            </button>
            <button type="button" role="tab" aria-selected={editVisibility === 'private'} className={editVisibility === 'private' ? 'is-active' : ''} onClick={() => setEditVisibility('private')}>
              Only me (private)
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={versionOpen}
        onClose={() => setVersionOpen(false)}
        title="Add your version"
        subtitle="Two people can remember the same moment differently. Both versions are kept side by side."
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setVersionOpen(false)}>Cancel</button>
            <button type="submit" form="add-version-form" className="dash-button dash-button-primary" disabled={!version.trim() || versionBusy}>
              {versionBusy ? 'Saving…' : 'Save my version'}
            </button>
          </div>
        }
      >
        <form id="add-version-form" className="dash-form" onSubmit={addVersion}>
          <div className="dash-version-quote">
            <strong>{memory.author.name} wrote</strong>
            <p>{memory.body}</p>
          </div>
          <textarea
            className="dash-textarea"
            rows={5}
            value={version}
            placeholder="How do you remember this moment?"
            onChange={(event) => setVersion(event.target.value)}
            autoFocus
          />
        </form>
      </Modal>
    </article>
  );
}

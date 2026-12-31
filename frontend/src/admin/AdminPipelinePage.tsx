import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDate, formatDateTime, timeAgo } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type PipelineFamily = {
  familyId: string;
  name: string;
  plan: string;
  members: number;
  stage: string;
  checklist: { signed_up: boolean; first_memory: boolean; invited: boolean; first_voice: boolean; paid: boolean };
  memoryCount: number;
  voiceCount: number;
  booksReady: number;
  guestContributions: number;
  createdAt: string;
  lastActivity: string;
  highTouch: boolean;
};

type Task = { id: string; familyId: string | null; title: string; note: string; dueAt: string | null; done: boolean; assignedTo: string; createdAt: string };
type Demo = { id: string; name: string; email: string; phone: string; familyName: string; message: string; status: string; createdAt: string };

const STAGE_LABELS: Record<string, string> = {
  signed_up: 'Signed up',
  first_memory: 'Wrote first memory',
  invited: 'Invited family / guest',
  first_voice: 'Recorded a voice note',
  paid: 'Upgraded to Premium',
};

export function AdminPipelinePage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [stages, setStages] = useState<{ key: string; label: string; count: number }[]>([]);
  const [families, setFamilies] = useState<PipelineFamily[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [demos, setDemos] = useState<Demo[]>([]);
  const [filterStage, setFilterStage] = useState('');
  const [onlyHighTouch, setOnlyHighTouch] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNote, setTaskNote] = useState('');
  const [taskFamily, setTaskFamily] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskBusy, setTaskBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi<{ stages: { key: string; label: string; count: number }[]; families: PipelineFamily[]; tasks: Task[]; demoRequests: Demo[] }>('/pipeline');
      setStages(payload.stages);
      setFamilies(payload.families);
      setTasks(payload.tasks);
      setDemos(payload.demoRequests);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load onboarding pipeline');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const addTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!taskTitle.trim() || taskBusy) return;
    setTaskBusy(true);
    try {
      await adminApi('/pipeline/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          note: taskNote.trim(),
          familyId: taskFamily || null,
          dueAt: taskDue ? new Date(`${taskDue}T09:00:00`).toISOString() : null,
        }),
      });
      setTaskTitle('');
      setTaskNote('');
      setTaskDue('');
      toast('Task added');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add that task');
    } finally {
      setTaskBusy(false);
    }
  };

  const toggleTask = async (task: Task) => {
    try {
      await adminApi(`/pipeline/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ done: !task.done }) });
      setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that task');
    }
  };

  const deleteTask = async (task: Task) => {
    try {
      await adminApi(`/pipeline/tasks/${task.id}`, { method: 'DELETE' });
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that task');
    }
  };

  const setDemoStatus = async (demo: Demo, status: string) => {
    try {
      await adminApi(`/pipeline/demo-requests/${demo.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setDemos((current) => current.map((item) => (item.id === demo.id ? { ...item, status } : item)));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that demo request');
    }
  };

  const deleteDemo = async (demo: Demo) => {
    try {
      await adminApi(`/pipeline/demo-requests/${demo.id}`, { method: 'DELETE' });
      setDemos((current) => current.filter((item) => item.id !== demo.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that demo request');
    }
  };

  const visible = families.filter((family) => (!filterStage || family.stage === filterStage) && (!onlyHighTouch || family.highTouch));
  const familyNameById = new Map(families.map((family) => [family.familyId, family.name]));

  if (loading && !families.length) return <AdminLoading label="Building the onboarding pipeline…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="Onboarding & sales pipeline"
        title="Activation pipeline"
        description="See how each family moves from signup → first memory → invite → first voice note → Premium. Add follow-up tasks, track demo requests and spot paid families who need a white-glove touch."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <div className="feat-grid" style={{ marginBottom: 20 }}>
        {stages.map((stage, index) => (
          <article key={stage.key} className="adm-panel" style={{ cursor: 'pointer' }} onClick={() => setFilterStage(filterStage === stage.key ? '' : stage.key)}>
            <span className="feat-eyebrow">Step {index + 1}</span>
            <h3 style={{ margin: '6px 0 2px' }}>{stage.label}</h3>
            <div className="feat-stat"><strong>{stage.count}</strong><small>families reached</small></div>
            {filterStage === stage.key ? <span className="feat-chip is-green">Filtering</span> : null}
          </article>
        ))}
      </div>

      <section className="adm-panel">
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Families</h2>
            <p className="adm-panel-sub">Click a family name to open its 360° workspace. “High touch” = paid family with no memories yet (worth a personal call).</p>
          </div>
          <div className="feat-row">
            <label className="feat-check"><input type="checkbox" checked={onlyHighTouch} onChange={(event) => setOnlyHighTouch(event.target.checked)} /> High-touch only</label>
            <select className="feat-input" value={filterStage} onChange={(event) => setFilterStage(event.target.value)} style={{ maxWidth: 190 }}>
              <option value="">All stages</option>
              {stages.map((stage) => <option key={stage.key} value={stage.key}>{stage.label}</option>)}
            </select>
          </div>
        </div>
        {visible.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="feat-table">
              <thead><tr><th>Family</th><th>Stage</th><th>Checklist</th><th>Content</th><th>Last activity</th></tr></thead>
              <tbody>
                {visible.map((family) => (
                  <tr key={family.familyId}>
                    <td><a className="adm-panel-link" href={`/admin/families/${family.familyId}`}>{family.name}</a><br /><small style={{ color: '#64748b' }}>{family.members} member(s) · {family.plan} · joined {formatDate(family.createdAt)}</small></td>
                    <td><AdminBadge tone={family.stage === 'paid' ? 'success' : family.stage === 'first_voice' ? 'accent' : 'neutral'}>{STAGE_LABELS[family.stage] ?? family.stage}</AdminBadge>{family.highTouch ? <><br /><AdminBadge tone="warning">High touch</AdminBadge></> : null}</td>
                    <td>
                      <div className="feat-row" style={{ gap: 4 }}>
                        {(['signed_up', 'first_memory', 'invited', 'first_voice', 'paid'] as const).map((key) => (
                          <span key={key} className={`feat-chip ${family.checklist[key] ? 'is-green' : 'is-slate'}`} title={STAGE_LABELS[key]}>{family.checklist[key] ? '✓' : '·'} {key.replace('first_', '').replace('signed_up', 'signup').replace('_', ' ')}</span>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontSize: 12.5 }}>{family.memoryCount} memories · {family.voiceCount} voices · {family.booksReady} books · {family.guestContributions} guest posts</td>
                    <td>{timeAgo(family.lastActivity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <AdminEmpty title="No families match" description="Clear the stage filter or wait for new signups." />}
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Follow-up tasks</h2><p className="adm-panel-sub">Reminders for the team. Tasks also attach to families and appear in their 360° workspace.</p></div><AdminBadge tone="accent">{tasks.filter((task) => !task.done).length} open</AdminBadge></div>
          <form className="feat-stack" onSubmit={addTask} style={{ marginBottom: 16 }}>
            <div className="feat-inline-form">
              <label className="feat-label" style={{ flex: '2 1 220px' }}>Task<input className="feat-input" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Call about their first memory" required /></label>
              <label className="feat-label">Family
                <select className="feat-input" value={taskFamily} onChange={(event) => setTaskFamily(event.target.value)}>
                  <option value="">No family</option>
                  {families.map((family) => <option key={family.familyId} value={family.familyId}>{family.name}</option>)}
                </select>
              </label>
              <label className="feat-label">Due<input className="feat-input" type="date" value={taskDue} onChange={(event) => setTaskDue(event.target.value)} /></label>
            </div>
            <label className="feat-label">Note (optional)<input className="feat-input" value={taskNote} onChange={(event) => setTaskNote(event.target.value)} placeholder="Context for the follow-up" /></label>
            <div className="feat-row" style={{ justifyContent: 'flex-end' }}><button type="submit" className="adm-button adm-button-primary" disabled={taskBusy || !taskTitle.trim()}>{taskBusy ? 'Adding…' : 'Add task'}</button></div>
          </form>
          {tasks.length ? (
            <div className="feat-stack">
              {tasks.map((task) => (
                <div key={task.id} className="feat-version-box feat-row" style={{ justifyContent: 'space-between', opacity: task.done ? 0.55 : 1 }}>
                  <label className="feat-check" style={{ alignItems: 'flex-start' }}>
                    <input type="checkbox" checked={task.done} onChange={() => void toggleTask(task)} />
                    <span>
                      <strong style={{ textDecoration: task.done ? 'line-through' : 'none' }}>{task.title}</strong>
                      <br /><small style={{ color: '#64748b' }}>{task.familyId ? `${familyNameById.get(task.familyId) ?? 'Family'} · ` : ''}{task.dueAt ? `due ${formatDate(task.dueAt)} · ` : ''}{task.assignedTo || 'unassigned'}{task.note ? ` · ${task.note}` : ''}</small>
                    </span>
                  </label>
                  <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void deleteTask(task)}>Delete</button>
                </div>
              ))}
            </div>
          ) : <AdminEmpty title="No follow-up tasks" description="Add a reminder above to keep the team on top of onboarding." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Demo / concierge requests</h2><p className="adm-panel-sub">Submitted from <code>POST /api/public/demo-requests</code> (wire your marketing form to it).</p></div><AdminBadge tone={demos.filter((demo) => demo.status === 'new').length ? 'warning' : 'neutral'}>{demos.filter((demo) => demo.status === 'new').length} new</AdminBadge></div>
          {demos.length ? (
            <div className="feat-stack">
              {demos.map((demo) => (
                <article key={demo.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <strong>{demo.name || demo.email}</strong> <span className="feat-muted">{demo.email}{demo.phone ? ` · ${demo.phone}` : ''}</span>
                      <p style={{ margin: '2px 0 0', fontSize: 13, color: '#334155' }}>{demo.familyName ? `Family: ${demo.familyName}. ` : ''}{demo.message || 'No message.'}</p>
                      <small style={{ color: '#64748b' }}>{formatDateTime(demo.createdAt)}</small>
                    </div>
                    <AdminBadge tone={demo.status === 'new' ? 'warning' : demo.status === 'contacted' ? 'accent' : 'neutral'}>{demo.status}</AdminBadge>
                  </div>
                  <div className="feat-row">
                    <button type="button" className="adm-button adm-button-primary" onClick={() => void setDemoStatus(demo, 'contacted')} disabled={demo.status === 'contacted'}>Mark contacted</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void setDemoStatus(demo, 'closed')} disabled={demo.status === 'closed'}>Close</button>
                    <a className="adm-button adm-button-ghost" href={`mailto:${demo.email}?subject=${encodeURIComponent('Your StoryBook demo')}`}>Reply by email</a>
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void deleteDemo(demo)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <AdminEmpty title="No demo requests" description="Requests submitted through the public endpoint will appear here." />}
        </section>
      </div>
    </>
  );
}

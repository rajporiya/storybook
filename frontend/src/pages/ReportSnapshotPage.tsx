import { useEffect, useState } from 'react';
import { useParams } from '@tanstack/react-router';

type Run = {
  name: string;
  section: string;
  createdAt: string;
  summary: Record<string, number | string>;
  csv: string;
};

const LABELS: Array<[string, string, (value: any) => string]> = [
  ['users', 'Accounts', (v) => Number(v).toLocaleString()],
  ['families', 'Families', (v) => Number(v).toLocaleString()],
  ['premiumFamilies', 'Premium families', (v) => Number(v).toLocaleString()],
  ['dau', 'Daily active', (v) => Number(v).toLocaleString()],
  ['wau', 'Weekly active', (v) => Number(v).toLocaleString()],
  ['mau', 'Monthly active', (v) => Number(v).toLocaleString()],
  ['newUsers7d', 'New accounts (7d)', (v) => Number(v).toLocaleString()],
  ['memories', 'Memories', (v) => Number(v).toLocaleString()],
  ['voiceNotes', 'Voice notes', (v) => Number(v).toLocaleString()],
  ['guestContributions', 'Guest contributions', (v) => Number(v).toLocaleString()],
  ['readyBooks', 'Memory books', (v) => Number(v).toLocaleString()],
  ['publicStories', 'Public stories', (v) => Number(v).toLocaleString()],
  ['mrrPaise', 'MRR', (v) => `₹${Math.round(Number(v) / 100).toLocaleString('en-IN')}`],
  ['revenueTotalPaise', 'Revenue (total)', (v) => `₹${Math.round(Number(v) / 100).toLocaleString('en-IN')}`],
  ['activeSubscriptions', 'Active subscriptions', (v) => Number(v).toLocaleString()],
  ['mediaFiles', 'Media files', (v) => Number(v).toLocaleString()],
  ['mediaBytes', 'Media stored', (v) => `${(Number(v) / (1024 * 1024)).toFixed(1)} MB`],
];

export function ReportSnapshotPage() {
  const params = useParams({ strict: false }) as unknown as { token?: string };
  const token = params.token ?? '';
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'StoryBook report snapshot';
    if (!token) {
      setError('This report link is incomplete.');
      setLoading(false);
      return;
    }
    fetch(`/api/public/reports/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as { report?: Run; error?: string } | null;
        if (!response.ok || !payload?.report) throw new Error(payload?.error ?? 'That report link was not found.');
        return payload.report;
      })
      .then((report) => setRun(report))
      .catch((err) => setError(err instanceof Error ? err.message : 'That report link was not found.'))
      .finally(() => setLoading(false));
  }, [token]);

  const downloadCsv = () => {
    if (!run) return;
    const blob = new Blob([run.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `storybook-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="feat-public">
      <div className="feat-public-shell" style={{ maxWidth: 900 }}>
        <div className="feat-public-head">
          <a className="feat-public-brand" href="/">StoryBook</a>
          <span className="feat-chip is-slate">Read-only snapshot</span>
        </div>

        {loading ? (
          <div className="feat-card">Opening the report…</div>
        ) : error || !run ? (
          <div className="feat-card feat-stack">
            <h1 style={{ margin: 0 }}>Report not available</h1>
            <p className="feat-muted">{error || 'That report link was not found.'}</p>
          </div>
        ) : (
          <>
            <header className="feat-public-hero">
              <span className="feat-eyebrow">StoryBook · platform report</span>
              <h1>{run.name}</h1>
              <p>Generated {new Date(run.createdAt).toLocaleString()} · section: {run.section}. This is a point-in-time snapshot; numbers are not live.</p>
            </header>

            <div className="feat-grid">
              {LABELS.filter(([key]) => run.summary[key] !== undefined).map(([key, label, format]) => (
                <div key={key} className="feat-card">
                  <div className="feat-stat">
                    <strong>{format(run.summary[key])}</strong>
                    <small>{label}</small>
                  </div>
                </div>
              ))}
            </div>

            <div className="feat-row" style={{ justifyContent: 'space-between' }}>
              <span className="feat-muted">Snapshot token {token.slice(0, 12)}…</span>
              <button type="button" className="feat-btn feat-btn-primary" onClick={downloadCsv}>Download CSV</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, formatBytes, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type MediaItem = {
  id: string;
  url: string;
  thumbUrl: string;
  kind: string;
  filename: string;
  mimeType: string;
  bytes: number;
  familyId: string | null;
  familyName: string;
  takenAt: string | null;
  createdAt: string;
  width: number;
  height: number;
  durationSec: number;
};

type NearLimit = { familyId: string; familyName: string; plan: string; usedBytes: number; limitMb: number; percent: number; dailyBytes: number; daysToFull: number | null };

type Config = { driver: string; mediaDir: string; maxVoiceBytes: number; publicBase: string; s3Available: boolean; note: string };

export function AdminMediaPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [totals, setTotals] = useState({ count: 0, bytes: 0 });
  const [byKind, setByKind] = useState<{ kind: string; count: number; bytes: number }[]>([]);
  const [nearLimit, setNearLimit] = useState<NearLimit[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (kind) params.set('kind', kind);
      if (q.trim()) params.set('q', q.trim());
      const [media, near, cfg] = await Promise.all([
        adminApi<{ items: MediaItem[]; totals: { count: number; bytes: number }; byKind: { kind: string; count: number; bytes: number }[] }>(`/media?${params.toString()}`),
        adminApi<{ items: NearLimit[] }>('/media/near-limit'),
        adminApi<Config>('/media/config'),
      ]);
      setItems(media.items);
      setTotals(media.totals ?? { count: 0, bytes: 0 });
      setByKind(media.byKind ?? []);
      setNearLimit(near.items ?? []);
      setConfig(cfg);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load media library');
    } finally {
      setLoading(false);
    }
  }, [kind, q, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const removeOne = async (item: MediaItem) => {
    if (!window.confirm(`Delete ${item.filename || item.id}? Any memory or capsule referencing this file will lose it.`)) return;
    setBusy(true);
    try {
      await adminApi(`/media/${item.id}`, { method: 'DELETE' });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      toast('Media file deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that file');
    } finally {
      setBusy(false);
    }
  };

  const removeSelected = async () => {
    if (!selected.size || busy) return;
    if (!window.confirm(`Delete ${selected.size} selected file(s)? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const payload = await adminApi<{ removed: number }>('/media/bulk-delete', { method: 'POST', body: JSON.stringify({ ids: [...selected] }) });
      toast(`Removed ${payload.removed} file(s)`);
      setSelected(new Set());
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete those files');
    } finally {
      setBusy(false);
    }
  };

  const kindSummary = useMemo(() => byKind.map((row) => `${row.kind}: ${row.count} (${formatBytes(row.bytes)})`).join(' · '), [byKind]);

  if (loading && !items.length) return <AdminLoading label="Loading media library…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="Storage & media manager"
        title="Media library"
        description="Every uploaded photo, voice note and file with thumbnails, family attribution, quota forecasts and bulk cleanup."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Files stored" value={totals.count} hint={kindSummary || 'No files yet'} icon={<span>🖼</span>} accent />
        <AdminStatCard label="Total size" value={formatBytes(totals.bytes)} hint="Across all families and guest uploads" icon={<span>💾</span>} />
        <AdminStatCard label="Families near quota" value={nearLimit.length} hint="At 60%+ of their shared storage" icon={<span>⚠️</span>} />
        <AdminStatCard label="Storage driver" value={config?.driver ?? 'local'} hint={config?.note?.slice(0, 70) ?? ''} icon={<span>🗄</span>} />
      </section>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Storage growth forecast</h2>
            <p className="adm-panel-sub">Families at 60%+ of their cap, with average daily upload speed over the last 14 days and projected days to full.</p>
          </div>
          <AdminBadge tone={nearLimit.length ? 'warning' : 'success'}>{nearLimit.length} families</AdminBadge>
        </div>
        {nearLimit.length ? (
          <table className="feat-table">
            <thead><tr><th>Family</th><th>Plan</th><th>Used</th><th>%</th><th>Daily upload</th><th>Forecast</th></tr></thead>
            <tbody>
              {nearLimit.map((row) => (
                <tr key={row.familyId}>
                  <td><a className="adm-panel-link" href={`/admin/families/${row.familyId}`}>{row.familyName}</a></td>
                  <td>{row.plan}</td>
                  <td>{formatBytes(row.usedBytes)} / {row.limitMb >= 1024 ? `${Math.round(row.limitMb / 1024)} GB` : `${row.limitMb} MB`}</td>
                  <td><strong>{row.percent}%</strong></td>
                  <td>{row.dailyBytes ? `${formatBytes(row.dailyBytes)}/day` : '—'}</td>
                  <td>{row.daysToFull === null ? 'Not growing' : row.daysToFull === 0 ? <AdminBadge tone="danger">Full now</AdminBadge> : `${row.daysToFull} days`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <AdminEmpty title="No families near their limit" description="Nobody is above 60% of their shared storage right now." />}
      </section>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">All media files</h2>
            <p className="adm-panel-sub">Click a file to preview. Select items for bulk delete. Missing-file cleanup & archive reindex live in Operations.</p>
          </div>
          <div className="feat-row">
            <select className="feat-input" value={kind} onChange={(e) => setKind(e.target.value)} style={{ maxWidth: 150 }}>
              <option value="">All kinds</option>
              <option value="image">Images</option>
              <option value="audio">Audio</option>
              <option value="video">Video</option>
              <option value="file">Files</option>
            </select>
            <input className="feat-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search filename or type…" style={{ maxWidth: 220 }} />
            {selected.size ? (
              <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void removeSelected()} disabled={busy}>
                Delete selected ({selected.size})
              </button>
            ) : null}
          </div>
        </div>

        {items.length ? (
          <div className="feat-wall-grid">
            {items.map((item) => (
              <article key={item.id} className="feat-wall-item" style={{ outline: selected.has(item.id) ? '3px solid #6366f1' : 'none' }}>
                <label style={{ display: 'block', position: 'relative', cursor: 'pointer' }}>
                  <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} style={{ position: 'absolute', top: 8, left: 8, zIndex: 2, width: 18, height: 18 }} />
                  {item.kind === 'image' ? (
                    <img src={item.thumbUrl} alt={item.filename || 'media'} loading="lazy" style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }} />
                  ) : item.kind === 'audio' ? (
                    <div style={{ padding: '14px 12px 0' }}><audio controls preload="none" src={item.url} style={{ width: '100%', height: 36 }} /></div>
                  ) : (
                    <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 30 }}>📄</div>
                  )}
                </label>
                <div className="feat-wall-body">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <span className="feat-chip is-slate">{item.kind}</span>
                    <small className="feat-muted">{formatBytes(item.bytes)}</small>
                  </div>
                  <strong style={{ fontSize: 13, wordBreak: 'break-all' }}>{item.filename || item.mimeType}</strong>
                  <small className="feat-muted">{item.familyId ? <a className="adm-panel-link" href={`/admin/families/${item.familyId}`}>{item.familyName}</a> : item.familyName}</small>
                  <small className="feat-muted">{formatDateTime(item.createdAt)}{item.takenAt ? ` · taken ${formatDateTime(item.takenAt)}` : ''}</small>
                  <div className="feat-row">
                    <a className="adm-button adm-button-ghost" href={item.url} target="_blank" rel="noreferrer">Open</a>
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void removeOne(item)} disabled={busy}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <AdminEmpty title="No media files match" description="Adjust the filters or wait for families to upload photos and voice notes." />}
      </section>

      {config ? (
        <section className="adm-panel" style={{ marginTop: 20 }}>
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Storage configuration</h2><p className="adm-panel-sub">How files are stored and served today.</p></div></div>
          <dl className="feat-kv">
            <dt>Driver</dt><dd>{config.driver} disk</dd>
            <dt>Directory</dt><dd><code>{config.mediaDir}</code></dd>
            <dt>Max voice upload</dt><dd>{formatBytes(config.maxVoiceBytes)}</dd>
            <dt>Public URL</dt><dd>{config.publicBase}</dd>
            <dt>Object storage (S3/R2)</dt><dd>{config.s3Available ? 'Available' : 'Not configured — mount a shared volume and front /api/media with a CDN for multi-server deployments'}</dd>
          </dl>
        </section>
      ) : null}
    </>
  );
}

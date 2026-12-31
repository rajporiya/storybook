import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { ChevronDownIcon, LibraryIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon, UsersIcon } from '../dashboard/icons';
import { setToken } from '../dashboard/api';
import {
  AdminApiError,
  adminApi,
  clearAdminToken,
  formatBytes,
  formatDate,
  formatLimitMb,
  type AdminListResponse,
  type AdminRecord,
} from './adminApi';
import {
  AdminBadge,
  AdminConfirm,
  AdminEmpty,
  AdminErrorBanner,
  AdminLoading,
  AdminModal,
  AdminPageHeader,
} from './components';

import { useAdmin } from './context';
import {
  resourceConfigs,
  type AdminField,
  type AdminOption,
  type AdminResourceConfig,
} from './resources';

const PAGE_SIZE = 10;

function toDateTimeInput(value: unknown) {
  if (!value) return '';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formValuesFor(config: AdminResourceConfig, item: AdminRecord | null, options: { families: AdminOption[]; users: AdminOption[] }) {
  if (!item) return config.defaults(options);
  const next: AdminRecord = {};
  for (const field of config.fields) {
    const value = item[field.name];
    if (field.type === 'lines') next[field.name] = Array.isArray(value) ? value.join('\n') : '';
    else if (field.type === 'json') next[field.name] = JSON.stringify(value ?? [], null, 2);
    else if (field.type === 'checkbox') next[field.name] = Boolean(value);
    else if (field.type === 'datetime') next[field.name] = toDateTimeInput(value);
    else next[field.name] = value ?? '';
  }
  return next;
}

function tableValue(config: AdminResourceConfig, item: AdminRecord, key: string) {
  const column = config.columns.find((entry) => entry.key === key);
  if (column?.render) return column.render(item);
  const value = item[key];
  if (value === null || value === undefined || value === '') return <span className="adm-muted">â€”</span>;
  if (key.toLowerCase().endsWith('at')) return formatDate(value);
  return String(value);
}

function FieldControl({
  field,
  value,
  onChange,
  isEditing,
  options,
}: {
  field: AdminField;
  value: unknown;
  onChange: (name: string, value: unknown) => void;
  isEditing: boolean;
  options: { families: AdminOption[]; users: AdminOption[] };
}) {
  const inputValue = value === null || value === undefined ? '' : String(value);
  const type = field.type ?? 'text';

  if (type === 'checkbox') {
    return (
      <label className="adm-check">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(field.name, event.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    );
  }

  return (
    <label className={`adm-field${field.full ? ' is-full' : ''}`}>
      <span className="adm-label">
        {field.label}
        {field.required || (field.requiredOnCreate && !isEditing) ? <span className="adm-required"> *</span> : null}
      </span>

      {type === 'textarea' || type === 'lines' || type === 'json' ? (
        <textarea
          className={`adm-textarea${type === 'json' ? ' adm-code-input' : ''}`}
          rows={type === 'json' ? 9 : field.rows ?? (type === 'lines' ? 4 : 4)}
          placeholder={field.placeholder}
          value={inputValue}
          spellCheck={type !== 'json'}
          onChange={(event) => onChange(field.name, event.target.value)}
        />
      ) : type === 'select' ? (
        <span className="adm-select-wrap">
          <select className="adm-select" value={inputValue} onChange={(event) => onChange(field.name, event.target.value)}>
            {(field.options?.(options) ?? []).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <ChevronDownIcon size={15} className="adm-select-chevron" />
        </span>
      ) : (
        <input
          className="adm-input"
          type={type === 'datetime' ? 'datetime-local' : type}
          placeholder={field.placeholder}
          value={inputValue}
          onChange={(event) => onChange(field.name, event.target.value)}
        />
      )}

      {field.hint ? <span className="adm-help">{field.hint}</span> : null}
    </label>
  );
}

export function AdminResourcePage() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const resourceKey = pathname.split('/').filter(Boolean)[1] ?? '';
  const config = resourceConfigs[resourceKey];
  const { toast } = useAdmin();

  const [items, setItems] = useState<AdminRecord[]>([]);
  const [families, setFamilies] = useState<AdminOption[]>([]);
  const [users, setUsers] = useState<AdminOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [familyFilter, setFamilyFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  const [values, setValues] = useState<AdminRecord>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [storageTarget, setStorageTarget] = useState<AdminRecord | null>(null);
  const [storageInput, setStorageInput] = useState('');
  const [storageError, setStorageError] = useState('');
  const [storageSaving, setStorageSaving] = useState(false);
  const [supportTarget, setSupportTarget] = useState<AdminRecord | null>(null);
  const [supportBusy, setSupportBusy] = useState('');
  const [supportError, setSupportError] = useState('');

  const options = useMemo(() => ({ families, users }), [families, users]);

  const authError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return true;
      }
      return false;
    },
    [navigate],
  );

  const load = useCallback(
    async (quiet = false) => {
      if (!config) return;
      if (!quiet) setLoading(true);
      setError('');
      try {
        const [list, familyList, userList] = await Promise.all([
          adminApi<AdminListResponse>(`/${config.key}`),
          adminApi<AdminListResponse>('/families'),
          adminApi<AdminListResponse>('/users'),
        ]);
        setItems(list.items);
        setFamilies(familyList.items.map((item) => ({ value: item.id, label: item.name })));
        setUsers(userList.items.map((item) => ({ value: item.id, label: `${item.name} â€” ${item.email}` })));
      } catch (err: any) {
        if (authError(err)) return;
        setError(err?.message ?? `Could not load ${config.label.toLowerCase()}.`);
      } finally {
        setLoading(false);
      }
    },
    [authError, config, toast],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSearch('');
    setFamilyFilter('all');
    setPage(1);
    setFormOpen(false);
    setEditing(null);
    setDeleteTarget(null);
    setStorageTarget(null);
    setStorageError('');
    setSupportTarget(null);
    setSupportError('');
    setSupportBusy('');
  }, [resourceKey]);

  const openCreate = useCallback(() => {
    if (!config) return;
    setEditing(null);
    setValues(config.defaults(options));
    setFormError('');
    setFormOpen(true);
  }, [config, options]);

  useEffect(() => {
    if (loading || !config) return;
    if (new URLSearchParams(window.location.search).get('new') !== '1') return;
    window.history.replaceState({}, '', `/admin/${config.key}`);
    openCreate();
  }, [loading, config, openCreate]);

  const openEdit = (item: AdminRecord) => {
    if (!config) return;
    setEditing(item);
    setValues(formValuesFor(config, item, options));
    setFormError('');
    setFormOpen(true);
  };

  const updateValue = (name: string, value: unknown) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!config) return;
    setFormError('');

    for (const field of config.fields) {
      const required = field.required || (field.requiredOnCreate && !editing);
      if (!required) continue;
      if (field.type === 'checkbox') continue;
      const value = values[field.name];
      if (value === undefined || value === null || String(value).trim() === '') {
        setFormError(`${field.label} is required.`);
        return;
      }
    }

    const payload: AdminRecord = {};
    try {
      for (const field of config.fields) {
        const value = values[field.name];
        let next = value;
        if (field.type === 'lines') {
          next = String(value ?? '')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
        } else if (field.type === 'json') {
          const text = String(value ?? '').trim() || '[]';
          const parsed = JSON.parse(text);
          if (!Array.isArray(parsed)) throw new Error(`${field.label} must be a JSON array.`);
          next = parsed;
        } else if (field.type === 'datetime') {
          next = value ? new Date(String(value)).toISOString() : '';
        } else if (field.type === 'checkbox') {
          next = Boolean(value);
        } else if (field.type === 'number') {
          if (value === '' || value === null || value === undefined) {
            next = field.nullable ? null : 0;
          } else {
            const parsed = Number(value);
            if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${field.label} must be a positive number.`);
            next = Math.round(parsed);
          }
        } else if (field.type === 'select' && field.nullable && (value === '' || value === undefined)) {
          next = null;
        }
        if (field.name === 'password' && editing && !next) continue;
        payload[field.name] = next;
      }
    } catch (err: any) {
      setFormError(err?.message ?? 'Check the form and try again.');
      return;
    }

    setSaving(true);
    try {
      await adminApi(editing ? `/${config.key}/${editing.id}` : `/${config.key}`, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setFormOpen(false);
      toast(editing ? `${config.singular[0].toUpperCase()}${config.singular.slice(1)} updated` : `${config.singular[0].toUpperCase()}${config.singular.slice(1)} created`);
      await load(true);
    } catch (err: any) {
      if (authError(err)) return;
      setFormError(err?.message ?? 'Could not save the record.');
    } finally {
      setSaving(false);
    }
  };

  const openStorage = (item: AdminRecord) => {
    setStorageTarget(item);
    setStorageInput(item.storageLimitMb != null ? String(item.storageLimitMb) : '');
    setStorageError('');
  };

  const bumpStorage = (deltaMb: number) => {
    if (!storageTarget) return;
    const typed = Number(storageInput);
    const base =
      storageInput.trim() !== '' && Number.isFinite(typed) && typed > 0
        ? typed
        : Number(storageTarget.effectiveStorageLimitMb ?? storageTarget.planStorageLimitMb ?? 1024);
    setStorageInput(String(Math.max(1, Math.round(base + deltaMb))));
    setStorageError('');
  };

  const saveStorage = async () => {
    if (!storageTarget) return;
    setStorageError('');
    const raw = storageInput.trim();
    let storageLimitMb: number | null = null;
    if (raw !== '') {
      const parsed = Number(raw);
      const minimum = Math.max(1, Number(storageTarget.planStorageLimitMb ?? 1024));
      if (!Number.isFinite(parsed) || parsed < minimum) {
        setStorageError(
          `Enter at least ${formatLimitMb(minimum)}, or leave empty to use the plan default.`,
        );
        return;
      }
      storageLimitMb = Math.round(parsed);
    }
    setStorageSaving(true);
    try {
      await adminApi(`/users/${storageTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ storageLimitMb }),
      });
      setStorageTarget(null);
      toast(
        storageLimitMb
          ? `Storage limit set to ${formatLimitMb(storageLimitMb)}`
          : 'Storage limit reset to the plan default',
      );
      await load(true);
    } catch (err: any) {
      if (authError(err)) return;
      setStorageError(err?.message ?? 'Could not update the storage limit.');
    } finally {
      setStorageSaving(false);
    }
  };

  const openSupport = (item: AdminRecord) => {
    setSupportTarget(item);
    setSupportError('');
    setSupportBusy('');
  };

  const impersonate = async () => {
    if (!supportTarget || supportBusy) return;
    setSupportError('');
    setSupportBusy('impersonate');
    try {
      const payload = await adminApi<{ token: string; user: { id: string; name: string; email: string } }>(
        `/users/${supportTarget.id}/impersonate`,
        { method: 'POST' },
      );
      window.localStorage.setItem(
        'zippix.admin.impersonating',
        JSON.stringify({
          name: payload.user.name,
          email: payload.user.email,
          userId: payload.user.id,
          startedAt: Date.now(),
          expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        }),
      );
      setToken(payload.token);
      window.location.assign('/dashboard/our-family');
    } catch (err: any) {
      if (authError(err)) return;
      setSupportError(err?.message ?? 'Could not start the support session.');
      setSupportBusy('');
    }
  };

  const forceLogout = async () => {
    if (!supportTarget || supportBusy) return;
    setSupportError('');
    setSupportBusy('force-logout');
    try {
      await adminApi(`/users/${supportTarget.id}/force-logout`, { method: 'POST' });
      toast('All sessions for that user have been signed out');
      await load(true);
    } catch (err: any) {
      if (authError(err)) return;
      setSupportError(err?.message ?? 'Could not sign out that user.');
    } finally {
      setSupportBusy('');
    }
  };

  const toggleSuspend = async () => {
    if (!supportTarget || supportBusy) return;
    const nextSuspended = !supportTarget.suspended;
    setSupportError('');
    setSupportBusy('suspend');
    try {
      await adminApi(`/users/${supportTarget.id}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ suspended: nextSuspended }),
      });
      setSupportTarget((current) => (current ? { ...current, suspended: nextSuspended } : current));
      toast(nextSuspended ? 'Account suspended and sessions revoked' : 'Account reactivated');
      await load(true);
    } catch (err: any) {
      if (authError(err)) return;
      setSupportError(err?.message ?? 'Could not update the account status.');
    } finally {
      setSupportBusy('');
    }
  };

  const remove = async () => {
    if (!config || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi(`/${config.key}/${deleteTarget.id}`, { method: 'DELETE' });
      const deletedLabel = deleteTarget[config.labelKey];
      setDeleteTarget(null);
      toast(`${deletedLabel ? `â€œ${deletedLabel}â€ ` : ''}${config.singular} deleted`);
      await load(true);
    } catch (err: any) {
      if (authError(err)) return;
      toast(err?.message ?? 'Could not delete the record.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    if (!config) return [];
    const query = search.trim().toLowerCase();
    let list = items;
    if (query) {
      list = list.filter((item) =>
        config.searchKeys.some((key) => String(item[key] ?? '').toLowerCase().includes(query)),
      );
    }
    if (config.familyScoped && familyFilter !== 'all') {
      list = list.filter((item) => String(item.familyId) === familyFilter);
    }
    return list;
  }, [config, items, search, familyFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const from = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, filtered.length);

  if (!config) {
    return (
      <>
        <AdminPageHeader eyebrow="Admin" title="Section not found" description="That administration section does not exist." />
        <div className="adm-panel">
          <AdminEmpty
            title="Nothing to manage here"
            description="Choose a section from the sidebar or return to the overview."
            action={<a className="adm-button adm-button-primary" href="/admin">Back to overview</a>}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="Admin Â· Records"
        title={config.label}
        description={config.description}
        actions={
          <>
            <AdminBadge tone="neutral">{items.length} total</AdminBadge>
            <button type="button" className="adm-button adm-button-primary" onClick={openCreate}>
              <PlusIcon size={16} />
              {config.addLabel ?? `New ${config.singular}`}
            </button>
          </>
        }
      />

      <section className="adm-table-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <span className="adm-search-wrap">
              <SearchIcon size={17} className="adm-search-icon" />
              <input
                className="adm-search"
                placeholder={`Search ${config.label.toLowerCase()}â€¦`}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </span>
            {config.familyScoped ? (
              <span className="adm-select-wrap">
                <select
                  className="adm-select"
                  value={familyFilter}
                  onChange={(event) => {
                    setFamilyFilter(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All families</option>
                  {families.map((family) => (
                    <option key={family.value} value={family.value}>{family.label}</option>
                  ))}
                </select>
                <ChevronDownIcon size={15} className="adm-select-chevron" />
              </span>
            ) : null}
          </div>
          <span className="adm-toolbar-note">
            {filtered.length !== items.length ? `${filtered.length} matching records` : 'All records'}
          </span>
        </div>

        {loading ? (
          <AdminLoading label={`Loading ${config.label.toLowerCase()}â€¦`} />
        ) : error ? (
          <AdminEmpty
            icon={<SearchIcon size={22} />}
            title="Could not load this section"
            description={error}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        ) : visible.length === 0 ? (
          <AdminEmpty
            icon={<config.icon size={22} />}
            title={items.length ? 'No matching records' : `No ${config.label.toLowerCase()} yet`}
            description={
              items.length
                ? 'Try a different search or family filter.'
                : `Create the first ${config.singular} to get started.`
            }
            action={
              items.length ? (
                <button type="button" className="adm-button adm-button-ghost" onClick={() => { setSearch(''); setFamilyFilter('all'); }}>
                  Clear filters
                </button>
              ) : (
                <button type="button" className="adm-button adm-button-primary" onClick={openCreate}>
                  <PlusIcon size={15} /> {config.addLabel ?? `New ${config.singular}`}
                </button>
              )
            }
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  {config.columns.map((column) => (
                    <th key={column.key} className={column.align === 'right' ? 'is-right' : undefined}>{column.label}</th>
                  ))}
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    {config.columns.map((column) => (
                      <td key={column.key} className={column.align === 'right' ? 'is-right' : undefined}>
                        {tableValue(config, item, column.key)}
                      </td>
                    ))}
                    <td className="is-right">
                      <div className="adm-table-actions">
                        {config.key === 'users' ? (
                          <>
                            <button
                              type="button"
                              className="adm-icon-button"
                              onClick={() => openSupport(item)}
                              aria-label="Support tools"
                              title="Support tools"
                            >
                              <UsersIcon size={16} />
                            </button>
                            <button
                              type="button"
                              className="adm-icon-button"
                              onClick={() => openStorage(item)}
                              aria-label="Increase storage limit"
                              title="Increase storage limit"
                            >
                              <LibraryIcon size={16} />
                            </button>
                          </>
                        ) : null}
                        <button type="button" className="adm-icon-button" onClick={() => openEdit(item)} aria-label={`Edit ${config.singular}`}>
                          <PencilIcon size={16} />
                        </button>
                        <button type="button" className="adm-icon-button adm-icon-button-danger" onClick={() => setDeleteTarget(item)} aria-label={`Delete ${config.singular}`}>
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && filtered.length > 0 ? (
          <div className="adm-table-footer">
            <span>Showing {from}â€“{to} of {filtered.length}</span>
            <div className="adm-pager">
              <button type="button" className="adm-pager-button" disabled={currentPage <= 1} onClick={() => setPage(Math.max(1, currentPage - 1))}>
                Previous
              </button>
              <span>{currentPage} / {totalPages}</span>
              <button type="button" className="adm-pager-button" disabled={currentPage >= totalPages} onClick={() => setPage(Math.min(totalPages, currentPage + 1))}>
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <AdminModal
        open={formOpen}
        title={`${editing ? 'Edit' : 'Create'} ${config.singular}`}
        subtitle={editing ? `Update â€œ${String(editing[config.labelKey] ?? config.singular)}â€.` : `Add a new ${config.singular} to the platform.`}
        onClose={() => {
          if (!saving) setFormOpen(false);
        }}
        busy={saving}
        wide={config.fields.length > 6}
        footer={
          <>
            <button type="button" className="adm-button adm-button-ghost" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="adm-resource-form" className="adm-button adm-button-primary" disabled={saving}>
              {saving ? 'Savingâ€¦' : editing ? 'Save changes' : `Create ${config.singular}`}
            </button>
          </>
        }
      >
        <form id="adm-resource-form" onSubmit={(event) => void save(event)}>
          {formError ? <AdminErrorBanner message={formError} /> : null}
          <div className="adm-form-grid">
            {config.fields.map((field) => (
              <FieldControl
                key={field.name}
                field={field}
                value={values[field.name]}
                onChange={updateValue}
                isEditing={Boolean(editing)}
                options={options}
              />
            ))}
          </div>
        </form>
      </AdminModal>

      <AdminConfirm
        open={Boolean(deleteTarget)}
        title={`Delete ${config.singular}?`}
        message={
          deleteTarget
            ? `You are about to delete â€œ${String(deleteTarget[config.labelKey] ?? config.singular)}â€. ${config.deleteWarning}`
            : config.deleteWarning
        }
        busy={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void remove()}
      />

      <AdminModal
        open={Boolean(storageTarget)}
        title="Increase storage limit"
        subtitle={
          storageTarget
            ? `Adjust the storage limit for ${storageTarget.name} (${storageTarget.email}).`
            : undefined
        }
        onClose={() => {
          if (!storageSaving) setStorageTarget(null);
        }}
        busy={storageSaving}
        footer={
          <>
            <button
              type="button"
              className="adm-button adm-button-ghost"
              onClick={() => setStorageTarget(null)}
              disabled={storageSaving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="adm-button adm-button-primary"
              onClick={() => void saveStorage()}
              disabled={storageSaving}
            >
              {storageSaving ? 'Savingâ€¦' : 'Save storage limit'}
            </button>
          </>
        }
      >
        {storageTarget ? (
          <div className="adm-storage-modal">
            {storageError ? <AdminErrorBanner message={storageError} /> : null}
            <div className="adm-storage-summary">
              <div>
                <span>Plan default</span>
                <strong>{formatLimitMb(Number(storageTarget.planStorageLimitMb ?? 1024))}</strong>
              </div>
              <div>
                <span>Current limit</span>
                <strong>{formatLimitMb(Number(storageTarget.effectiveStorageLimitMb ?? 0))}</strong>
              </div>
              <div>
                <span>Userâ€™s content</span>
                <strong>{formatBytes(Number(storageTarget.storageUsedBytes ?? 0))}</strong>
              </div>
              <div>
                <span>Family total</span>
                <strong>{formatBytes(Number(storageTarget.familyStorageUsedBytes ?? 0))}</strong>
              </div>
            </div>
            <div className="adm-storage-quick">
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpStorage(1024)}>
                +1 GB
              </button>
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpStorage(5120)}>
                +5 GB
              </button>
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpStorage(10240)}>
                +10 GB
              </button>
              <button
                type="button"
                className="adm-button adm-button-ghost"
                onClick={() => {
                  setStorageInput('');
                  setStorageError('');
                }}
              >
                Reset to plan default
              </button>
            </div>
            <label className="adm-field">
              <span className="adm-label">New storage limit (MB)</span>
              <input
                className="adm-input"
                type="number"
                min={1}
                step={1}
                placeholder={`Plan default Â· ${formatLimitMb(Number(storageTarget.planStorageLimitMb ?? 1024))}`}
                value={storageInput}
                onChange={(event) => setStorageInput(event.target.value)}
              />
              <span className="adm-help">
                Leave empty to reset this user to their planâ€™s default limit. The familyâ€™s shared storage cap is the
                highest limit among its members.
              </span>
            </label>
          </div>
        ) : null}
      </AdminModal>

      <AdminModal
        open={Boolean(supportTarget)}
        title="Support tools"
        subtitle={supportTarget ? `${supportTarget.name} Â· ${supportTarget.email}` : undefined}
        onClose={() => {
          if (!supportBusy) setSupportTarget(null);
        }}
        busy={Boolean(supportBusy)}
        footer={
          <button type="button" className="adm-button adm-button-ghost" onClick={() => setSupportTarget(null)} disabled={Boolean(supportBusy)}>
            Close
          </button>
        }
      >
        {supportTarget ? (
          <div className="adm-support">
            {supportError ? <AdminErrorBanner message={supportError} /> : null}
            <div className="adm-support-status">
              <AdminBadge tone={supportTarget.suspended ? 'danger' : 'success'}>
                {supportTarget.suspended ? 'Suspended' : 'Active'}
              </AdminBadge>
              <span>{supportTarget.familyName}{supportTarget.familyId ? ` Â· ${supportTarget.familyRole}` : ''}</span>
              {supportTarget.suspended && supportTarget.suspendedAt ? (
                <span>Suspended {formatDate(supportTarget.suspendedAt)}</span>
              ) : null}
            </div>
            <div className="adm-support-grid">
              <article className="adm-support-card">
                <strong>Sign in as user</strong>
                <p>Open StoryBook as {supportTarget.name} for support. Your admin session stays saved in this browser.</p>
                <button
                  type="button"
                  className="adm-button adm-button-primary"
                  disabled={Boolean(supportBusy) || Boolean(supportTarget.suspended)}
                  onClick={() => void impersonate()}
                >
                  {supportBusy === 'impersonate' ? 'Openingâ€¦' : 'Open user dashboard'}
                </button>
                {supportTarget.suspended ? (
                  <span className="adm-help">Reactivate the account to sign in as them.</span>
                ) : null}
              </article>
              <article className="adm-support-card">
                <strong>Force logout</strong>
                <p>Sign this user out of every device immediately by revoking all current sessions.</p>
                <button
                  type="button"
                  className="adm-button adm-button-ghost"
                  disabled={Boolean(supportBusy)}
                  onClick={() => void forceLogout()}
                >
                  {supportBusy === 'force-logout' ? 'Signing outâ€¦' : 'Sign out all sessions'}
                </button>
              </article>
              <article className="adm-support-card">
                <strong>{supportTarget.suspended ? 'Reactivate account' : 'Suspend account'}</strong>
                <p>
                  {supportTarget.suspended
                    ? 'Restore access so this user can log in and use StoryBook again.'
                    : 'Block sign-in and end active sessions. Family content stays intact.'}
                </p>
                <button
                  type="button"
                  className={`adm-button ${supportTarget.suspended ? 'adm-button-primary' : 'adm-button-danger-solid'}`}
                  disabled={Boolean(supportBusy)}
                  onClick={() => void toggleSuspend()}
                >
                  {supportBusy === 'suspend'
                    ? 'Updatingâ€¦'
                    : supportTarget.suspended
                      ? 'Reactivate account'
                      : 'Suspend account'}
                </button>
              </article>
            </div>
          </div>
        ) : null}
      </AdminModal>
    </>
  );
}

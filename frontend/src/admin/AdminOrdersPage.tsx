import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDate, formatMoney } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type Order = {
  id: string;
  familyId: string | null;
  familyName: string;
  orderedByName: string;
  orderedByEmail: string;
  product: string;
  quantity: number;
  amount: number;
  currency: string;
  status: string;
  paymentId: string;
  trackingNumber: string;
  notes: string;
  shipping: { name?: string; phone?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string; country?: string };
  createdAt: string;
};

type FamilyOption = { id: string; name: string };

const PRODUCT_LABELS: Record<string, string> = { memory_book: 'Memory book', canvas: 'Canvas print', acrylic: 'Acrylic print', other: 'Other keepsake' };
const STATUSES = ['placed', 'processing', 'shipped', 'delivered', 'cancelled'];

const EMPTY = {
  familyId: '',
  orderedByName: '',
  orderedByEmail: '',
  product: 'memory_book',
  quantity: '1',
  rupees: '399',
  shippingName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pincode: '',
  notes: '',
};

export function AdminOrdersPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [families, setFamilies] = useState<FamilyOption[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState<Record<string, { status: string; trackingNumber: string }>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [orderPayload, familyPayload] = await Promise.all([
        adminApi<{ items: Order[] }>('/print-orders'),
        adminApi<{ items: FamilyOption[] }>('/families'),
      ]);
      setOrders(orderPayload.items);
      setFamilies(familyPayload.items ?? []);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load print orders');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const setField = (key: keyof typeof EMPTY, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const createOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await adminApi('/print-orders', {
        method: 'POST',
        body: JSON.stringify({
          familyId: form.familyId || null,
          orderedByName: form.orderedByName.trim(),
          orderedByEmail: form.orderedByEmail.trim(),
          product: form.product,
          quantity: Number(form.quantity) || 1,
          amount: Math.round((Number(form.rupees) || 0) * 100),
          status: 'placed',
          notes: form.notes.trim(),
          shipping: {
            name: form.shippingName || form.orderedByName,
            phone: form.phone,
            line1: form.line1,
            line2: form.line2,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
          },
        }),
      });
      setForm({ ...EMPTY });
      toast('Print order created');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create that order');
    } finally {
      setSaving(false);
    }
  };

  const saveOrder = async (order: Order) => {
    const changes = draft[order.id];
    if (!changes) return;
    try {
      await adminApi(`/print-orders/${order.id}`, { method: 'PATCH', body: JSON.stringify(changes) });
      setOrders((current) => current.map((item) => (item.id === order.id ? { ...item, ...changes } : item)));
      setDraft((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      toast('Order updated');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that order');
    }
  };

  const deleteOrder = async (order: Order) => {
    if (!window.confirm(`Delete the print order for ${order.orderedByName || order.orderedByEmail || order.familyName}?`)) return;
    try {
      await adminApi(`/print-orders/${order.id}`, { method: 'DELETE' });
      setOrders((current) => current.filter((item) => item.id !== order.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that order');
    }
  };

  const visible = orders.filter((order) => !filter || order.status === filter);
  const counts = STATUSES.map((status) => ({ status, count: orders.filter((order) => order.status === status).length }));

  if (loading && !orders.length) return <AdminLoading label="Loading print orders…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="Print keepsakes"
        title="Print orders"
        description="Queue for printed memory books, canvases and acrylic keepsakes: customer, shipping address, payment reference, fulfilment status and tracking number."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <div className="feat-row" style={{ marginBottom: 14 }}>
        <button type="button" className={`feat-kind${filter === '' ? ' is-active' : ''}`} onClick={() => setFilter('')}>All ({orders.length})</button>
        {counts.map((item) => (
          <button type="button" key={item.status} className={`feat-kind${filter === item.status ? ' is-active' : ''}`} onClick={() => setFilter(item.status)}>{item.status} ({item.count})</button>
        ))}
      </div>

      <div className="feat-grid" style={{ alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Orders</h2><p className="adm-panel-sub">Update status and tracking inline; changes are audited.</p></div></div>
          {visible.length ? (
            <div className="feat-stack">
              {visible.map((order) => {
                const change = draft[order.id] ?? { status: order.status, trackingNumber: order.trackingNumber };
                const dirty = change.status !== order.status || change.trackingNumber !== order.trackingNumber;
                return (
                  <article key={order.id} className="feat-version-box feat-stack">
                    <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <strong>{PRODUCT_LABELS[order.product] ?? order.product} × {order.quantity}</strong> · {formatMoney(order.amount, order.currency)}
                        <p style={{ margin: '2px 0 0', fontSize: 13, color: '#334155' }}>
                          {order.orderedByName || order.familyName} {order.orderedByEmail ? `· ${order.orderedByEmail}` : ''} {order.familyId ? <>· <a className="adm-panel-link" href={`/admin/families/${order.familyId}`}>Open family</a></> : null}
                        </p>
                        <small style={{ color: '#64748b' }}>Placed {formatDate(order.createdAt)}</small>
                      </div>
                      <AdminBadge tone={order.status === 'delivered' ? 'success' : order.status === 'shipped' ? 'accent' : order.status === 'cancelled' ? 'neutral' : 'warning'}>{order.status}</AdminBadge>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: '#475569' }}>
                      Ship to: {[order.shipping.name, order.shipping.phone, order.shipping.line1, order.shipping.line2, order.shipping.city, order.shipping.state, order.shipping.pincode, order.shipping.country].filter(Boolean).join(', ') || 'No address yet'}
                      {order.notes ? <><br />Note: {order.notes}</> : null}
                    </p>
                    <div className="feat-row">
                      <select className="feat-input" style={{ maxWidth: 160 }} value={change.status} onChange={(event) => setDraft((current) => ({ ...current, [order.id]: { ...change, status: event.target.value } }))}>
                        {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                      <input className="feat-input" style={{ maxWidth: 230 }} value={change.trackingNumber} onChange={(event) => setDraft((current) => ({ ...current, [order.id]: { ...change, trackingNumber: event.target.value } }))} placeholder="Tracking number" />
                      <button type="button" className="adm-button adm-button-primary" disabled={!dirty} onClick={() => void saveOrder(order)}>Save</button>
                      <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void deleteOrder(order)}>Delete</button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <AdminEmpty title="No print orders" description="Orders created here (or wired to checkout in future) will be queued for printing." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">New print order</h2><p className="adm-panel-sub">Log an order taken over phone, WhatsApp or in person.</p></div></div>
          <form className="feat-stack" onSubmit={createOrder}>
            <label className="feat-label">Family
              <select className="feat-input" value={form.familyId} onChange={(event) => setField('familyId', event.target.value)}>
                <option value="">Not linked to a family</option>
                {families.map((family) => <option key={family.id} value={family.id}>{family.name}</option>)}
              </select>
            </label>
            <div className="feat-inline-form">
              <label className="feat-label">Customer name<input className="feat-input" value={form.orderedByName} onChange={(event) => setField('orderedByName', event.target.value)} placeholder="Full name" /></label>
              <label className="feat-label">Email<input className="feat-input" type="email" value={form.orderedByEmail} onChange={(event) => setField('orderedByEmail', event.target.value)} placeholder="name@example.com" /></label>
            </div>
            <div className="feat-inline-form">
              <label className="feat-label">Product
                <select className="feat-input" value={form.product} onChange={(event) => setField('product', event.target.value)}>
                  {Object.entries(PRODUCT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="feat-label">Quantity<input className="feat-input" type="number" min={1} max={500} value={form.quantity} onChange={(event) => setField('quantity', event.target.value)} /></label>
              <label className="feat-label">Amount (₹)<input className="feat-input" type="number" min={0} value={form.rupees} onChange={(event) => setField('rupees', event.target.value)} /></label>
            </div>
            <div className="feat-inline-form">
              <label className="feat-label">Ship to name<input className="feat-input" value={form.shippingName} onChange={(event) => setField('shippingName', event.target.value)} /></label>
              <label className="feat-label">Phone<input className="feat-input" value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
            </div>
            <label className="feat-label">Address line 1<input className="feat-input" value={form.line1} onChange={(event) => setField('line1', event.target.value)} /></label>
            <label className="feat-label">Address line 2<input className="feat-input" value={form.line2} onChange={(event) => setField('line2', event.target.value)} /></label>
            <div className="feat-inline-form">
              <label className="feat-label">City<input className="feat-input" value={form.city} onChange={(event) => setField('city', event.target.value)} /></label>
              <label className="feat-label">State<input className="feat-input" value={form.state} onChange={(event) => setField('state', event.target.value)} /></label>
              <label className="feat-label">PIN code<input className="feat-input" value={form.pincode} onChange={(event) => setField('pincode', event.target.value)} /></label>
            </div>
            <label className="feat-label">Notes<input className="feat-input" value={form.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="Gift wrap, special instructions…" /></label>
            <div className="feat-row" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="adm-button adm-button-primary" disabled={saving}>{saving ? 'Saving…' : 'Create order'}</button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}

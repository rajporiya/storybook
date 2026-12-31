import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDate, formatDateTime, formatMoney } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type SubscriptionRow = {
  id: string;
  familyName: string;
  familyPlan: string;
  plan: string;
  status: string;
  amount: number;
  currency: string;
  currentEnd: string;
  cancelAtPeriodEnd: boolean;
  couponCode: string;
  createdAt: string;
};

type CouponRow = {
  id: string;
  code: string;
  description: string;
  percentOff: number;
  amountOffPaise: number;
  maxRedemptions: number;
  redeemed: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
};

type InvoiceRow = {
  id: string;
  number: string;
  familyName: string;
  kind: string;
  status: string;
  amount: number;
  currency: string;
  couponCode: string;
  paymentId?: string;
  createdAt: string;
};

type Intelligence = {
  mrrPaise: number;
  arrPaise: number;
  arpuPaise: number;
  ltvPaise: number;
  churnRate: number;
  activeSubscriptions: number;
  payingFamilies: number;
  churned30d: number;
  lifetimeUpgrades: number;
  revenueTotalPaise: number;
  revenue30dPaise: number;
  monthly: { label: string; revenue: number; count: number }[];
  subscriptionStatus: Record<string, number>;
  dunning: {
    failedOrders: { id: string; orderId: string; kind: string; amount: number; currency: string; createdAt: string; familyName: string; familyId: string | null; planStatus: string | null }[];
    pastDueFamilies: number;
    haltedSubscriptions: number;
  };
  pricing: { lifetime: number; monthly: number; yearly: number };
};

type WebhookRow = { id: string; event: string; signatureValid: boolean; status: string; error: string; payloadPreview: string; createdAt: string; processedAt: string | null };
type PaymentRow = { orderId: string; paymentId?: string; familyName?: string; kind?: string; amount?: number; currency?: string; status?: string; createdAt?: string; paidAt?: string };

const STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral' | 'accent'> = {
  active: 'success', paid: 'success', created: 'warning', past_due: 'warning', halted: 'danger', cancelled: 'neutral', expired: 'danger', refunded: 'neutral',
};

export function AdminBillingPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookRow[]>([]);
  const [intel, setIntel] = useState<Intelligence | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [percentOff, setPercentOff] = useState('20');
  const [rupeesOff, setRupeesOff] = useState('');
  const [maxRedemptions, setMaxRedemptions] = useState('0');
  const [expiresAt, setExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState('');

  const [lifetime, setLifetime] = useState('');
  const [monthly, setMonthly] = useState('');
  const [yearly, setYearly] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [subPayload, couponPayload, invoicePayload, payPayload, webhookPayload, intelPayload] = await Promise.all([
        adminApi<{ items: SubscriptionRow[] }>('/subscriptions'),
        adminApi<{ items: CouponRow[] }>('/coupons'),
        adminApi<{ items: InvoiceRow[] }>('/invoices'),
        adminApi<{ items: PaymentRow[] }>('/payments'),
        adminApi<{ items: WebhookRow[] }>('/payments/webhooks'),
        adminApi<Intelligence>('/billing/intelligence'),
      ]);
      setSubscriptions(subPayload.items);
      setCoupons(couponPayload.items);
      setInvoices(invoicePayload.items);
      setPayments(payPayload.items ?? []);
      setWebhooks(webhookPayload.items);
      setIntel(intelPayload);
      setLifetime(String(intelPayload.pricing.lifetime / 100));
      setMonthly(String(intelPayload.pricing.monthly / 100));
      setYearly(String(intelPayload.pricing.yearly / 100));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load billing data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(key);
    try {
      const message = await fn();
      if (message) toast(message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That action failed');
    } finally {
      setBusy('');
    }
  };

  const createCoupon = async (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim() || creating) return;
    setCreating(true);
    try {
      await adminApi('/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim(),
          description: description.trim(),
          percentOff: percentOff ? Number(percentOff) : 0,
          amountOffPaise: rupeesOff ? Math.round(Number(rupeesOff) * 100) : 0,
          maxRedemptions: maxRedemptions ? Number(maxRedemptions) : 0,
          expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
        }),
      });
      setCode('');
      setDescription('');
      setRupeesOff('');
      setExpiresAt('');
      toast('Coupon created');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create that coupon');
    } finally {
      setCreating(false);
    }
  };

  const savePricing = async (event: FormEvent) => {
    event.preventDefault();
    await run('pricing', async () => {
      const payload = await adminApi<{ message: string }>('/payments/pricing', {
        method: 'PUT',
        body: JSON.stringify({
          lifetimePaise: Math.round((Number(lifetime) || 0) * 100),
          monthlyPaise: Math.round((Number(monthly) || 0) * 100),
          yearlyPaise: Math.round((Number(yearly) || 0) * 100),
        }),
      });
      return payload.message;
    });
  };

  const refundOrder = async (orderId: string) => {
    if (!window.confirm(`Refund the payment for order ${orderId}? The family will be downgraded when Razorpay confirms.`)) return;
    await run(`refund-${orderId}`, async () => {
      const payload = await adminApi<{ message: string }>(`/payments/${encodeURIComponent(orderId)}/refund`, { method: 'POST', body: JSON.stringify({}) });
      return payload.message;
    });
  };

  if (loading && !intel) return <AdminLoading label="Loading billing operations…" />;

  const maxMonthly = Math.max(1, ...(intel?.monthly ?? []).map((month) => month.revenue));

  return (
    <>
      <AdminPageHeader
        eyebrow="Revenue & subscription intelligence"
        title="Subscriptions, revenue & coupons"
        description="MRR, ARR, ARPU, LTV and churn; recurring Razorpay subscriptions, editable prices, dunning queue, refunds, coupons, invoices and the webhook event log with replay."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      {error ? <div className="adm-panel"><AdminEmpty title="Could not load billing" description={error} /></div> : null}

      {intel ? (
        <>
          <section className="adm-stats-grid">
            <AdminStatCard label="MRR" value={formatMoney(intel.mrrPaise, 'INR')} hint={`ARR ${formatMoney(intel.arrPaise, 'INR')} · ${intel.activeSubscriptions} active subscription(s)`} icon={<span>📈</span>} accent />
            <AdminStatCard label="ARPU" value={formatMoney(intel.arpuPaise, 'INR')} hint={`${intel.payingFamilies} paying families`} icon={<span>👥</span>} />
            <AdminStatCard label="LTV (est.)" value={formatMoney(intel.ltvPaise, 'INR')} hint={`Churn ${intel.churnRate}% · ${intel.churned30d} churned in 30d`} icon={<span>💎</span>} />
            <AdminStatCard label="Revenue" value={formatMoney(intel.revenueTotalPaise, 'INR')} hint={`${formatMoney(intel.revenue30dPaise, 'INR')} in the last 30 days · ${intel.lifetimeUpgrades} lifetime upgrade(s)`} icon={<span>💰</span>} />
          </section>

          <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
            <section className="adm-panel">
              <div className="adm-panel-head"><div><h2 className="adm-panel-title">Revenue by month</h2><p className="adm-panel-sub">Paid invoices per month (one-time upgrades + subscription charges).</p></div></div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, height: 180, padding: '10px 4px 0' }}>
                {intel.monthly.map((month) => (
                  <div key={month.label} style={{ flex: 1, display: 'grid', justifyItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11.5, color: '#475569', fontWeight: 700 }}>{formatMoney(month.revenue, 'INR')}</span>
                    <div style={{ width: '100%', maxWidth: 56, height: Math.max(6, Math.round((month.revenue / maxMonthly) * 120)), background: 'linear-gradient(180deg,#6366f1,#ec4899)', borderRadius: '10px 10px 4px 4px' }} title={`${month.count} invoices`} />
                    <span style={{ fontSize: 12, color: '#64748b' }}>{month.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="adm-panel">
              <div className="adm-panel-head"><div><h2 className="adm-panel-title">Plans & prices</h2><p className="adm-panel-sub">Live overrides used by checkout immediately (defaults come from env). Super admin only.</p></div></div>
              <form className="feat-stack" onSubmit={savePricing}>
                <div className="feat-inline-form">
                  <label className="feat-label">Lifetime Premium (₹)<input className="feat-input" type="number" min={1} value={lifetime} onChange={(event) => setLifetime(event.target.value)} /></label>
                  <label className="feat-label">Monthly (₹)<input className="feat-input" type="number" min={1} value={monthly} onChange={(event) => setMonthly(event.target.value)} /></label>
                  <label className="feat-label">Yearly (₹)<input className="feat-input" type="number" min={1} value={yearly} onChange={(event) => setYearly(event.target.value)} /></label>
                </div>
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <span className="feat-muted">Checkout opens Razorpay orders/subscriptions with these amounts; existing subscriptions keep their original price.</span>
                  <button type="submit" className="adm-button adm-button-primary" disabled={busy === 'pricing'}>{busy === 'pricing' ? 'Saving…' : 'Save prices'}</button>
                </div>
              </form>
            </section>
          </div>

          <section className="adm-panel" style={{ marginTop: 20 }}>
            <div className="adm-panel-head">
              <div>
                <h2 className="adm-panel-title">Dunning queue — failed or abandoned payments</h2>
                <p className="adm-panel-sub">Unpaid orders older than 30 minutes, plus families with past-due or halted subscriptions: {intel.dunning.pastDueFamilies} past-due family(ies) · {intel.dunning.haltedSubscriptions} halted subscription(s).</p>
              </div>
              <AdminBadge tone={intel.dunning.failedOrders.length ? 'warning' : 'success'}>{intel.dunning.failedOrders.length} unpaid</AdminBadge>
            </div>
            {intel.dunning.failedOrders.length ? (
              <table className="feat-table">
                <thead><tr><th>Family</th><th>Order</th><th>Amount</th><th>Created</th><th /></tr></thead>
                <tbody>
                  {intel.dunning.failedOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.familyId ? <a className="adm-panel-link" href={`/admin/families/${order.familyId}`}>{order.familyName}</a> : order.familyName}{order.planStatus ? <><br /><AdminBadge tone="warning">{order.planStatus}</AdminBadge></> : null}</td>
                      <td><code style={{ fontSize: 11.5 }}>{order.orderId}</code> · {order.kind}</td>
                      <td>{formatMoney(order.amount, order.currency)}</td>
                      <td>{formatDateTime(order.createdAt)}</td>
                      <td><button type="button" className="adm-button adm-button-primary" disabled={busy === `nudge-${order.orderId}`} onClick={() => void run(`nudge-${order.orderId}`, async () => {
                        const payload = await adminApi<{ message: string }>(`/payments/dunning/${encodeURIComponent(order.orderId)}/nudge`, { method: 'POST' });
                        return payload.message;
                      })}>{busy === `nudge-${order.orderId}` ? 'Sending…' : 'Send reminder'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <AdminEmpty title="No unpaid orders waiting" description="Abandoned checkouts appear here after 30 minutes so you can nudge them." />}
          </section>

          <section className="adm-panel" style={{ marginTop: 20 }}>
            <div className="adm-panel-head"><div><h2 className="adm-panel-title">Paid orders & refunds</h2><p className="adm-panel-sub">Paid one-time orders and signups. Refunds call Razorpay and mark invoices refunded.</p></div></div>
            {payments.filter((payment) => payment.status === 'paid').length ? (
              <table className="feat-table">
                <thead><tr><th>Order</th><th>Family</th><th>Kind</th><th>Amount</th><th>Paid</th><th /></tr></thead>
                <tbody>
                  {payments.filter((payment) => payment.status === 'paid').slice(0, 40).map((payment) => (
                    <tr key={payment.orderId}>
                      <td><code style={{ fontSize: 11.5 }}>{payment.orderId}</code><br /><small style={{ color: '#64748b' }}>{payment.paymentId || '—'}</small></td>
                      <td>{payment.familyName || '—'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{payment.kind}</td>
                      <td>{formatMoney(payment.amount ?? 0, payment.currency ?? 'INR')}</td>
                      <td>{formatDate(payment.paidAt ?? payment.createdAt)}</td>
                      <td><button type="button" className="adm-button adm-button-ghost" disabled={busy === `refund-${payment.orderId}`} onClick={() => void refundOrder(payment.orderId)}>Refund</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <AdminEmpty title="No paid orders yet" description="Paid orders appear here with a one-click refund." />}
          </section>
        </>
      ) : null}

      <div className="feat-grid" style={{ alignItems: 'start', marginTop: 20 }}>
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Coupons & gift codes</h2>
              <p className="adm-panel-sub">Apply to one-time upgrades and recurring subscriptions at checkout.</p>
            </div>
            <AdminBadge tone="accent">{coupons.length}</AdminBadge>
          </div>

          <form className="feat-stack" onSubmit={createCoupon} style={{ marginBottom: 18 }}>
            <div className="feat-inline-form">
              <label className="feat-label">Code<input className="feat-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="DIWALI20" required /></label>
              <label className="feat-label">% off<input className="feat-input" type="number" min={0} max={100} value={percentOff} onChange={(event) => setPercentOff(event.target.value)} /></label>
              <label className="feat-label">or ₹ off<input className="feat-input" type="number" min={0} value={rupeesOff} onChange={(event) => setRupeesOff(event.target.value)} /></label>
              <label className="feat-label">Max uses (0=∞)<input className="feat-input" type="number" min={0} value={maxRedemptions} onChange={(event) => setMaxRedemptions(event.target.value)} /></label>
              <label className="feat-label">Expires<input className="feat-input" type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
            </div>
            <div className="feat-inline-form">
              <label className="feat-label" style={{ flex: '1 1 320px' }}>Description<input className="feat-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Festival offer for Indian families" /></label>
              <button type="submit" className="adm-button adm-button-primary" disabled={creating || !code.trim()} style={{ flex: '0 0 auto' }}>
                {creating ? 'Creating…' : 'Create coupon'}
              </button>
            </div>
          </form>

          {coupons.length ? (
            <table className="feat-table">
              <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Expires</th><th>Status</th><th /></tr></thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr key={coupon.id}>
                    <td><strong>{coupon.code}</strong><br /><small style={{ color: '#64748b' }}>{coupon.description || '—'}</small></td>
                    <td>{coupon.percentOff ? `${coupon.percentOff}%` : formatMoney(coupon.amountOffPaise, 'INR')} off</td>
                    <td>{coupon.redeemed}{coupon.maxRedemptions ? ` / ${coupon.maxRedemptions}` : ''}</td>
                    <td>{coupon.expiresAt ? formatDate(coupon.expiresAt) : 'Never'}</td>
                    <td><AdminBadge tone={coupon.active ? 'success' : 'neutral'}>{coupon.active ? 'Active' : 'Off'}</AdminBadge></td>
                    <td>
                      <div className="feat-row">
                        <button type="button" className="adm-button adm-button-ghost" onClick={() => void run(`coupon-${coupon.id}`, async () => {
                          await adminApi(`/coupons/${coupon.id}`, { method: 'PATCH', body: JSON.stringify({ active: !coupon.active }) });
                          return coupon.active ? 'Coupon turned off' : 'Coupon turned on';
                        })}>{coupon.active ? 'Turn off' : 'Turn on'}</button>
                        <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void run(`coupon-del-${coupon.id}`, async () => {
                          await adminApi(`/coupons/${coupon.id}`, { method: 'DELETE' });
                          return 'Coupon deleted';
                        })}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <AdminEmpty title="No coupons yet" description="Create your first promo code above." />
          )}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Recurring subscriptions</h2>
              <p className="adm-panel-sub">Live Razorpay subscription plans attached to families.</p>
            </div>
            <AdminBadge tone="accent">{subscriptions.length}</AdminBadge>
          </div>
          {subscriptions.length ? (
            <table className="feat-table">
              <thead><tr><th>Family</th><th>Plan</th><th>Amount</th><th>Renews</th><th>Status</th><th /></tr></thead>
              <tbody>
                {subscriptions.map((subscription) => (
                  <tr key={subscription.id}>
                    <td><strong>{subscription.familyName}</strong><br /><small style={{ color: '#64748b' }}>Family on {subscription.familyPlan}</small></td>
                    <td style={{ textTransform: 'capitalize' }}>{subscription.plan}</td>
                    <td>{formatMoney(subscription.amount, subscription.currency)}{subscription.couponCode ? <><br /><small style={{ color: '#64748b' }}>Code {subscription.couponCode}</small></> : null}</td>
                    <td>{formatDate(subscription.currentEnd)}{subscription.cancelAtPeriodEnd ? <><br /><small style={{ color: '#b45309' }}>Cancels at period end</small></> : null}</td>
                    <td><AdminBadge tone={STATUS_TONE[subscription.status] ?? 'neutral'}>{subscription.status}</AdminBadge></td>
                    <td>
                      {!subscription.cancelAtPeriodEnd && ['active', 'created', 'past_due'].includes(subscription.status) ? (
                        <button type="button" className="adm-button adm-button-ghost" onClick={() => void run(`cancel-${subscription.id}`, async () => {
                          if (!window.confirm(`Cancel ${subscription.familyName}'s ${subscription.plan} subscription at the end of the current period?`)) return undefined;
                          await adminApi(`/subscriptions/${subscription.id}/cancel`, { method: 'POST' });
                          return 'Subscription set to cancel at period end';
                        })}>Cancel</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <AdminEmpty title="No subscriptions yet" description="Families who choose monthly or yearly billing will appear here." />
          )}
        </section>
      </div>

      <div className="feat-grid" style={{ alignItems: 'start', marginTop: 20 }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Invoices</h2><p className="adm-panel-sub">Every paid order, subscription charge and gift code redemption gets an invoice number.</p></div><AdminBadge tone="neutral">{invoices.length}</AdminBadge></div>
          {invoices.length ? (
            <table className="feat-table">
              <thead><tr><th>Invoice</th><th>Family</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {invoices.slice(0, 30).map((invoice) => (
                  <tr key={invoice.id}>
                    <td><strong>{invoice.number}</strong></td>
                    <td>{invoice.familyName}</td>
                    <td style={{ textTransform: 'capitalize' }}>{invoice.kind}</td>
                    <td>{formatMoney(invoice.amount, invoice.currency)}</td>
                    <td><AdminBadge tone={STATUS_TONE[invoice.status] ?? 'neutral'}>{invoice.status}</AdminBadge></td>
                    <td>{formatDate(invoice.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <AdminEmpty title="No invoices yet" description="Invoices are created automatically when a payment succeeds." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Razorpay webhook log</h2><p className="adm-panel-sub">Every webhook call is stored with signature status; failed or skipped events can be replayed safely.</p></div><AdminBadge tone="neutral">{webhooks.length}</AdminBadge></div>
          {webhooks.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="feat-table">
                <thead><tr><th>Event</th><th>Status</th><th>Received</th><th /></tr></thead>
                <tbody>
                  {webhooks.slice(0, 30).map((event) => (
                    <tr key={event.id}>
                      <td><strong>{event.event}</strong>{!event.signatureValid ? <><br /><AdminBadge tone="danger">bad signature</AdminBadge></> : null}{event.error ? <div style={{ color: '#be123c', fontSize: 12 }}>{event.error}</div> : null}<br /><small style={{ color: '#64748b' }}>{event.payloadPreview.slice(0, 90)}…</small></td>
                      <td><AdminBadge tone={event.status === 'processed' ? 'success' : event.status === 'failed' ? 'danger' : event.status === 'replayed' ? 'accent' : 'warning'}>{event.status}</AdminBadge></td>
                      <td>{formatDateTime(event.createdAt)}</td>
                      <td><button type="button" className="adm-button adm-button-ghost" disabled={busy === `replay-${event.id}`} onClick={() => void run(`replay-${event.id}`, async () => {
                        const payload = await adminApi<{ message: string }>(`/payments/webhooks/${event.id}/replay`, { method: 'POST' });
                        return payload.message;
                      })}>Replay</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <AdminEmpty title="No webhook events yet" description="Configure Razorpay to call /api/payments/webhook — each event will be logged here." />}
        </section>
      </div>
    </>
  );
}

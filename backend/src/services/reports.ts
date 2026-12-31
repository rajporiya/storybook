import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { Memory } from '../models/Memory.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { PublicStory } from '../models/PublicStory.js';
import { Book } from '../models/Book.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { NotificationCampaign } from '../models/NotificationCampaign.js';
import { ScheduledReport } from '../models/ScheduledReport.js';
import { ReportRun } from '../models/ReportRun.js';
import { resolveAudience } from './segments.js';
import { sendBroadcastEmail } from './email.js';
import { sendPushToUsers } from './webpush.js';
import { renderKpiPdf } from './pdf.js';
import { isFamilyPremium } from './trial.js';

const DAY = 24 * 60 * 60 * 1000;

export async function computeKpis() {
  const now = Date.now();
  const dayAgo = new Date(now - DAY);
  const weekAgo = new Date(now - 7 * DAY);
  const monthAgo = new Date(now - 30 * DAY);
  const [
    users,
    dau,
    wau,
    mau,
    newUsers7d,
    families,
    premiumFamilies,
    newFamilies7d,
    memories,
    voiceNotes,
    guestContributions,
    pendingGuest,
    publicStories,
    readyBooks,
    media,
    invoices,
    subscriptions,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ lastActiveAt: { $gte: dayAgo } }),
    User.countDocuments({ lastActiveAt: { $gte: weekAgo } }),
    User.countDocuments({ lastActiveAt: { $gte: monthAgo } }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    Family.countDocuments(),
    Family.countDocuments({ plan: 'premium' }),
    Family.countDocuments({ createdAt: { $gte: weekAgo } }),
    Memory.countDocuments(),
    VoiceNote.countDocuments(),
    GuestContribution.countDocuments({ invite: { $ne: null } }),
    GuestContribution.countDocuments({ status: 'pending' }),
    PublicStory.countDocuments({ status: 'approved' }),
    Book.countDocuments({ status: 'ready' }),
    MediaAsset.aggregate([{ $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: '$bytes' } } }]),
    Invoice.find({ status: 'paid' }).select('amount createdAt').lean(),
    Subscription.find().select('plan status amount createdAt currentEnd').lean(),
  ]);

  const mediaRow = (media as any[])[0] ?? { count: 0, bytes: 0 };
  const revenueTotal = (invoices as any[]).reduce((total, invoice) => total + (Number(invoice.amount) || 0), 0);
  const revenue30d = (invoices as any[])
    .filter((invoice) => new Date(invoice.createdAt).getTime() >= monthAgo.getTime())
    .reduce((total, invoice) => total + (Number(invoice.amount) || 0), 0);
  const activeSubs = (subscriptions as any[]).filter((sub) => ['active', 'created'].includes(sub.status));
  const mrrPaise = activeSubs.reduce((total, sub) => total + (sub.plan === 'yearly' ? Math.round((Number(sub.amount) || 0) / 12) : Number(sub.amount) || 0), 0);
  const churnedSubs = (subscriptions as any[]).filter(
    (sub) => ['cancelled', 'expired', 'halted'].includes(sub.status) && new Date(sub.currentEnd ?? sub.createdAt).getTime() >= monthAgo.getTime(),
  ).length;

  return {
    generatedAt: new Date().toISOString(),
    users,
    dau,
    wau,
    mau,
    newUsers7d,
    families,
    premiumFamilies,
    freeFamilies: Math.max(0, families - premiumFamilies),
    newFamilies7d,
    memories,
    voiceNotes,
    guestContributions,
    pendingGuest,
    publicStories,
    readyBooks,
    mediaFiles: Number(mediaRow.count) || 0,
    mediaBytes: Number(mediaRow.bytes) || 0,
    revenueTotalPaise: revenueTotal,
    revenue30dPaise: revenue30d,
    mrrPaise,
    activeSubscriptions: activeSubs.length,
    churnedSubscriptions30d: churnedSubs,
    invoicesPaid: (invoices as any[]).length,
  };
}

export function formatKpiRows(kpis: Awaited<ReturnType<typeof computeKpis>>): Array<{ label: string; value: string }> {
  const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
  return [
    { label: 'Total accounts', value: kpis.users.toLocaleString() },
    { label: 'Daily active', value: kpis.dau.toLocaleString() },
    { label: 'Weekly active', value: kpis.wau.toLocaleString() },
    { label: 'Monthly active', value: kpis.mau.toLocaleString() },
    { label: 'New accounts (7d)', value: kpis.newUsers7d.toLocaleString() },
    { label: 'Families', value: kpis.families.toLocaleString() },
    { label: 'Premium families', value: kpis.premiumFamilies.toLocaleString() },
    { label: 'New families (7d)', value: kpis.newFamilies7d.toLocaleString() },
    { label: 'Memories', value: kpis.memories.toLocaleString() },
    { label: 'Voice notes', value: kpis.voiceNotes.toLocaleString() },
    { label: 'Guest contributions', value: kpis.guestContributions.toLocaleString() },
    { label: 'Public stories', value: kpis.publicStories.toLocaleString() },
    { label: 'Memory books ready', value: kpis.readyBooks.toLocaleString() },
    { label: 'Media files', value: kpis.mediaFiles.toLocaleString() },
    { label: 'Media stored', value: `${(kpis.mediaBytes / (1024 * 1024)).toFixed(1)} MB` },
    { label: 'Revenue (total)', value: inr(kpis.revenueTotalPaise) },
    { label: 'Revenue (30d)', value: inr(kpis.revenue30dPaise) },
    { label: 'MRR', value: inr(kpis.mrrPaise) },
    { label: 'Active subscriptions', value: kpis.activeSubscriptions.toLocaleString() },
    { label: 'Churned subs (30d)', value: kpis.churnedSubscriptions30d.toLocaleString() },
  ];
}

export function kpisToCsv(rows: Array<{ label: string; value: string }>) {
  const escape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
  return ['Metric,Value', ...rows.map((row) => `${escape(row.label)},${escape(row.value)}`)].join('\n');
}

export function nextRunFor(frequency: 'daily' | 'weekly' | 'monthly', from = new Date()): Date {
  const next = new Date(from);
  if (frequency === 'daily') next.setDate(next.getDate() + 1);
  else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

export async function runScheduledReport(reportId: string) {
  const report = await ScheduledReport.findById(reportId);
  if (!report) throw new Error('Report not found');
  const kpis = await computeKpis();
  const rows = formatKpiRows(kpis);
  const csv = kpisToCsv(rows);
  const token = crypto.randomBytes(16).toString('hex');
  const pdf = renderKpiPdf({
    title: report.name || 'StoryBook platform report',
    subtitle: `${report.section === 'revenue' ? 'Revenue & subscription metrics' : 'Platform KPIs'} · ${report.frequency}`,
    generatedAt: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    rows,
  });
  const run = await ReportRun.create({
    report: report._id,
    name: report.name,
    section: report.section,
    token,
    summary: kpis,
    rows: csv,
    emailedTo: [],
  });
  const attachments = [];
  if (report.format === 'csv' || report.format === 'both') {
    attachments.push({ filename: `storybook-report-${new Date().toISOString().slice(0, 10)}.csv`, content: csv, contentType: 'text/csv' });
  }
  if (report.format === 'pdf' || report.format === 'both') {
    attachments.push({ filename: `storybook-report-${new Date().toISOString().slice(0, 10)}.pdf`, content: pdf, contentType: 'application/pdf' });
  }
  const emailedTo: string[] = [];
  for (const email of report.emails ?? []) {
    if (!email) continue;
    const ok = await sendBroadcastEmail(email, {
      title: `[StoryBook Report] ${report.name}`,
      body: `Your ${report.frequency} report "${report.name}" is attached. Open the live snapshot: ${process.env.APP_URL ?? 'http://localhost:5173'}/report/${token}`,
      meta: { kind: 'report' },
      attachments,
    });
    if (ok) emailedTo.push(email);
  }
  run.emailedTo = emailedTo;
  await run.save();
  report.lastRunAt = new Date();
  report.lastRunId = run._id as any;
  report.nextRunAt = nextRunFor(report.frequency);
  await report.save();
  return run;
}

export async function executeCampaign(campaignId: string) {
  const campaign = await NotificationCampaign.findById(campaignId);
  if (!campaign) throw new Error('Campaign not found');
  if (campaign.status === 'cancelled') return 'cancelled';
  campaign.status = 'sending';
  await campaign.save();
  try {
    const audience = await resolveAudience(campaign.audience, campaign.segment ? String(campaign.segment) : null);
    campaign.stats.targeted = audience.length;
    let sent = 0;
    let failed = 0;
    let pushSent = 0;
    const wantsEmail = campaign.channel === 'email' || campaign.channel === 'both';
    const wantsPush = campaign.channel === 'push' || campaign.channel === 'both';
    const subject = campaign.subject || campaign.name;
    const actionLabel = campaign.actionLabel || 'Open StoryBook';
    const actionUrl = campaign.actionUrl || undefined;

    if (wantsEmail) {
      for (const member of audience.slice(0, 5000)) {
        const ok = await sendBroadcastEmail(member.email, {
          title: subject,
          body: campaign.body,
          actionLabel,
          actionUrl,
          meta: { kind: 'campaign', campaignId: String(campaign._id), userId: member.userId, familyId: member.familyId || null },
        });
        if (ok) sent += 1;
        else failed += 1;
      }
    }
    if (wantsPush) {
      for (const member of audience.slice(0, 5000)) {
        pushSent += await sendPushToUsers([member.userId], {
          title: subject,
          body: campaign.body.slice(0, 200),
          link: campaign.actionUrl || '/dashboard/our-family',
          tag: `campaign-${String(campaign._id)}`,
        });
      }
    }
    campaign.stats.sent = sent;
    campaign.stats.failed = failed;
    campaign.stats.pushSent = pushSent;
    campaign.status = 'sent';
    campaign.sentAt = new Date();
    campaign.lastError = failed && !sent && !pushSent ? 'All sends failed — check email/push configuration' : '';
    await campaign.save();
    return `sent ${sent}, failed ${failed}, push ${pushSent}`;
  } catch (error: any) {
    campaign.status = 'failed';
    campaign.lastError = String(error?.message ?? error).slice(0, 500);
    await campaign.save();
    throw error;
  }
}

export async function recentCampaignOpens(campaignId: string) {
  const rows = await (await import('../models/EmailLog.js')).EmailLog.find({ campaignId }).select('openedAt openCount').lean();
  return (rows as any[]).filter((row) => row.openedAt).length;
}

export { isFamilyPremium };

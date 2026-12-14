import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  if (!env.smtpHost && !env.smtpService) {
    transporter = null;
    return null;
  }
  const pass = env.smtpService.toLowerCase() === 'gmail' ? env.smtpPass.replace(/\s+/g, '') : env.smtpPass;
  const auth = env.smtpUser ? { user: env.smtpUser, pass } : undefined;
  transporter = env.smtpService
    ? nodemailer.createTransport({
        service: env.smtpService,
        auth,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      })
    : nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        auth,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
  return transporter;
}

export function isEmailConfigured() {
  return Boolean(env.smtpHost || env.smtpService);
}

export function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendEmail(input: { to: string; subject: string; text: string; html: string }): Promise<boolean> {
  const mailer = getTransporter();
  if (!mailer) {
    console.info(`[email] skipped "${input.subject}" to ${input.to} (SMTP is not configured)`);
    return false;
  }
  try {
    await mailer.sendMail({
      from: env.emailFrom,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return true;
  } catch (error) {
    console.warn(`[email] failed to send "${input.subject}" to ${input.to}`, error);
    return false;
  }
}

export function emailLayout(input: {
  title: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
  footer?: string;
}) {
  const { title, body, actionLabel, actionUrl, footer } = input;
  const button =
    actionLabel && actionUrl
      ? `<p style="margin:26px 0 0"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#4f46e5;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none">${escapeHtml(actionLabel)}</a></p>`
      : '';
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f5f6fb;font-family:Inter,Segoe UI,Arial,sans-serif;color:#1e293b">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px">
      <div style="border:1px solid #e6e8f0;border-radius:20px;background:#ffffff;overflow:hidden">
        <div style="padding:22px 28px;border-bottom:1px solid #eef0f6">
          <span style="font-size:13px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#6366f1">StoryBook</span>
        </div>
        <div style="padding:28px">
          <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#0f172a">${title}</h1>
          <div style="font-size:14px;line-height:1.7;color:#475569">${body}</div>
          ${button}
        </div>
        <div style="padding:18px 28px;background:#f8f9fd;font-size:11px;line-height:1.6;color:#94a3b8">
          ${footer ?? 'You are receiving this because you are part of a StoryBook family library.'}
        </div>
      </div>
    </div>
  </body>
</html>`;
}

export async function sendInviteEmail(
  to: string,
  opts: { familyName: string; inviterName: string; inviteUrl: string; code: string },
): Promise<boolean> {
  const family = escapeHtml(opts.familyName);
  const inviter = escapeHtml(opts.inviterName);
  const body = `
    <p style="margin:0 0 12px">${inviter} has invited you to join <strong>${family}</strong> on StoryBook, a private place for your family stories, photos and voices.</p>
    <p style="margin:0 0 12px">Use the button below to create your account, or enter the family code <strong>${escapeHtml(opts.code)}</strong> after signing up.</p>
    <p style="margin:0;color:#94a3b8;font-size:12px">Everything your family keeps is private to its members.</p>`;
  return sendEmail({
    to,
    subject: `Join ${family} on StoryBook`,
    text: `${opts.inviterName} invited you to join ${opts.familyName} on StoryBook.\n\nJoin here: ${opts.inviteUrl}\n\nOr use family code: ${opts.code}`,
    html: emailLayout({
      title: `Join ${family} on StoryBook`,
      body,
      actionLabel: 'Join the family',
      actionUrl: opts.inviteUrl,
    }),
  });
}

export async function sendMemberCredentialsEmail(
  to: string,
  opts: { name: string; email: string; password: string; familyName: string; inviterName: string; loginUrl: string },
): Promise<boolean> {
  const family = escapeHtml(opts.familyName);
  const inviter = escapeHtml(opts.inviterName);
  const name = escapeHtml(opts.name);
  const body = `
    <p style="margin:0 0 12px">Hi ${name}, ${inviter} has created a StoryBook account for you and added you to <strong>${family}</strong>.</p>
    <p style="margin:0 0 12px">You are already part of the family library — just sign in with the details below.</p>
    <table style="margin:0 0 12px;border-collapse:collapse;font-size:13px">
      <tr><td style="padding:4px 12px 4px 0;color:#94a3b8">Email</td><td style="padding:4px 0;font-weight:700;color:#0f172a">${escapeHtml(opts.email)}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#94a3b8">Password</td><td style="padding:4px 0;font-weight:700;color:#0f172a">${escapeHtml(opts.password)}</td></tr>
    </table>
    <p style="margin:0;color:#94a3b8;font-size:12px">For your safety, change this password after your first sign-in.</p>`;
  return sendEmail({
    to,
    subject: `${opts.inviterName} added you to ${family} on StoryBook`,
    text: `${opts.inviterName} created a StoryBook account for you and added you to ${opts.familyName}.\n\nEmail: ${opts.email}\nPassword: ${opts.password}\n\nSign in here: ${opts.loginUrl}\n\nFor your safety, change this password after your first sign-in.`,
    html: emailLayout({
      title: `You're part of ${family}`,
      body,
      actionLabel: 'Sign in to StoryBook',
      actionUrl: opts.loginUrl,
    }),
  });
}

export async function sendCapsuleEmail(
  to: string,
  opts: { name: string; capsuleTitle: string; familyName: string; url: string },
): Promise<boolean> {
  const title = escapeHtml(opts.capsuleTitle);
  const body = `
    <p style="margin:0 0 12px">Hi ${escapeHtml(opts.name)}, a time capsule from <strong>${escapeHtml(opts.familyName)}</strong> is ready to open.</p>
    <p style="margin:0 0 12px">The capsule <strong>“${title}”</strong> has reached its opening date. The letter and photos inside are waiting for you.</p>`;
  return sendEmail({
    to,
    subject: `“${opts.capsuleTitle}” is ready to open`,
    text: `A time capsule from ${opts.familyName} is ready to open: ${opts.capsuleTitle}\n\nOpen it here: ${opts.url}`,
    html: emailLayout({ title: 'A time capsule is ready to open', body, actionLabel: 'Open the capsule', actionUrl: opts.url }),
  });
}

export async function sendBirthdayEmail(
  to: string,
  opts: { name: string; lovedOneName: string; relationship: string; familyName: string; url: string },
): Promise<boolean> {
  const person = escapeHtml(opts.lovedOneName);
  const relationship = opts.relationship ? ` (${escapeHtml(opts.relationship)})` : '';
  const body = `
    <p style="margin:0 0 12px">Hi ${escapeHtml(opts.name)}, today is <strong>${person}</strong>${relationship}'s birthday.</p>
    <p style="margin:0 0 12px">It is a good day to add a memory, a photo, or a few words about them to <strong>${escapeHtml(opts.familyName)}</strong>.</p>`;
  return sendEmail({
    to,
    subject: `Today is ${opts.lovedOneName}'s birthday`,
    text: `Today is ${opts.lovedOneName}${opts.relationship ? ` (${opts.relationship})` : ''}'s birthday. Add a memory to ${opts.familyName}: ${opts.url}`,
    html: emailLayout({ title: 'A birthday to remember', body, actionLabel: 'Add a memory', actionUrl: opts.url }),
  });
}

export async function sendDigestEmail(
  to: string,
  opts: {
    name: string;
    familyName: string;
    url: string;
    memories: { title: string; body: string; authorName: string; createdAt: Date }[];
  },
): Promise<boolean> {
  const items = opts.memories
    .slice(0, 8)
    .map((memory) => {
      const summary = escapeHtml(memory.body.replace(/\s+/g, ' ').trim().slice(0, 140));
      return `<li style="margin:0 0 14px">
        <strong style="display:block;color:#0f172a;font-size:14px">${escapeHtml(memory.title)}</strong>
        <span style="display:block;color:#64748b;font-size:13px;line-height:1.6">${summary}${memory.body.length > 140 ? '…' : ''}</span>
        <span style="display:block;margin-top:3px;color:#94a3b8;font-size:11px">${escapeHtml(memory.authorName || 'A family member')} · ${memory.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
      </li>`;
    })
    .join('');
  const body = `
    <p style="margin:0 0 16px">Hi ${escapeHtml(opts.name)}, here is what <strong>${escapeHtml(opts.familyName)}</strong> added this week.</p>
    <ul style="margin:0;padding:0 0 0 18px">${items}</ul>
    <p style="margin:18px 0 0;color:#94a3b8;font-size:12px">You can turn this weekly email off in your StoryBook settings.</p>`;
  return sendEmail({
    to,
    subject: `${opts.familyName}: this week in the family`,
    text: `This week in ${opts.familyName}:\n\n${opts.memories
      .map((memory) => `- ${memory.title} (${memory.authorName || 'A family member'})`)
      .join('\n')}\n\nRead them here: ${opts.url}`,
    html: emailLayout({ title: 'This week in your family', body, actionLabel: 'Open StoryBook', actionUrl: opts.url }),
  });
}

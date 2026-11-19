import nodemailer, { type Transporter } from "nodemailer";
import { appUrl } from "./env";

let transporter: Transporter | null = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Simple branded HTML layout shared by all transactional emails. */
export function renderEmail({ heading, body, ctaLabel, ctaHref }: {
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const href = ctaHref?.startsWith("http") ? ctaHref : ctaHref ? `${appUrl()}${ctaHref}` : undefined;
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
  <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden">
    <tr><td style="padding:18px 28px;border-bottom:4px solid #3E4093">
      <img src="${appUrl()}/brand/agatesedge-logo.png" width="72" height="72" alt="" style="vertical-align:middle;margin:-12px 6px -12px -8px">
      <span style="font-size:22px;font-weight:800;color:#3E4093;letter-spacing:-0.3px;vertical-align:middle">AGATESEDGE</span>
      <div style="font-size:11px;font-style:italic;font-weight:bold;color:#DA353C;margin:2px 0 0 70px">Electrical &amp; Electronics Marketplace</div>
    </td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 12px;font-size:20px;color:#1e1f4f">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#374151">${escapeHtml(body)}</p>
      ${href && ctaLabel ? `<a href="${href}" style="display:inline-block;background:#3E4093;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px">${escapeHtml(ctaLabel)}</a>` : ""}
    </td></tr>
    <tr><td style="padding:16px 28px;background:#fafafa;color:#6b7280;font-size:12px">You received this email because you have an account on Agatesedge.</td></tr>
  </table></td></tr></table></body></html>`;
}

/** Sends an email. Failures are logged, never thrown, so they can't break business flows. */
export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({ from: process.env.EMAIL_FROM ?? "Agatesedge <no-reply@agatesedge.test>", to, subject, html });
  } catch (error) {
    console.error("[email] failed to send", subject, error);
  }
}

import { createTransport } from "nodemailer";
import { site } from "@/config/site";

/**
 * Three ways to send, first match wins:
 * SMTP_URL + DIGEST_FROM (any mail server), GMAIL_USER + GMAIL_APP_PASSWORD, or RESEND_API_KEY + DIGEST_FROM.
 */
function sender(): { kind: "smtp"; url: string; from: string } | { kind: "resend"; key: string; from: string } | null {
  const { SMTP_URL, GMAIL_USER, GMAIL_APP_PASSWORD, RESEND_API_KEY, DIGEST_FROM } = process.env;
  if (SMTP_URL && DIGEST_FROM) return { kind: "smtp", url: SMTP_URL, from: DIGEST_FROM };
  if (GMAIL_USER && GMAIL_APP_PASSWORD) {
    // Google shows app passwords in groups of four; the spaces aren't part of them.
    const user = GMAIL_USER.trim(), pass = GMAIL_APP_PASSWORD.replace(/\s/g, "");
    return { kind: "smtp", url: `smtps://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@smtp.gmail.com:465`, from: `${site.name} <${user}>` };
  }
  return RESEND_API_KEY && DIGEST_FROM ? { kind: "resend", key: RESEND_API_KEY, from: DIGEST_FROM } : null;
}
export const mailReady = () => !!sender();
export const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function sendMail(to: string, subject: string, html: string, headers?: Record<string, string>) {
  const via = sender();
  if (!via) throw new Error("Email isn't configured");
  if (via.kind === "smtp") {
    // One connection per message: a serverless function can't keep one open between calls.
    const url = new URL(via.url);
    for (const [k, v] of [["connectionTimeout", "10000"], ["greetingTimeout", "10000"], ["socketTimeout", "15000"]]) url.searchParams.set(k, v);
    const t = createTransport(url.href);
    try { await t.sendMail({ from: via.from, to, subject, html, headers }); } finally { t.close(); }
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${via.key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: via.from, to, subject, html, headers }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`Mail provider answered ${r.status}`);
}
export const mailBody = (body: string, foot = "") =>
  `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;padding:24px;background:#121013;color:#e6ded3">${body}<p style="font-size:12px;color:#978d84;margin-top:32px">${foot}${esc(site.disclaimer)}</p></div>`;

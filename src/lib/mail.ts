import { site } from "@/config/site";

export const mailReady = () => !!(process.env.RESEND_API_KEY && process.env.DIGEST_FROM);
export const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function sendMail(to: string, subject: string, html: string, headers?: Record<string, string>) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.DIGEST_FROM, to, subject, html, headers }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`Mail provider answered ${r.status}`);
}
export const mailBody = (body: string, foot = "") =>
  `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;padding:24px;background:#121013;color:#e6ded3">${body}<p style="font-size:12px;color:#978d84;margin-top:32px">${foot}${esc(site.disclaimer)}</p></div>`;

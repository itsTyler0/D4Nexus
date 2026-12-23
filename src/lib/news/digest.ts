import { randomBytes } from "node:crypto";
import { and, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { site } from "@/config/site";

export type Frequency = "instant" | "daily" | "weekly";
export const TOPICS = ["announcements", "patch", "season", "builds"] as const;
const WINDOW_H: Record<Frequency, number> = { instant: 0, daily: 23, weekly: 24 * 7 - 1 };

export const mailReady = () => !!(process.env.RESEND_API_KEY && process.env.DIGEST_FROM);
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function send(to: string, subject: string, html: string, unsubscribe: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.DIGEST_FROM, to, subject, html, headers: { "List-Unsubscribe": `<${unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`Mail provider answered ${r.status}`);
}
const unsubUrl = (t: string) => `${site.url}/api/newsletter/unsubscribe?token=${t}`;
const wrap = (body: string, token: string) =>
  `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;padding:24px;background:#121013;color:#e6ded3">${body}<p style="font-size:12px;color:#978d84;margin-top:32px"><a style="color:#978d84" href="${unsubUrl(token)}">Unsubscribe</a><br>${esc(site.disclaimer)}</p></div>`;

/** Double opt-in: nothing is sent to an address until its owner confirms. */
export async function subscribe(email: string, frequency: Frequency, topics: string[]) {
  const db = getDb();
  const token = randomBytes(24).toString("base64url");
  const [old] = await db.select().from(s.subscribers).where(eq(s.subscribers.email, email));
  // An active subscriber keeps their token; only the confirmed owner can change settings, by email.
  if (old?.confirmedAt && !old.unsubscribedAt) return;
  if (old && Date.now() - old.createdAt.getTime() < 60_000) return;
  await db.insert(s.subscribers).values({ email, frequency, topics, token }).onConflictDoUpdate({ target: s.subscribers.email, set: { frequency, topics, token, confirmedAt: null, unsubscribedAt: null, createdAt: new Date() } });
  await send(email, `Confirm your ${site.name} digest`, wrap(`<h1 style="font-size:22px">Confirm your digest</h1><p>You asked for ${frequency} Diablo IV updates. <a style="color:#e0b860" href="${site.url}/api/newsletter/confirm?token=${token}">Confirm your email</a> to start. If this wasn't you, ignore this message.</p>`, token), unsubUrl(token));
}
export async function confirm(token: string) {
  const r = await getDb().update(s.subscribers).set({ confirmedAt: new Date(), lastSentAt: new Date() }).where(and(eq(s.subscribers.token, token), isNull(s.subscribers.unsubscribedAt))).returning({ id: s.subscribers.id });
  return r.length > 0;
}
export async function unsubscribe(token: string) {
  const r = await getDb().update(s.subscribers).set({ unsubscribedAt: new Date() }).where(eq(s.subscribers.token, token)).returning({ id: s.subscribers.id });
  return r.length > 0;
}

export const wants = (topics: string[], category: string) => topics.includes(category === "patch" || category === "season" ? category : "announcements");
export const due = (f: Frequency, last: Date | null, now = Date.now()) => !last || now - last.getTime() >= WINDOW_H[f] * 3_600_000;

export async function sendDigests() {
  if (!mailReady()) return { sent: 0, message: "Email is not configured, so no digests were sent." };
  const db = getDb();
  const people = await db.select().from(s.subscribers).where(and(isNotNull(s.subscribers.confirmedAt), isNull(s.subscribers.unsubscribedAt)));
  let sent = 0;
  const failed: string[] = [];
  for (const p of people) {
    if (!due(p.frequency, p.lastSentAt)) continue;
    const since = p.lastSentAt ?? p.confirmedAt!;
    const news = (await db.select().from(s.newsArticles).where(gt(s.newsArticles.firstSeenAt, since))).filter((a) => wants(p.topics, a.category));
    const [version] = p.topics.includes("builds") ? await db.select({ id: s.datasetVersions.id, summary: s.datasetVersions.summary }).from(s.datasetVersions).where(and(eq(s.datasetVersions.status, "published"), gt(s.datasetVersions.publishedAt, since))) : [];
    const b = version?.summary.builds;
    if (!news.length && !b) continue;
    const list = news.map((a) => `<li style="margin:0 0 14px"><a style="color:#e0b860" href="${esc(a.url)}">${esc(a.title)}</a><br>${esc(a.summary)}</li>`).join("");
    const buildLine = b ? `<p>Builds: ${b.added} new, ${b.changed} updated. <a style="color:#e0b860" href="${site.url}/builds">See the tier list</a>.</p>` : "";
    try {
      await send(p.email, news[0]?.title ?? "Diablo IV build updates", wrap(`<h1 style="font-size:22px">What's new in Sanctuary</h1><ul style="padding-left:18px">${list}</ul>${buildLine}`, p.token), unsubUrl(p.token));
      await db.update(s.subscribers).set({ lastSentAt: new Date() }).where(eq(s.subscribers.id, p.id));
      sent++;
    } catch (e) { failed.push(e instanceof Error ? e.message : String(e)); }
  }
  return { sent, message: `${sent} sent${failed.length ? `, ${failed.length} failed (${failed[0]})` : ""}.` };
}

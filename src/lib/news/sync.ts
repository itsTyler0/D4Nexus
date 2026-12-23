import { createHash } from "node:crypto";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { PermanentError, recordRun, type Trigger } from "@/lib/pipeline/runs";
import { publishedVersion } from "@/lib/pipeline/publish";
import { articleText, categorize, findMentions, isMajor, parseFeed, shortSummary, type FeedItem, type Named } from "./parse";

export const FEED_URL = "https://news.blizzard.com/en-us/feed/diablo-4";
const UA = "Mozilla/5.0 (compatible; DiabloCompanionFeedReader/1.0)";
const ROBOTS = "https://news.blizzard.com/robots.txt";

async function get(url: string) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/rss+xml, application/xml, text/html;q=0.8" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if ([401, 403, 404, 410, 451].includes(r.status)) throw new PermanentError(`${new URL(url).hostname} answered ${r.status}. Access is not permitted from here, so the cached articles stay in place.`);
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`);
  return r.text();
}

/** Minimal robots.txt check for the "*" group. */
export function robotsAllows(robots: string, path: string): boolean {
  let applies = false;
  let lastWasAgent = false;
  let best = { len: -1, allow: true };
  for (const line of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      applies = lastWasAgent ? applies || val === "*" : val === "*";
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!applies || !val) continue;
    const re = new RegExp(`^${val.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}`);
    if (re.test(path) && val.length > best.len) best = { len: val.length, allow: key === "allow" };
  }
  return best.allow;
}

export async function fetchFeed(): Promise<FeedItem[]> {
  const robots = await get(ROBOTS).catch((e) => { if (e instanceof PermanentError && /404|410/.test(e.message)) return ""; throw e; });
  if (!robotsAllows(robots, new URL(FEED_URL).pathname)) throw new PermanentError("robots.txt does not allow reading the feed.");
  return parseFeed(await get(FEED_URL));
}

type Db = ReturnType<typeof getDb>;
async function namesIn(db: Db): Promise<Named[]> {
  const live = await publishedVersion(db);
  return live ? [
    ...live.payload.items.filter((i) => ["unique", "mythic"].includes(i.kind)).map((i): Named => ({ entity: "item", id: i.id, name: i.name })),
    ...live.payload.skills.map((x): Named => ({ entity: "skill", id: x.id, name: x.name })),
    ...live.payload.bosses.map((x): Named => ({ entity: "boss", id: x.id, name: x.name })),
    ...live.payload.classes.map((x): Named => ({ entity: "class", id: x.id, name: x.name })),
  ] : [];
}
const link = async (db: Db, newsId: string, links: Named[]) => {
  if (links.length) await db.insert(s.newsLinks).values(links.map((l) => ({ newsId, entity: l.entity, entityId: l.id }))).onConflictDoNothing();
};

/**
 * Blizzard keeps adding hotfixes to the same patch notes page, so the newest one is read on every run.
 * Names found in it are linked as "not checked"; no recommendation changes, and the text is not stored.
 */
export async function scanLatestPatch(load: (url: string) => Promise<string> = get): Promise<boolean> {
  const db = getDb();
  const [a] = await db.select().from(s.newsArticles).where(eq(s.newsArticles.category, "patch")).orderBy(desc(s.newsArticles.publishedAt)).limit(1);
  if (!a) return false;
  const body = articleText(await load(a.url));
  if (!body) throw new PermanentError("The patch notes page has no readable article. Its format may have changed; existing links stay in place.");
  const bodyHash = createHash("sha1").update(body).digest("hex");
  if (a.bodyHash === bodyHash) return false;
  await link(db, a.id, findMentions(body, await namesIn(db)));
  await db.update(s.newsArticles).set({ bodyHash, updatedAt: new Date() }).where(eq(s.newsArticles.id, a.id));
  return true;
}

/** Stores new articles, updates changed ones, and links them to the database entries they name. */
export async function storeArticles(items: FeedItem[]) {
  const db = getDb();
  const known = new Map((items.length ? await db.select().from(s.newsArticles).where(inArray(s.newsArticles.id, items.map((i) => i.id))) : []).map((a) => [a.id, a]));
  const names = await namesIn(db);
  const fresh: string[] = [];
  let changed = 0;
  for (const i of items) {
    const contentHash = createHash("sha1").update(`${i.title}|${i.publishedAt}|${i.description}|${i.imageUrl ?? ""}`).digest("hex");
    const prev = known.get(i.id);
    if (prev?.contentHash === contentHash) continue;
    if (prev?.reviewed) {
      // An editor wrote this one. Only fill in a missing date or picture.
      const fill = { ...(!prev.publishedAt && i.publishedAt ? { publishedAt: new Date(i.publishedAt) } : {}), ...(!prev.imageUrl && i.imageUrl ? { imageUrl: i.imageUrl } : {}) };
      if (Object.keys(fill).length) { await db.update(s.newsArticles).set({ ...fill, contentHash }).where(eq(s.newsArticles.id, i.id)); changed++; }
      continue;
    }
    const category = categorize(i.title, i.description);
    const row = { title: i.title, url: i.url, category, publishedAt: i.publishedAt ? new Date(i.publishedAt) : null, summary: shortSummary(i.description, i.title), major: isMajor(i.title, category), imageUrl: i.imageUrl ?? prev?.imageUrl ?? null, contentHash, updatedAt: new Date() };
    await db.insert(s.newsArticles).values({ id: i.id, ...row }).onConflictDoUpdate({ target: s.newsArticles.id, set: row });
    await link(db, i.id, findMentions(`${i.title}. ${i.description}`, names));
    if (prev) changed++;
    else fresh.push(i.id);
  }
  return { fresh, changed };
}

export const syncNews = (trigger: Trigger, load: () => Promise<FeedItem[]> = fetchFeed, scan: (() => Promise<boolean>) | null = scanLatestPatch) =>
  recordRun("blizzard-news", trigger, async () => {
    const items = await load();
    if (!items.length) return { status: "rejected", message: "The feed returned no articles. The page format may have changed; cached articles stay in place." };
    const { fresh, changed } = await storeArticles(items);
    // A problem with the article page must not discard the feed that was just stored.
    let patch = "";
    let rescanned = false;
    if (scan) try { rescanned = await scan(); if (rescanned) patch = " Patch notes changed and were scanned again."; } catch (e) { patch = ` Patch notes were not scanned: ${e instanceof Error ? e.message : e}`; }
    return fresh.length || changed || rescanned ? { status: "success", message: `${fresh.length} new, ${changed} updated, ${items.length} checked.${patch}` } : { status: "unchanged", message: `${items.length} checked, nothing new.${patch}` };
  });

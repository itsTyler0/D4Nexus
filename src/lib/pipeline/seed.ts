import { createHash } from "node:crypto";
import conflicts from "@data/curated/conflicts.json";
import news from "@data/curated/news.json";
import { getDb, schema as s } from "@/db";
import { SOURCES } from "@/lib/sources";
import { NewsArticle } from "@/lib/types";
import { publishedVersion } from "./publish";

/** Registers sources, hand-written news summaries and known conflicts. Safe to run again. */
export async function seedReference() {
  const db = getDb();
  for (const x of SOURCES) {
    const row = { name: x.name, url: x.url, mode: x.mode, permission: x.permission, intervalMinutes: x.intervalMinutes ?? null };
    await db.insert(s.dataSources).values({ id: x.id, enabled: x.enabled, ...row }).onConflictDoUpdate({ target: s.dataSources.id, set: row });
  }
  for (const c of conflicts) await db.insert(s.conflicts).values(c).onConflictDoUpdate({ target: s.conflicts.id, set: { question: c.question, claims: c.claims } });
  for (const raw of news) {
    const a = NewsArticle.parse(raw);
    await db.insert(s.newsArticles).values({ ...a, publishedAt: a.publishedAt ? new Date(`${a.publishedAt}T18:00:00Z`) : null, reviewed: true, contentHash: createHash("sha1").update(a.title).digest("hex") }).onConflictDoNothing();
  }
  const live = await publishedVersion(db);
  if (live) {
    const rows = live.payload.changes.map((c) => ({ newsId: "24316980", entity: c.entity, entityId: c.entityId, verified: c.verified }));
    if (rows.length) await db.insert(s.newsLinks).values(rows).onConflictDoNothing();
  }
}

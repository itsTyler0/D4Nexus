import "server-only";
import { cache } from "react";
import { and, desc, eq } from "drizzle-orm";
import seedNews from "@data/curated/news.json";
import { getDb, hasDatabase, schema as s } from "@/db";
import type { NewsArticle } from "@/lib/types";

export type News = NewsArticle & { links: { entity: string; entityId: string; verified: boolean }[] };
export interface NewsState { articles: News[]; checkedAt: string | null; synced: boolean }
const newest = (a: NewsArticle, b: NewsArticle) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");

export const getNews = cache(async (): Promise<NewsState> => {
  if (hasDatabase()) {
    try {
      const db = getDb();
      const [rows, links, [src]] = await Promise.all([
        db.select().from(s.newsArticles).orderBy(desc(s.newsArticles.publishedAt)).limit(500),
        db.select().from(s.newsLinks),
        db.select().from(s.dataSources).where(eq(s.dataSources.id, "blizzard-news")),
      ]);
      const by = new Map<string, News["links"]>();
      for (const { newsId, ...x } of links) by.set(newsId, [...(by.get(newsId) ?? []), x]);
      if (rows.length) return {
        articles: rows.map((r) => ({ id: r.id, title: r.title, url: r.url, category: r.category as NewsArticle["category"], publishedAt: r.publishedAt?.toISOString() ?? null, summary: r.summary, keyPoints: r.keyPoints, major: r.major, imageUrl: r.imageUrl, links: by.get(r.id) ?? [] })).sort(newest),
        checkedAt: src?.lastSuccessAt?.toISOString() ?? null, synced: !!src?.lastSuccessAt,
      };
    } catch (e) { console.error("[news] database unavailable:", e instanceof Error ? e.message : e); }
  }
  return { articles: (seedNews as NewsArticle[]).map((a) => ({ ...a, links: [] })).sort(newest), checkedAt: null, synced: false };
});
export async function newsFor(entity: string, entityId: string): Promise<{ id: string; title: string; url: string; publishedAt: string | null; verified: boolean }[]> {
  if (!hasDatabase()) return [];
  try {
    const rows = await getDb().select({ id: s.newsArticles.id, title: s.newsArticles.title, url: s.newsArticles.url, publishedAt: s.newsArticles.publishedAt, verified: s.newsLinks.verified }).from(s.newsLinks).innerJoin(s.newsArticles, eq(s.newsArticles.id, s.newsLinks.newsId)).where(and(eq(s.newsLinks.entity, entity), eq(s.newsLinks.entityId, entityId))).orderBy(desc(s.newsArticles.publishedAt)).limit(5);
    return rows.map((r) => ({ ...r, publishedAt: r.publishedAt?.toISOString() ?? null }));
  } catch { return []; }
}
/** The newest major announcement of the last 30 days. */
export async function bannerArticle() {
  const { articles } = await getNews();
  const a = articles.find((x) => x.major && x.publishedAt && Date.now() - Date.parse(x.publishedAt) < 30 * 86_400_000);
  return a ? { id: a.id, title: a.title } : null;
}

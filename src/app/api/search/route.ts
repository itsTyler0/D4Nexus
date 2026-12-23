import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, hasDatabase, schema as s } from "@/db";
import { looseKey } from "@/lib/sources/d4data/text";
import { getDataset } from "@/lib/server/dataset";

/** Public item search: `?q=&kind=&slot=&rarity=&class=&boss=&limit=`. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const get = (k: string) => (p.get(k) ?? "").slice(0, 80);
  const limit = Math.min(100, Math.max(1, Number(p.get("limit")) || 25));
  const q = looseKey(get("q"));
  const f = { kind: get("kind"), slot: get("slot"), rarity: get("rarity") };
  const headers = { "cache-control": "public, max-age=60, stale-while-revalidate=600" };
  if (hasDatabase()) {
    try {
      const w: (SQL | undefined)[] = [q ? ilike(s.items.searchName, `%${q.replace(/[%_\\]/g, "")}%`) : undefined, f.kind ? eq(s.items.kind, f.kind) : undefined, f.slot ? eq(s.items.slot, f.slot) : undefined, f.rarity ? eq(s.items.rarity, f.rarity) : undefined];
      if (get("class")) w.push(or(sql`not exists (select 1 from ${s.itemClasses} c where c.item_id = ${s.items.id})`, sql`exists (select 1 from ${s.itemClasses} c where c.item_id = ${s.items.id} and c.class_id = ${get("class")})`));
      if (get("boss")) w.push(sql`exists (select 1 from ${s.dropSources} d where d.item_id = ${s.items.id} and d.boss_id = ${get("boss")})`);
      const rows = await getDb().select({ id: s.items.id, name: s.items.name, kind: s.items.kind, rarity: s.items.rarity, slot: s.items.slot, type: s.items.type }).from(s.items).where(and(...w)).orderBy(q ? sql`position(${q} in ${s.items.searchName})` : asc(s.items.name), asc(s.items.name)).limit(limit);
      return Response.json({ results: rows }, { headers });
    } catch (e) { console.error("[search]", e instanceof Error ? e.message : e); }
  }
  const { ix, data } = await getDataset();
  const rows = data.items.filter((i) => (!q || looseKey(i.name).includes(q)) && (!f.kind || i.kind === f.kind) && (!f.slot || i.slot === f.slot) && (!f.rarity || i.rarity === f.rarity) && (!get("class") || !i.classes.length || i.classes.includes(get("class"))) && (!get("boss") || (ix.byItem.get(i.id) ?? []).some((d) => d.bossId === get("boss")))).slice(0, limit);
  return Response.json({ results: rows.map(({ id, name, kind, rarity, slot, type }) => ({ id, name, kind, rarity, slot, type })) }, { headers });
}

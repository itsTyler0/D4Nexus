import type { Dataset } from "@/lib/types";

export type Collection = "items" | "skills" | "bosses" | "materials" | "drops" | "builds" | "changes" | "classes" | "seasons" | "patches" | "torments";
export const COLLECTIONS: Collection[] = ["classes", "seasons", "patches", "torments", "items", "skills", "bosses", "materials", "drops", "builds", "changes"];

export function keyOf(collection: Collection, row: Record<string, unknown>): string {
  if (collection === "drops") return `${row.itemId}@${row.bossId}`;
  if (collection === "changes") return `${row.patchId}:${row.entity}:${row.entityId}`;
  return String(row.id);
}
const rows = (d: Dataset, c: Collection) => d[c] as unknown as Record<string, unknown>[];

export interface Report {
  errors: string[];
  warnings: string[];
}

/**
 * Checks references, duplicates and size. A dataset that lost a large share of a
 * collection is treated as an incomplete download and never replaces good data.
 */
export function validateDataset(next: Dataset, current: Dataset | null, opts: { maxShrink?: number } = {}): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const maxShrink = opts.maxShrink ?? 0.1;

  for (const c of COLLECTIONS) {
    const seen = new Set<string>();
    for (const r of rows(next, c)) {
      const k = keyOf(c, r);
      if (seen.has(k)) errors.push(`${c}: duplicate record ${k}`);
      seen.add(k);
    }
    if (current) {
      const before = rows(current, c).length;
      const after = seen.size;
      if (before >= 5 && after < before * (1 - maxShrink)) errors.push(`${c}: only ${after} of ${before} records present; treated as an incomplete update`);
    }
  }
  const names = new Map<string, string>();
  for (const i of next.items) {
    const k = `${i.kind}:${i.name.toLowerCase()}`;
    if (names.has(k)) warnings.push(`items: "${i.name}" appears twice (${names.get(k)}, ${i.id})`);
    names.set(k, i.id);
  }

  const items = new Set(next.items.map((x) => x.id));
  const skills = new Set(next.skills.map((x) => x.id));
  const bosses = new Set(next.bosses.map((x) => x.id));
  const classes = new Set(next.classes.map((x) => x.id));
  const materials = new Set(next.materials.map((x) => x.id));
  const cites = new Set(next.citations.map((x) => x.id));
  const seasons = new Set(next.seasons.map((x) => x.id));
  const cats = new Set(next.bossCategories.map((x) => x.id));
  const patches = new Set(next.patches.map((x) => x.id));
  const need = (ok: boolean, msg: string) => { if (!ok) errors.push(msg); };

  for (const i of next.items) for (const c of i.classes) need(classes.has(c), `items: ${i.id} uses unknown class ${c}`);
  for (const s of next.skills) need(classes.has(s.classId), `skills: ${s.id} uses unknown class ${s.classId}`);
  for (const b of next.bosses) {
    need(cats.has(b.categoryId), `bosses: ${b.id} uses unknown category ${b.categoryId}`);
    for (const m of b.materials) need(materials.has(m.materialId), `bosses: ${b.id} uses unknown material ${m.materialId}`);
    for (const c of b.citations) need(cites.has(c), `bosses: ${b.id} cites unknown source ${c}`);
  }
  for (const d of next.drops) {
    need(items.has(d.itemId), `drops: unknown item ${d.itemId}`);
    need(bosses.has(d.bossId), `drops: unknown boss ${d.bossId}`);
    need(d.citations.length > 0, `drops: ${d.itemId}@${d.bossId} has no citation`);
    for (const c of d.citations) need(cites.has(c), `drops: ${d.itemId}@${d.bossId} cites unknown source ${c}`);
  }
  for (const b of next.builds) {
    need(classes.has(b.classId), `builds: ${b.id} uses unknown class ${b.classId}`);
    need(seasons.has(b.season), `builds: ${b.id} uses unknown season ${b.season}`);
    const variantIds = new Set<string>();
    for (const v of b.variants) {
      need(!variantIds.has(v.id), `builds: ${b.id} repeats variant ${v.id}`);
      variantIds.add(v.id);
      for (const s of v.skills) need(skills.has(s), `builds: ${b.id}/${v.id} uses unknown skill ${s}`);
      for (const g of v.gear) {
        for (const id of [g.itemId, g.aspectId, ...g.alternatives, ...g.sockets]) if (id) need(items.has(id), `builds: ${b.id}/${v.id} ${g.slot} uses unknown item ${id}`);
        const it = g.itemId && next.items.find((x) => x.id === g.itemId);
        if (it && it.classes.length && !it.classes.includes(b.classId)) warnings.push(`builds: ${b.id}/${v.id} uses ${it.name}, which ${b.classId} cannot equip`);
      }
      for (const s of v.sets) need(items.has(s.id), `builds: ${b.id}/${v.id} uses unknown set ${s.id}`);
      for (const r of v.runes.flat()) need(items.has(r), `builds: ${b.id}/${v.id} uses unknown rune ${r}`);
    }
  }
  for (const c of next.changes) {
    need(patches.has(c.patchId), `changes: unknown patch ${c.patchId}`);
    const known = c.entity === "item" ? items : c.entity === "skill" ? skills : c.entity === "boss" ? bosses : classes;
    need(known.has(c.entityId), `changes: unknown ${c.entity} ${c.entityId}`);
  }
  need(next.seasons.filter((s) => s.current).length === 1, "seasons: exactly one season must be current");
  return { errors, warnings };
}

export interface Change { entity: Collection; entityId: string; kind: "added" | "changed" | "removed"; fields: string[] }

export function diffDatasets(before: Dataset | null, after: Dataset): Change[] {
  const out: Change[] = [];
  for (const c of COLLECTIONS) {
    const old = new Map((before ? rows(before, c) : []).map((r) => [keyOf(c, r), r]));
    for (const r of rows(after, c)) {
      const k = keyOf(c, r);
      const prev = old.get(k);
      old.delete(k);
      if (!prev) out.push({ entity: c, entityId: k, kind: "added", fields: [] });
      else {
        const fields = [...new Set([...Object.keys(prev), ...Object.keys(r)])].filter((f) => stable(prev[f]) !== stable(r[f]));
        if (fields.length) out.push({ entity: c, entityId: k, kind: "changed", fields });
      }
    }
    for (const k of old.keys()) out.push({ entity: c, entityId: k, kind: "removed", fields: [] });
  }
  return out;
}
/** JSONB does not keep key order, so compare with sorted keys. */
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)) ?? "";
}

export function summarize(changes: Change[]) {
  const s: Record<string, { added: number; changed: number; removed: number }> = {};
  for (const c of changes) (s[c.entity] ??= { added: 0, changed: 0, removed: 0 })[c.kind]++;
  return s;
}

/** Applies manual corrections on top of any source. Unknown targets are reported, not dropped silently. */
export function applyOverrides(d: Dataset, list: { entity: string; entityId: string; patch: Record<string, unknown> }[]): { dataset: Dataset; missing: string[] } {
  const next = structuredClone(d) as unknown as Record<string, Record<string, unknown>[]>;
  const missing: string[] = [];
  for (const o of list) {
    const c = o.entity as Collection;
    const idx = next[c]?.findIndex((r) => keyOf(c, r) === o.entityId) ?? -1;
    if (o.patch.$delete === true) {
      if (idx >= 0) next[c].splice(idx, 1);
    } else if (idx >= 0) next[c][idx] = { ...next[c][idx], ...o.patch };
    else if (o.patch.$create === true) {
      const row = { ...o.patch };
      delete row.$create;
      next[c].push(row);
    } else missing.push(`${o.entity}: ${o.entityId}`);
  }
  return { dataset: next as unknown as Dataset, missing };
}

import "server-only";
import { needsOf, type BuildCard, type Codex } from "@/lib/codex";
import type { Build } from "@/lib/types";
import type { Loaded } from "./dataset";

/** Some creators are stored as "Name (Source)"; the source is always shown next to them. */
export const byline = (b: Build) => b.creator.replace(/\s*\([^)]*\)$/, "");
/** Our own rule, shown as such: low gear needs, or a leveling build rated S or A. */
export function beginner(b: Build): BuildCard["beginner"] {
  if (b.beginner !== null) return { value: b.beginner, derived: false };
  if (b.gearNeed === "low" || (b.phase === "leveling" && (b.tier === "S" || b.tier === "A"))) return { value: true, derived: true };
  return b.gearNeed ? { value: false, derived: true } : null;
}
export function affectedBy(l: Loaded, b: Build) {
  const keys = new Set(b.variants.flatMap((v) => [...v.skills.map((s) => `skill:${s}`), ...v.gear.flatMap((g) => (g.itemId ? [`item:${g.itemId}`] : []))]));
  return [...keys].flatMap((k) => l.changes.get(k) ?? []).filter((c) => c.change !== "fix");
}
export function toCard(l: Loaded, b: Build): BuildCard {
  const v = b.variants.find((x) => x.imported) ?? b.variants[0];
  const uniques = new Map<string, boolean>();
  for (const g of v.gear) if (g.itemId && l.ix.item.has(g.itemId)) uniques.set(g.itemId, uniques.get(g.itemId) || g.requirement === "required");
  return {
    id: b.id, name: b.name, classId: b.classId, season: b.season, phase: b.phase, tier: b.tier, speedTier: b.speedTier, activities: b.activities, beginner: beginner(b), hardcore: b.hardcore, gearNeed: b.gearNeed,
    creator: byline(b), sourceId: b.sourceId, sourceUrl: b.sourceUrl, updatedAt: b.updatedAt, detail: b.detail, skills: v.skills,
    uniques: [...uniques].map(([id, required]) => ({ id, required })).sort((a, z) => +z.required - +a.required), review: affectedBy(l, b).length > 0,
    variants: b.variants.map((x) => ({ id: x.id, name: x.name, imported: x.imported, needs: needsOf(x, (id) => l.ix.item.get(id)?.kind) })),
  };
}
export const buildCards = (l: Loaded) => l.data.builds.map((b) => toCard(l, b)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
const rank = (b: BuildCard) => ({ S: 0, A: 1, B: 2, C: 3 })[b.tier as "S"] ?? 4;

export function toCodex(l: Loaded): Codex {
  const d = l.data;
  return {
    version: l.versionId ? `v${l.versionId}` : "bundled",
    season: d.meta.season,
    items: d.items, bosses: d.bosses, materials: d.materials, drops: d.drops,
    skills: d.skills.map(({ id, classId, name, category, description, tags }) => ({ id, classId, name, category, description, tags })),
    classes: d.classes.map(({ id, name, color }) => ({ id, name, color })),
    builds: buildCards(l),
    changes: Object.fromEntries([...l.changes].map(([k, v]) => { const c = v[v.length - 1]; return [k, { change: c.change, patchId: c.patchId, detail: c.detail, verified: c.verified }]; })),
  };
}

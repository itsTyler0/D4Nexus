/** The player's saved progress: its shape, its validation and how two copies are combined. Used by the browser and the server. */
export interface SavedPlan { id: string; name: string; buildId: string; variantId: string; runs: Record<string, number>; createdAt: string }
export interface Tracker {
  v: 1;
  favorites: { builds: string[]; items: string[]; bosses: string[] };
  wishlist: string[];
  owned: string[];
  /** `buildId/variantId/slot/index` for each affix already found. */
  affixes: string[];
  plans: SavedPlan[];
  /** Personal skill and Paragon points, keyed by class. */
  points: Record<string, number[]>;
  /** Boss keys the player says they hold, by material. */
  keys: Record<string, number>;
  season: number | null;
}
export const EMPTY: Tracker = { v: 1, favorites: { builds: [], items: [], bosses: [] }, wishlist: [], owned: [], affixes: [], plans: [], points: {}, keys: {}, season: null };
const strings = (v: unknown, max = 3000) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length < 200))].slice(0, max) : []);
/** Accepts only the shape we know, so a damaged or hostile import cannot break the site. */
export function sanitize(raw: unknown): Tracker {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const f = (r.favorites ?? {}) as Record<string, unknown>;
  const plans = Array.isArray(r.plans) ? r.plans : [];
  const pts = r.points && typeof r.points === "object" ? Object.entries(r.points) : [];
  return {
    v: 1,
    favorites: { builds: strings(f.builds), items: strings(f.items), bosses: strings(f.bosses) },
    wishlist: strings(r.wishlist), owned: strings(r.owned), affixes: strings(r.affixes),
    plans: plans.slice(0, 100).flatMap((p) => typeof p?.id === "string" && typeof p.buildId === "string" && typeof p.variantId === "string" ? [{
      id: p.id, name: String(p.name ?? "Farming plan").slice(0, 120), buildId: p.buildId, variantId: p.variantId, createdAt: String(p.createdAt ?? ""),
      runs: Object.fromEntries(Object.entries((p.runs ?? {}) as object).filter(([, n]) => Number.isFinite(n) && n >= 0)) as Record<string, number>,
    }] : []),
    points: Object.fromEntries(pts.slice(0, 200).flatMap(([k, v]) => (Array.isArray(v) ? [[k, v.filter((n) => Number.isInteger(n)).slice(0, 2000)]] : []))),
    keys: Object.fromEntries(Object.entries((r.keys && typeof r.keys === "object" ? r.keys : {}) as object).filter(([, n]) => Number.isFinite(n) && n >= 0).slice(0, 50)) as Record<string, number>,
    season: typeof r.season === "number" ? r.season : null,
  };
}

const union = (base: string[], mine: string[], theirs: string[]) => {
  const was = new Set(base), have = new Set(mine);
  return [...new Set([...theirs.filter((x) => have.has(x) || !was.has(x)), ...mine.filter((x) => !was.has(x))])];
};
const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
/** Key order is ignored because Postgres does not keep it. */
export const same = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
/** Per key: my value if I changed it since `base`, otherwise theirs. */
function pick<T>(base: Record<string, T>, mine: Record<string, T>, theirs: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const v = same(mine[k], base[k]) ? theirs[k] : mine[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}
/**
 * Three-way merge. `base` is the last copy this device and the account agreed on, so a removal on one
 * device is not undone by the other. With an empty base, nothing from either side is lost.
 */
export function merge(base: Tracker, mine: Tracker, theirs: Tracker): Tracker {
  const ids = union(base.plans.map((p) => p.id), mine.plans.map((p) => p.id), theirs.plans.map((p) => p.id));
  const find = (t: Tracker, id: string) => t.plans.find((p) => p.id === id);
  return {
    v: 1,
    favorites: {
      builds: union(base.favorites.builds, mine.favorites.builds, theirs.favorites.builds),
      items: union(base.favorites.items, mine.favorites.items, theirs.favorites.items),
      bosses: union(base.favorites.bosses, mine.favorites.bosses, theirs.favorites.bosses),
    },
    wishlist: union(base.wishlist, mine.wishlist, theirs.wishlist),
    owned: union(base.owned, mine.owned, theirs.owned),
    affixes: union(base.affixes, mine.affixes, theirs.affixes),
    plans: ids.flatMap((id) => {
      const a = find(mine, id), b = find(theirs, id), was = find(base, id);
      if (!a || !b) return a ?? b ?? [];
      // Runs are counters: add what this device counted since the last sync.
      const runs = { ...b.runs };
      for (const [k, n] of Object.entries(a.runs)) runs[k] = Math.max(0, was ? (b.runs[k] ?? 0) + n - (was.runs[k] ?? 0) : Math.max(n, b.runs[k] ?? 0));
      return { ...b, name: was && a.name !== was.name ? a.name : b.name, runs };
    }),
    points: pick(base.points, mine.points, theirs.points),
    keys: pick(base.keys, mine.keys, theirs.keys),
    season: mine.season === base.season ? theirs.season : mine.season,
  };
}
export const isEmpty = (t: Tracker) => same({ ...t, season: null }, EMPTY);

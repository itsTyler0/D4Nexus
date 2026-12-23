"use client";
import { useSyncExternalStore } from "react";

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
const KEY = "companion-tracker";
let state: Tracker = EMPTY;
let ready = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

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
function read() {
  try { state = sanitize(JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { state = EMPTY; }
}
function boot() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  read();
  window.addEventListener("storage", (e) => { if (e.key === KEY) { read(); emit(); } });
}
export function update(fn: (t: Tracker) => Tracker) {
  boot();
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep it for this visit */ }
  emit();
}
const subscribe = (f: () => void) => { boot(); subs.add(f); return () => { subs.delete(f); }; };
export const useTracker = () => useSyncExternalStore(subscribe, () => { boot(); return state; }, () => EMPTY);
/** False during server render and hydration, so saved state never causes a mismatch. */
export const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const toggleFavorite = (kind: keyof Tracker["favorites"], id: string) => update((t) => ({ ...t, favorites: { ...t.favorites, [kind]: flip(t.favorites[kind], id) } }));
export const toggleOwned = (id: string) => update((t) => ({ ...t, owned: flip(t.owned, id) }));
export const toggleWish = (id: string) => update((t) => ({ ...t, wishlist: flip(t.wishlist, id) }));
export const toggleAffix = (key: string) => update((t) => ({ ...t, affixes: flip(t.affixes, key) }));
export const setSeason = (season: number | null) => update((t) => ({ ...t, season }));
export const setPoints = (key: string, points: number[]) => update((t) => ({ ...t, points: { ...t.points, [key]: points } }));
export const savePlan = (p: SavedPlan) => update((t) => ({ ...t, plans: [p, ...t.plans.filter((x) => x.id !== p.id)] }));
export const removePlan = (id: string) => update((t) => ({ ...t, plans: t.plans.filter((x) => x.id !== id) }));
export const addRun = (id: string, bossId: string, by: number) =>
  update((t) => ({ ...t, plans: t.plans.map((p) => (p.id === id ? { ...p, runs: { ...p.runs, [bossId]: Math.max(0, (p.runs[bossId] ?? 0) + by) } } : p)) }));
export const setKeys = (id: string, n: number) => update((t) => ({ ...t, keys: { ...t.keys, [id]: Math.max(0, Math.min(99999, Math.floor(n) || 0)) } }));

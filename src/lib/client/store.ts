"use client";
import { useSyncExternalStore } from "react";

import { EMPTY, sanitize, type SavedPlan, type Tracker } from "@/lib/tracker";

export { EMPTY, sanitize, type SavedPlan, type Tracker };
const KEY = "companion-tracker";
let state: Tracker = EMPTY;
let ready = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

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
  onChange?.();
}
let onChange: (() => void) | null = null;
/** Account sync listens here. Only changes made in this tab count, not ones arriving from another. */
export const onTrackerChange = (fn: () => void) => { onChange = fn; };
export const trackerNow = () => { boot(); return state; };
/** Puts a synced copy in place without announcing it as a new change. */
export function replaceTracker(t: Tracker) {
  const fn = onChange;
  onChange = null;
  update(() => t);
  onChange = fn;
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

"use client";
import { useSyncExternalStore } from "react";
import { EMPTY, isEmpty, merge, same, sanitize, type Tracker } from "@/lib/tracker";
import { onTrackerChange, replaceTracker, trackerNow } from "./store";

export interface User { username: string; email: string | null; admin?: boolean; owner?: boolean; src: string | null }
export interface AccountState {
  /** `expired`: this browser was signed in, but the session has ended. */
  status: "loading" | "out" | "in" | "expired" | "off" | "error";
  user: User | null;
  sync: "saved" | "saving" | "offline" | "full";
  resetByEmail: boolean;
}
/** Which account this browser syncs with, and the last copy both sides agreed on. */
interface Link { username: string; revision: number; base: Tracker }
const KEY = "companion-account";
const SERVER: AccountState = { status: "loading", user: null, sync: "saved", resetByEmail: false };
let state = SERVER;
const subs = new Set<() => void>();
const set = (p: Partial<AccountState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

function link(): Link | null {
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? "null"); return l && typeof l.username === "string" && Number.isInteger(l.revision) ? { username: l.username, revision: l.revision, base: sanitize(l.base) } : null; } catch { return null; }
}
const setLink = (l: Link | null) => { try { if (l) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch { /* storage is blocked */ } };

async function post(action: string, body: unknown = {}) {
  const r = await fetch(`/api/account/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, ok: r.ok, body: (await r.json().catch(() => ({}))) as Record<string, unknown> };
}

/** Takes in the account's copy, keeping whatever changed here since the last sync. */
function take(username: string, data: Tracker, revision: number) {
  const l = link();
  const mine = trackerNow();
  // Progress left behind by a different account is not this player's.
  const next = l && l.username !== username ? data : merge(l?.base ?? EMPTY, mine, data);
  if (!same(next, mine)) replaceTracker(next);
  setLink({ username, revision, base: data });
}

let running: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const later = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => void push(), ms); };
/** Sends local changes until both sides match. */
function push(): Promise<void> {
  return (running ??= loop().finally(() => { running = null; }));
}
async function loop() {
  for (let i = 0; i < 6; i++) {
    const l = link(), mine = trackerNow();
    if (state.status !== "in" || !l) return;
    if (same(mine, l.base)) return set({ sync: "saved" });
    set({ sync: "saving" });
    let r;
    try { r = await post("progress", { data: mine, revision: l.revision }); } catch { set({ sync: "offline" }); return later(30_000); }
    if (r.ok) setLink({ username: l.username, revision: Number(r.body.revision), base: mine });
    else if (r.status === 409) take(l.username, sanitize(r.body.data), Number(r.body.revision));
    else if (r.status === 401) return set({ status: "expired", user: null });
    else if (r.status === 413) return set({ sync: "full" });
    else { set({ sync: "offline" }); return later(60_000); }
  }
  later(5_000);
}

let checked = 0;
/** Reads the account and its progress. */
export async function refresh() {
  checked = Date.now();
  let r: { enabled?: boolean; resetByEmail?: boolean; user?: User | null; progress?: { data: unknown; revision: number } | null };
  try {
    const res = await fetch("/api/account", { cache: "no-store" });
    if (!res.ok) throw new Error();
    r = await res.json();
  } catch { return set(state.status === "in" ? { sync: "offline" } : { status: "error" }); }
  if (!r.enabled) return set({ status: "off", user: null });
  const resetByEmail = !!r.resetByEmail;
  if (!r.user || !r.progress) return set({ status: link() ? "expired" : "out", user: null, resetByEmail });
  await running;
  const l = link();
  if (!l || l.username !== r.user.username || r.progress.revision > l.revision) take(r.user.username, sanitize(r.progress.data), r.progress.revision);
  set({ status: "in", user: r.user, resetByEmail });
  await push();
}

let booted = false;
function boot() {
  if (booted || typeof window === "undefined") return;
  booted = true;
  onTrackerChange(() => { if (state.status === "in") { set({ sync: "saving" }); later(1200); } });
  // Leaving the page: don't wait for the pause in typing.
  document.addEventListener("visibilitychange", () => {
    if (state.status !== "in") return;
    if (document.visibilityState === "hidden") { clearTimeout(timer); void push(); } else if (Date.now() - checked > 30_000) void refresh();
  });
  window.addEventListener("online", () => { if (state.status === "in") void push(); });
  // Visitors who never signed in here cost no request.
  if (link()) void refresh(); else queueMicrotask(() => { if (state.status === "loading") set({ status: "out" }); });
}
const subscribe = (f: () => void) => { subs.add(f); boot(); return () => { subs.delete(f); }; };
export const useAccount = () => useSyncExternalStore(subscribe, () => state, () => SERVER);

/** Each returns a message to show, or null when it worked. */
async function act(action: string, body: unknown): Promise<string | null> {
  try { const r = await post(action, body); return r.ok ? null : String(r.body.message ?? "Something went wrong. Try again."); } catch { return "The site can't be reached. Check your connection."; }
}
async function enter(action: string, body: unknown) {
  const bad = await act(action, body);
  if (!bad) await refresh();
  return bad;
}
export const signUp = (username: string, password: string, email: string) => enter("signup", { username, password, email });
export const signIn = (login: string, password: string) => enter("signin", { login, password });
export const resetPassword = (token: string, password: string) => enter("reset", { token, password });
export const forgot = (email: string) => act("forgot", { email });
export const changeEmail = (email: string, current: string) => enter("email", { email, current });
export const choosePortrait = (portrait: string | null) => enter("picture", { portrait });
/** Crops to a square and shrinks it here, so a phone photo isn't sent at full size. */
export async function uploadPicture(file: File): Promise<string | null> {
  let image: string;
  try {
    const bmp = await createImageBitmap(file), side = Math.min(bmp.width, bmp.height), c = document.createElement("canvas");
    c.width = c.height = 256;
    c.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
    bmp.close();
    image = c.toDataURL("image/webp", 0.9).split(",")[1];
  } catch { return "That file isn't a picture this browser can open. Try a JPG, PNG or WebP."; }
  return enter("picture", { image });
}
export const changePassword = (current: string, password: string) => act("password", { current, password });
/** Saves first, then clears this browser, so the next person here doesn't see or inherit the progress. */
export async function signOut() {
  clearTimeout(timer);
  await push();
  const l = link();
  if (state.sync === "offline" || (l && !same(trackerNow(), l.base))) return "Your latest changes haven't been saved yet. Check your connection and try again.";
  const bad = await act("signout", {});
  if (!bad) leave();
  return bad;
}
/** The account goes; progress stays in this browser. */
export async function deleteAccount(current: string) {
  const bad = await act("delete", { current });
  if (!bad) { setLink(null); set({ status: "out", user: null }); }
  return bad;
}
function leave() { setLink(null); replaceTracker(EMPTY); set({ status: "out", user: null, sync: "saved" }); }
export const hasLocalProgress = () => !isEmpty(trackerNow());

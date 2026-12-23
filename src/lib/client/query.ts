"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";

const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
if (typeof window !== "undefined") window.addEventListener("popstate", emit);
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Filter and tab state kept in the address bar, so any view can be shared. Never reloads the page. */
export function useQuery() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k);
    const q = p.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
    emit();
  }, []);
  return [params, set] as const;
}

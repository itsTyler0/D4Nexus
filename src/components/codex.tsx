"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { BuildCard, Codex } from "@/lib/codex";
import { indexFarm, type FarmIndex } from "@/lib/farming";

export interface CodexIndex {
  raw: Codex;
  ix: FarmIndex;
  skill: Map<string, Codex["skills"][number]>;
  build: Map<string, BuildCard>;
  cls: Map<string, Codex["classes"][number]>;
}
interface Ctx { codex: CodexIndex | null; error: boolean; retry: () => void }
const C = createContext<Ctx>({ codex: null, error: false, retry: () => {} });
export const useCodex = () => useContext(C);

/** Loads the compact dataset once per visit, after the page is interactive. */
export function CodexProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<Codex | null>(null);
  const [error, setError] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/codex", { signal: ac.signal }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((d) => { setRaw(d); setError(false); }).catch((e) => { if (e?.name !== "AbortError") setError(true); });
    return () => ac.abort();
  }, [n]);
  const retry = useCallback(() => { setError(false); setN((x) => x + 1); }, []);
  const value = useMemo<Ctx>(() => ({
    error, retry,
    codex: raw && { raw, ix: indexFarm(raw), skill: new Map(raw.skills.map((s) => [s.id, s])), build: new Map(raw.builds.map((b) => [b.id, b])), cls: new Map(raw.classes.map((c) => [c.id, c])) },
  }), [raw, error, retry]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function CodexGate({ children, rows = 4 }: { children: (c: CodexIndex) => ReactNode; rows?: number }) {
  const { codex, error, retry } = useCodex();
  if (codex) return children(codex);
  if (error) return <div className="panel p-6 text-center" role="alert"><p className="font-display text-xl">The item data didn&apos;t load</p><p className="mt-1 text-ash">Check your connection. Your saved progress is safe.</p><button className="btn mt-3" onClick={retry}>Try again</button></div>;
  return <div className="space-y-3" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-20" />)}</div>;
}

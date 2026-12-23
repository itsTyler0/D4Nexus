"use client";
import { useMemo } from "react";
import { useQuery } from "@/lib/client/query";
import type { BuildCard } from "@/lib/codex";
import { ACTIVITY, BuildRow } from "./build-card";
import { ClassEmblem } from "./icons";
import { Pick } from "./loot-table";
import { Empty } from "./ui";

export function BuildsBrowser({ builds, classes, phase }: { builds: BuildCard[]; classes: { id: string; name: string; color: string }[]; phase: "endgame" | "leveling" }) {
  const [q, set] = useQuery();
  const g = (k: string) => q.get(k) ?? "";
  const by = new Map(classes.map((c) => [c.id, c]));
  const key = q.toString();
  const shown = useMemo(() => {
    const p = new URLSearchParams(key), v = (k: string) => p.get(k) ?? "";
    const ph = v("phase") || phase, t = v("q").toLowerCase();
    return builds.filter((b) => (ph === "all" || b.phase === ph) && (!v("class") || b.classId === v("class")) && (!v("tier") || (v("tier") === "none" ? !b.tier : b.tier === v("tier"))) && (!v("for") || b.activities.includes(v("for") as never)) && (!v("gear") || b.gearNeed === v("gear"))
      && (!v("beginner") || b.beginner?.value) && (!v("hc") || (v("hc") === "yes" ? b.hardcore === true : b.hardcore === null)) && (!v("full") || b.detail === "guide") && (!t || b.name.toLowerCase().includes(t) || b.creator.toLowerCase().includes(t)));
  }, [builds, key, phase]);
  const any = ["class", "tier", "for", "gear", "beginner", "hc", "full", "q", "phase"].some(g);
  return (
    <div>
      <div className="mb-3 grid grid-cols-4 gap-1.5 sm:grid-cols-8" role="group" aria-label="Class">{classes.map((c) => <button key={c.id} aria-pressed={g("class") === c.id} className="chip !h-auto flex-col !gap-1 !px-1 py-2 text-sm" onClick={() => set({ class: g("class") === c.id ? "" : c.id })}><ClassEmblem id={c.id} name={c.name} size={30} /><span className="max-w-full truncate">{c.name}</span></button>)}</div>
      <div role="search" className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        <input className="field max-md:col-span-2" type="search" placeholder="Build or creator" aria-label="Build or creator" value={g("q")} onChange={(e) => set({ q: e.target.value })} />
        <Pick label="Phase" v={g("phase") === phase ? "" : g("phase")} on={(v) => set({ phase: v })} all={phase === "endgame" ? "Endgame" : "Leveling"} opts={[phase === "endgame" ? ["leveling", "Leveling"] : ["endgame", "Endgame"], ["all", "Both"]]} />
        <Pick label="Tier" v={g("tier")} on={(v) => set({ tier: v })} all="All tiers" opts={[["S", "S tier"], ["A", "A tier"], ["B", "B tier"], ["C", "C tier"], ["none", "Not ranked"]]} />
        <Pick label="Activity" v={g("for")} on={(v) => set({ for: v })} all="All activities" opts={Object.entries(ACTIVITY)} />
        <Pick label="Gear needed" v={g("gear")} on={(v) => set({ gear: v })} all="Any gear" opts={[["low", "Low gear needs"], ["medium", "Medium gear needs"], ["high", "High gear needs"]]} />
        <Pick label="Beginner" v={g("beginner")} on={(v) => set({ beginner: v })} all="Any experience" opts={[["yes", "Beginner friendly*"]]} />
        <Pick label="Hardcore" v={g("hc")} on={(v) => set({ hc: v })} all="Any mode" opts={[["yes", "Rated for Hardcore"], ["none", "Not rated for Hardcore"]]} />
      </div>
      <div className="mb-2 flex min-h-9 flex-wrap items-center gap-3 text-ash"><p className="num" aria-live="polite">{shown.length} builds</p><label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#a32934]" checked={!!g("full")} onChange={(e) => set({ full: e.target.checked ? "1" : "" })} />Only builds with gear imported</label>{any && <button className="btn" onClick={() => set(Object.fromEntries(["class", "tier", "for", "gear", "beginner", "hc", "full", "q", "phase"].map((k) => [k, ""])))}>Clear filters</button>}</div>
      {shown.length ? <ul className="space-y-2">{shown.map((b) => <BuildRow key={b.id} b={b} cls={by.get(b.classId)} />)}</ul> : <Empty title="No builds match these filters">{g("hc") === "yes" ? "None of our sources rate builds for Hardcore yet, so we don't guess." : "Try removing a filter."}</Empty>}
      <p className="mt-4 text-sm text-dust">*Beginner friendly is our own rule: low gear needs, or a leveling build rated S or A. Tiers come from each build&apos;s source.</p>
    </div>
  );
}

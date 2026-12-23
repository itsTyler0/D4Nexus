"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { ACQUISITION, type AcquisitionKind } from "@/lib/acquisition";
import { useQuery } from "@/lib/client/query";
import type { Item } from "@/lib/types";
import { Pick } from "./loot-table";
import { Entity } from "./tooltip";
import { Empty } from "./ui";

export interface ItemRow { id: string; name: string; kind: Item["kind"]; rarity: Item["rarity"]; slot: string; type: string; classes: string[]; acq: AcquisitionKind; seasonal: boolean }
const KINDS: [string, string][] = [["", "Everything"], ["unique", "Uniques"], ["mythic", "Mythic Uniques"], ["aspect", "Legendary Aspects"], ["equipment", "Equipment"], ["set", "Set Talismans"], ["charm", "Charms and Seals"], ["boss_key", "Boss materials"], ["rune", "Runes"], ["gem", "Gems"], ["material", "Crafting materials"], ["seasonal", "Recent seasonal items"]];

export function ItemsBrowser({ rows, classes }: { rows: ItemRow[]; classes: { id: string; name: string }[] }) {
  const [q, set] = useQuery();
  const [limit, setLimit] = useState(90);
  const kind = q.get("kind") ?? "", cls = q.get("class") ?? "", slot = q.get("slot") ?? "", acq = q.get("from") ?? "", text = q.get("q") ?? "";
  const t = useDeferredValue(text.trim().toLowerCase());
  const shown = useMemo(() => rows.filter((r) => (!kind || (kind === "charm" ? r.kind === "charm" || r.kind === "seal" : kind === "seasonal" ? r.seasonal : r.kind === kind)) && (!cls || !r.classes.length || r.classes.includes(cls)) && (!slot || r.slot === slot) && (!acq || r.acq === acq) && (!t || r.name.toLowerCase().includes(t) || r.type.toLowerCase().includes(t))), [rows, kind, cls, slot, acq, t]);
  const slots = useMemo(() => [...new Set(rows.map((r) => r.slot))].sort(), [rows]);
  const change = (p: Record<string, string>) => { setLimit(90); set(p); };
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Item kind">{KINDS.map(([k, n]) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => change({ kind: k })}>{n}</button>)}</div>
      <div role="search" className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <input className="field max-lg:col-span-2" type="search" aria-label="Item name" placeholder="Item name or type" value={text} onChange={(e) => change({ q: e.target.value })} />
        <Pick label="Class" v={cls} on={(v) => change({ class: v })} opts={classes.map((c) => [c.id, c.name])} all="All classes" />
        <Pick label="Slot" v={slot} on={(v) => change({ slot: v })} opts={slots.map((s) => [s, s])} all="All slots" />
        <Pick label="How to get it" v={acq} on={(v) => change({ from: v })} opts={Object.entries(ACQUISITION).map(([k, v]) => [k, v.label])} all="Any source" />
      </div>
      <p className="num mb-2 text-ash" aria-live="polite">{shown.length} items</p>
      {!shown.length ? <Empty title="No items match these filters">Try another kind or clear the search.</Empty> : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{shown.slice(0, limit).map((r) => (
          <li key={r.id} className="panel flex min-w-0 items-center gap-3 px-3 py-2"><div className="min-w-0 flex-1"><Entity type="item" id={r.id} name={r.name} rarity={r.rarity} icon size={36} className="font-medium" /></div><span className="shrink-0 text-right text-sm text-dust">{r.type}<br />{ACQUISITION[r.acq].label}</span></li>
        ))}</ul>
      )}
      {shown.length > limit && <button className="btn mt-3 w-full" onClick={() => setLimit(limit + 180)}>Show more ({shown.length - limit} left)</button>}
    </div>
  );
}

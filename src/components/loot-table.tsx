"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@/lib/client/query";
import type { LootRow } from "@/lib/server/loot";
import { Entity } from "./tooltip";
import { Empty, RARITY_LABEL } from "./ui";

type Key = "name" | "type" | "rarity" | "class" | "sources" | "boss" | "key" | "torment";
const COLS: [Key, string][] = [["name", "Item"], ["type", "Item type"], ["rarity", "Rarity"], ["class", "Class"], ["sources", "Drop sources"], ["boss", "Recommended boss"], ["key", "Required key"], ["torment", "Torment"]];
const PAGE = 60;

export function LootTable({ rows, classes, bosses }: { rows: LootRow[]; classes: { id: string; name: string }[]; bosses: { id: string; name: string }[] }) {
  const [q, set] = useQuery();
  const [limit, setLimit] = useState(PAGE);
  const cn = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const clsText = (r: LootRow) => (r.classes.length ? r.classes.map((c) => cn.get(c)).join(", ") : "All");
  const f = { q: q.get("q") ?? "", cls: q.get("class") ?? "", boss: q.get("boss") ?? "", slot: q.get("slot") ?? "", rarity: q.get("rarity") ?? "", farm: q.get("farm") ?? "" };
  const sort = (q.get("sort") as Key | null) ?? "name";
  const desc = q.get("dir") === "desc";
  const key = useDeferredValue(JSON.stringify([f, sort, desc]));
  const slots = useMemo(() => [...new Set(rows.map((r) => r.slot))].sort(), [rows]);

  const shown = useMemo(() => {
    const [g, by, down] = JSON.parse(key) as [typeof f, Key, boolean];
    const t = g.q.trim().toLowerCase();
    const val = (r: LootRow): string => ({ name: r.name, type: r.type, rarity: r.rarity, class: r.classes.length ? cn.get(r.classes[0])! : "", sources: r.sources.length ? String(99 - r.sources.length).padStart(2, "0") + r.sources[0].name : "zz", boss: r.boss?.name ?? "zz", key: r.key || "zz", torment: r.torment || "zz" })[by];
    return rows
      .filter((r) => (!t || r.name.toLowerCase().includes(t) || r.type.toLowerCase().includes(t)) && (!g.cls || !r.classes.length || r.classes.includes(g.cls)) && (!g.boss || r.sources.some((s) => s.id === g.boss)) && (!g.slot || r.slot === g.slot) && (!g.rarity || r.rarity === g.rarity)
        && (!g.farm || (g.farm === "targeted" ? r.farm === "targeted" : g.farm === "boss" ? r.farm !== "none" : r.farm === "none")))
      .sort((a, b) => val(a).localeCompare(val(b)) * (down ? -1 : 1) || a.name.localeCompare(b.name));
  }, [rows, key, cn]);
  const change = (p: Record<string, string>) => { setLimit(PAGE); set(p); };
  const any = Object.values(f).some(Boolean);

  const sources = (r: LootRow) => r.sources.length ? (
    <span className="flex flex-wrap gap-x-2 gap-y-0.5">{r.sources.map((s) => <span key={s.id} className="whitespace-nowrap"><Entity type="boss" id={s.id} name={s.name} />{s.reported && <span className="text-dust" title="Reported by a guide but not confirmed"> (reported)</span>}</span>)}</span>
  ) : <span className="text-dust" title={r.note}>{r.farm === "iconic" || r.farm === "general" ? "Any lair boss" : r.note.startsWith("A random") ? "World drop only" : "Not verified"}</span>;

  return (
    <div>
      <div role="search" className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <input className="field max-md:col-span-2" type="search" placeholder="Item name or type" aria-label="Item name or type" value={f.q} onChange={(e) => change({ q: e.target.value })} />
        <Pick label="Class" v={f.cls} on={(v) => change({ class: v })} opts={classes.map((c) => [c.id, c.name])} all="All classes" />
        <Pick label="Boss" v={f.boss} on={(v) => change({ boss: v })} opts={bosses.map((c) => [c.id, c.name])} all="All bosses" />
        <Pick label="Slot" v={f.slot} on={(v) => change({ slot: v })} opts={slots.map((s) => [s, s])} all="All slots" />
        <Pick label="Rarity" v={f.rarity} on={(v) => change({ rarity: v })} opts={[["unique", "Unique"], ["mythic", "Mythic Unique"]]} all="Unique and Mythic" />
        <Pick label="Source" v={f.farm} on={(v) => change({ farm: v })} opts={[["targeted", "Target-farmable"], ["boss", "Any boss source"], ["world", "No boss source"]]} all="Any source" />
      </div>
      <div className="mb-2 flex min-h-9 items-center gap-3 text-ash"><p aria-live="polite" className="num">{shown.length} of {rows.length} items</p>{any && <button className="btn" onClick={() => change({ q: "", class: "", boss: "", slot: "", rarity: "", farm: "" })}>Clear filters</button>}
        <label className="ml-auto flex items-center gap-2 lg:hidden"><span className="max-xs:sr-only">Sort</span><select className="field" value={`${sort}:${desc ? "desc" : ""}`} onChange={(e) => { const [s, d] = e.target.value.split(":"); change({ sort: s, dir: d }); }}>{COLS.flatMap(([k, n]) => [<option key={k} value={`${k}:`}>{n}, A to Z</option>, <option key={`${k}d`} value={`${k}:desc`}>{n}, Z to A</option>])}</select></label>
      </div>
      {!shown.length ? <Empty title="No items match these filters">Try removing the boss or slot filter.</Empty> : (
        <>
          <div className="panel hidden lg:block">
            <table className="w-full border-collapse text-left">
              <thead><tr className="border-b border-line">{COLS.map(([k, n]) => (
                <th key={k} scope="col" aria-sort={sort === k ? (desc ? "descending" : "ascending") : "none"} className="sticky top-[6.1rem] z-10 bg-[#1b161a] p-0 font-medium"><button className={`flex w-full items-center gap-1 px-3 py-2 text-left hover:text-white ${sort === k ? "text-white" : "text-ash"}`} onClick={() => change({ sort: k, dir: sort === k && !desc ? "desc" : "" })}>{n}{sort === k && (desc ? <ArrowDown className="size-3.5" /> : <ArrowUp className="size-3.5" />)}</button></th>
              ))}</tr></thead>
              <tbody>{shown.slice(0, limit).map((r) => (
                <tr key={r.id} className="border-b border-line/60 align-middle last:border-0 hover:bg-[#1d181c]">
                  <td className="px-3 py-1.5 font-medium"><Entity type="item" id={r.id} name={r.name} rarity={r.rarity} icon size={36} /></td>
                  <td className="px-3 py-1.5 text-ash">{r.type}</td><td className="px-3 py-1.5 text-ash">{RARITY_LABEL[r.rarity]}</td><td className="px-3 py-1.5 text-ash">{clsText(r)}</td>
                  <td className="max-w-[20rem] px-3 py-1.5">{sources(r)}</td>
                  <td className="px-3 py-1.5">{r.boss ? <Entity type="boss" id={r.boss.id} name={r.boss.name} icon size={28} /> : <span className="text-dust">None</span>}</td>
                  <td className="px-3 py-1.5 text-ash">{r.key || <span className="text-dust">None</span>}</td><td className="px-3 py-1.5 whitespace-nowrap text-ash">{r.torment || <span className="text-dust">None</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <ul className="space-y-2 lg:hidden">{shown.slice(0, limit).map((r) => (
            <li key={r.id} className="panel p-3">
              <Entity type="item" id={r.id} name={r.name} rarity={r.rarity} icon size={38} className="text-lg font-medium" />
              <p className="mt-1 text-sm text-ash">{RARITY_LABEL[r.rarity]} {r.type}, {r.classes.length ? clsText(r) : "all classes"}</p>
              <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-2 gap-y-1 text-sm"><dt className="text-dust">Drops from</dt><dd>{sources(r)}</dd>{r.boss && <><dt className="text-dust">Farm first</dt><dd><Entity type="boss" id={r.boss.id} name={r.boss.name} /></dd><dt className="text-dust">Key</dt><dd>{r.key}</dd><dt className="text-dust">Torment</dt><dd>{r.torment}</dd></>}</dl>
            </li>
          ))}</ul>
          {shown.length > limit && <button className="btn mt-3 w-full" onClick={() => setLimit(limit + PAGE * 2)}>Show more ({shown.length - limit} left)</button>}
        </>
      )}
    </div>
  );
}
export function Pick({ label, v, on, opts, all }: { label: string; v: string; on: (v: string) => void; opts: (readonly [string, string])[]; all: string }) {
  return <select className={`field ${v ? "!border-[#9a323b]" : ""}`} aria-label={label} value={v} onChange={(e) => on(e.target.value)}><option value="">{all}</option>{opts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
}

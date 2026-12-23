"use client";
import { useMemo, useState } from "react";
import { useTracker } from "@/lib/client/store";
import { bestBoss, optimize, recommend, type Goal } from "@/lib/farming";
import type { Torment } from "@/lib/types";
import { CodexGate, type CodexIndex } from "./codex";
import { Entity } from "./tooltip";

export const Optimizer = ({ torments }: { torments: Torment[] }) => <CodexGate rows={5}>{(c) => <Inner c={c} torments={torments} />}</CodexGate>;
const START: Record<number, string> = { 1: "20", 4: "35", 8: "90" };

function Inner({ c, torments }: { c: CodexIndex; torments: Torment[] }) {
  const t = useTracker();
  const [cls, setCls] = useState("");
  const [item, setItem] = useState("");
  const [bossPick, setBoss] = useState("");
  const [times, setTimes] = useState<Record<number, string>>(START);
  const [max, setMax] = useState(8);
  const [between, setBetween] = useState("30");
  const [limited, setLimited] = useState(false);
  const [keys, setKeys] = useState("");
  const [hours, setHours] = useState("2");
  const [goalPick, setGoal] = useState<Goal | "">("");
  const items = useMemo(() => c.raw.items.filter((i) => ["unique", "mythic"].includes(i.kind) && (!cls || !i.classes.length || i.classes.includes(cls)) && recommend(c.ix, i.id).kind !== "none").sort((a, b) => a.name.localeCompare(b.name)), [c, cls]);
  const target = c.ix.item.get(item);
  const boss = c.ix.boss.get(bossPick || (item ? (bestBoss(recommend(c.ix, item, cls || undefined)) ?? "") : "")) ?? c.ix.boss.get("duriel") ?? c.raw.bosses[0];
  const goal: Goal = goalPick || (target?.rarity === "mythic" ? "mythic" : "any");
  const mat = boss.materials[0];
  const matName = c.ix.material.get(mat.materialId)?.name ?? "keys";
  const have = keys === "" ? (t.keys[mat.materialId] ?? 0) : Number(keys);
  const num = (v: string | undefined) => (v && Number(v) > 0 ? Number(v) : null);
  const levels = torments.filter((x) => x.id >= boss.minTorment && x.id <= max);
  const res = optimize(torments, { torments: levels.map((x) => ({ id: x.id, killSeconds: num(times[x.id]) })), betweenSeconds: Math.max(0, Number(between) || 0), keys: limited ? have : null, keysPerRun: mat.qty, hours: Math.max(0, Number(hours) || 0), goal });
  const best = res.best && torments.find((x) => x.id === res.best!.tormentId)!;
  return (
    <div className="grid gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
      <form className="panel space-y-3 self-start p-4" onSubmit={(e) => e.preventDefault()}>
        <div className="grid grid-cols-2 gap-3">
          <F l="Class"><select className="field" value={cls} onChange={(e) => { setCls(e.target.value); setItem(""); }}><option value="">Any class</option>{c.raw.classes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
          <F l="Target item"><select className="field" value={item} onChange={(e) => { setItem(e.target.value); setBoss(""); }}><option value="">No specific item</option>{items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
          <F l="Boss"><select className="field" value={boss.id} onChange={(e) => setBoss(e.target.value)}>{c.raw.bosses.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
          <F l="Farming for"><select className="field" value={goal} onChange={(e) => setGoal(e.target.value as Goal)}><option value="any">Any copy</option><option value="ancestral">Ancestral copy</option><option value="mythic">Mythic Unique</option></select></F>
          <F l="Highest Torment you can clear"><select className="field" value={max} onChange={(e) => setMax(Number(e.target.value))}>{torments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></F>
          <F l="Seconds between runs"><input className="field num" type="number" min={0} value={between} onChange={(e) => setBetween(e.target.value)} /></F>
          <F l="Session length (hours)"><input className="field num" type="number" min={0.25} step={0.25} value={hours} onChange={(e) => setHours(e.target.value)} /></F>
          {limited && <F l={`${matName} you have`}><input className="field num" type="number" min={0} value={keys === "" ? have || "" : keys} placeholder="0" onChange={(e) => setKeys(e.target.value || "0")} /></F>}
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#a32934]" checked={limited} onChange={(e) => setLimited(e.target.checked)} />Limit by the keys I have</label>
        <fieldset><legend className="font-medium">Average kill time in seconds</legend><p className="text-sm text-dust">The starting values are examples. Replace them with yours; blanks are estimated.</p><div className="mt-2 grid grid-cols-3 gap-2">{levels.map((x) => <label key={x.id} className="text-sm text-ash">{x.name}<input className="field num mt-0.5" type="number" min={1} value={times[x.id] ?? ""} placeholder="auto" onChange={(e) => setTimes({ ...times, [x.id]: e.target.value })} /></label>)}</div></fieldset>
      </form>
      <section className="min-w-0 space-y-4" aria-live="polite">
        <div className="panel p-5"><p className="text-ash">Best for this session</p><p className="font-display text-4xl">{best ? best.name : "Not enough to work with"}</p>{res.best && <p className="num mt-1 text-ash"><span className="text-bone">{res.best.runs}</span> runs of <Entity type="boss" id={boss.id} name={boss.name} /> in {res.best.minutes >= 90 ? `${(res.best.minutes / 60).toFixed(1)} hours` : `${Math.round(res.best.minutes)} minutes`}, using <span className="text-bone">{res.best.runs * mat.qty}</span> {res.best.runs * mat.qty === 1 || matName.endsWith("s") ? matName : `${matName}s`}.</p>}<ul className="mt-3 list-disc space-y-1 pl-5 text-ash">{res.reasoning.map((r) => <li key={r}>{r}</li>)}</ul></div>
        {res.rows.length > 0 && <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison by Torment"><table className="num w-full min-w-[38rem] text-left"><thead className="text-ash"><tr className="border-b border-line">{["Torment", "Kill time", "Runs per hour", "Keys per hour", "Total runs", "Quality vs Torment I", "Efficiency"].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr></thead><tbody>{res.rows.map((r) => <tr key={r.tormentId} className={`border-b border-line/60 last:border-0 ${r.tormentId === res.best?.tormentId ? "bg-[#2b1418]" : ""}`}><th scope="row" className="px-3 py-2 font-medium">{torments.find((x) => x.id === r.tormentId)!.name}</th><td className="px-3 py-2">{r.killSeconds.toLocaleString("en-US")}s{r.estimated && <span className="text-dust"> est.</span>}</td><td className="px-3 py-2">{r.runsPerHour.toFixed(1)}</td><td className="px-3 py-2">{r.keysPerHour.toFixed(1)}</td><td className="px-3 py-2">{r.runs}</td><td className="px-3 py-2">{r.quality.toFixed(1)}×</td><td className="px-3 py-2"><div className="flex items-center gap-2"><div className="h-2 w-20 bg-[#0c090c]"><div className="h-full bg-[#b5303c]" style={{ width: `${r.efficiency * 100}%` }} /></div>{Math.round(r.efficiency * 100)}%</div></td></tr>)}</tbody></table></div>}
        <p className="text-sm text-dust">Each run opens one hoard, so total runs is also the number of loot opportunities. The Unique from the boss&apos;s pool is guaranteed in every hoard at any Torment. Fight mechanics can cap how fast a kill gets, so your own times beat our estimates.</p>
      </section>
    </div>
  );
}
const F = ({ l, children }: { l: string; children: React.ReactNode }) => <label className="flex flex-col justify-end gap-1 text-sm text-ash">{l}{children}</label>;

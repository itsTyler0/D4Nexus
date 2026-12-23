"use client";
import { Minus, Plus } from "lucide-react";
import { useMemo } from "react";
import { setKeys, toggleOwned, useTracker } from "@/lib/client/store";
import type { Need } from "@/lib/codex";
import { buildPlan, placeOf, tormentAdvice } from "@/lib/farming";
import { OwnedCheck } from "./actions";
import type { CodexIndex } from "./codex";
import { Backdrop } from "./icons";
import { Entity } from "./tooltip";
import { joinList } from "./ui";

/** The ordered boss route for a set of needs. Used by the planner and by every build page. */
export function FarmRoute({ c, needs, classId, runs, onRun }: { c: CodexIndex; needs: Need[]; classId?: string; runs?: Record<string, number>; onRun?: (bossId: string, by: number) => void }) {
  const t = useTracker();
  const plan = useMemo(() => buildPlan(c.ix, needs.filter((n) => n.group === "unique" || (n.group === "charm" && c.ix.item.get(n.id)?.kind !== "set")).map((n) => ({ itemId: n.id, requirement: n.requirement })), new Set(t.owned), classId), [c, needs, t.owned, classId]);
  const req = new Map(needs.map((n) => [n.id, n.requirement]));
  if (!plan.stops.length && !plan.anyLair.length && !plan.unfarmable.length) return <p className="panel p-4 text-ok">You own every Unique on this list. Nothing left to farm from bosses.</p>;
  return (
    <div className="space-y-3">
      <ol className="space-y-3">{plan.stops.map((s, i) => {
        const b = c.ix.boss.get(s.bossId)!;
        const afford = Math.min(...s.materials.map((m) => Math.floor((t.keys[m.materialId] ?? 0) / m.qty)));
        const mythic = s.itemIds.some((id) => c.ix.item.get(id)?.rarity === "mythic");
        return (
          <li key={s.bossId} className={`panel relative overflow-hidden p-4 ${i === 0 ? "!border-[#8b343d]" : ""}`}><Backdrop type="boss" id={s.bossId} variant="card" side className={i === 0 ? "bottom-auto h-44 opacity-55" : "bottom-auto h-28 opacity-30"} /><div className="relative">
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
              <span className="num font-display text-3xl leading-none text-ember" aria-label={`Stop ${i + 1}`}>{i + 1}</span>
              <div className="min-w-0 flex-1 basis-56"><Entity type="boss" id={s.bossId} name={b.name} icon size={56} className="font-display text-2xl leading-none" /><p className="mt-1.5 text-ash">{placeOf(b)}. {s.reason}</p></div>
              {onRun && <div className="flex items-center gap-1" role="group" aria-label={`Runs of ${b.name}`}><button className="btn !px-2" aria-label="One run fewer" disabled={!runs?.[s.bossId]} onClick={() => onRun(s.bossId, -1)}><Minus className="size-4" /></button><span className="num min-w-16 text-center">{runs?.[s.bossId] ?? 0} runs</span><button className="btn !px-2" aria-label="One run more" onClick={() => onRun(s.bossId, 1)}><Plus className="size-4" /></button></div>}
            </div>
            <ul className="mt-3 grid gap-x-4 sm:grid-cols-2">{s.itemIds.map((id) => <li key={id} className="flex min-w-0 items-center gap-1"><OwnedCheck id={id} name={c.ix.item.get(id)!.name} /><Entity type="item" id={id} icon size={32} className="font-medium" />{req.get(id) === "required" && <span className="tag ml-1">Required</span>}</li>)}</ul>
            {s.also.length > 0 && <p className="mt-1 text-sm text-dust">Also in this pool from your list: {joinList(s.also.map((x) => c.ix.item.get(x)!.name))}.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3 text-ash">
              {s.materials.map((m) => <label key={m.materialId} className="flex items-center gap-2"><span><span className="num text-bone">{m.qty}</span> {m.name} per run. I have</span><input type="number" inputMode="numeric" min={0} className="field num !w-20" value={t.keys[m.materialId] || ""} placeholder="0" aria-label={`${m.name} you have`} onChange={(e) => setKeys(m.materialId, Number(e.target.value))} /></label>)}
              <span className="num">{afford ? `Enough for ${afford} run${afford > 1 ? "s" : ""}.` : ""}</span>
              <span>Torment {mythic ? "VI or higher" : "I or higher, whichever you clear fastest"}</span>
            </div>
          </div></li>
        );
      })}</ol>
      {plan.anyLair.length > 0 && <div className="panel p-4"><h3 className="font-display text-xl">Any lair boss</h3><p className="text-ash">No boss targets these, so they can turn up along the route above.</p><NeedRows ids={plan.anyLair} c={c} /></div>}
      {plan.unfarmable.length > 0 && <div className="panel p-4"><h3 className="font-display text-xl">Not farmable from a boss</h3><ul className="mt-2 space-y-1">{plan.unfarmable.map((u) => <li key={u.itemId} className="flex flex-wrap items-center gap-x-2"><OwnedCheck id={u.itemId} name={c.ix.item.get(u.itemId)!.name} /><Entity type="item" id={u.itemId} icon size={32} className="font-medium" /><span className="text-sm text-ash">{u.note}</span></li>)}</ul></div>}
      <p className="text-sm text-dust">The order favours bosses that cover several missing items, then small pools and cheap keys. It is an estimate; Blizzard doesn&apos;t publish drop rates. {plan.stops[0] && tormentAdvice(c.ix.item.get(plan.stops[0].itemIds[0])!).why}</p>
    </div>
  );
}
function NeedRows({ ids, c }: { ids: string[]; c: CodexIndex }) {
  return <ul className="mt-2 grid gap-x-4 sm:grid-cols-2">{ids.map((id) => <li key={id} className="flex min-w-0 items-center gap-1"><OwnedCheck id={id} name={c.ix.item.get(id)!.name} /><Entity type="item" id={id} icon size={32} className="font-medium" /></li>)}</ul>;
}

const GROUP: Record<Need["group"], [string, string]> = {
  unique: ["Uniques and Mythics", ""],
  aspect: ["Legendary Aspects", "Extract them from Legendary items or unlock them in the Codex of Power."],
  rune: ["Runes", "Drop from Torment activities, or upgrade spare runes at the Jeweler."],
  gem: ["Gems", "Combine gem fragments at the Jeweler."],
  charm: ["Charms, Seals and sets", "Set Charms drop from Torment III and above."],
};
export function NeedList({ c, needs }: { c: CodexIndex; needs: Need[] }) {
  const t = useTracker();
  return (
    <div className="space-y-4">{(Object.keys(GROUP) as Need["group"][]).map((g) => {
      const list = needs.filter((n) => n.group === g);
      if (!list.length) return null;
      return <div key={g}><p className="flex justify-between gap-2 font-medium"><span>{GROUP[g][0]}</span><span className="num text-ash">{list.filter((n) => t.owned.includes(n.id)).length} of {list.length}</span></p>{GROUP[g][1] && <p className="text-sm text-dust">{GROUP[g][1]}</p>}<ul className="mt-1">{list.map((n) => <li key={n.id} className="flex min-w-0 items-center"><OwnedCheck id={n.id} name={c.ix.item.get(n.id)!.name} /><Entity type="item" id={n.id} icon size={28} className={t.owned.includes(n.id) ? "opacity-55" : ""} />{g === "unique" && n.requirement !== "recommended" && <span className="tag ml-auto">{n.requirement === "required" ? "Required" : "Optional"}</span>}</li>)}</ul></div>;
    })}</div>
  );
}
export function Progress({ needs }: { needs: Need[] }) {
  const t = useTracker();
  const have = needs.filter((n) => t.owned.includes(n.id)).length;
  const pct = needs.length ? Math.round((have / needs.length) * 100) : 0;
  return <div><div className="flex justify-between"><span className="text-ash">Build completion</span><span className="num font-medium">{pct}% ({have} of {needs.length})</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-[2px] bg-[#0c090c]" role="progressbar" aria-label="Build completion" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[#b5303c] transition-[width]" style={{ width: `${pct}%` }} /></div></div>;
}
export const markAll = (needs: Need[], owned: string[], on: boolean) => needs.filter((n) => owned.includes(n.id) !== on).forEach((n) => toggleOwned(n.id));

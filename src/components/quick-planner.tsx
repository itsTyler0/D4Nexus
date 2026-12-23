"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCodex } from "./codex";
import { Backdrop, ClassEmblem } from "./icons";
import { Entity } from "./tooltip";
import { buildPlan } from "@/lib/farming";
import { useTracker } from "@/lib/client/store";

/** The planner's first step, on the homepage: class, build, then the first boss to run. */
export function QuickPlanner({ classes, builds }: { classes: { id: string; name: string; color: string }[]; builds: { id: string; name: string; classId: string; tier: string | null }[] }) {
  const [cls, setCls] = useState(classes[0].id);
  const [pick, setPick] = useState("");
  const { codex: c } = useCodex();
  const { owned } = useTracker();
  const list = builds.filter((b) => b.classId === cls);
  const id = list.some((b) => b.id === pick) ? pick : (list[0]?.id ?? "");
  const v = c?.build.get(id)?.variants.find((x) => x.imported);
  const plan = c && v ? buildPlan(c.ix, v.needs.filter((n) => n.group === "unique").map((n) => ({ itemId: n.id, requirement: n.requirement })), new Set(owned), cls) : null;
  const first = plan?.stops[0];
  const missing = plan ? plan.stops.reduce((n, s) => n + s.itemIds.length, 0) + plan.anyLair.length + plan.unfarmable.length : 0;
  return (
    <div className="panel !bg-[#110e11f0] p-4">
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Class">{classes.map((x) => <button key={x.id} aria-pressed={cls === x.id} className="chip flex-col !gap-1 !px-1 py-2 text-sm" onClick={() => setCls(x.id)}><ClassEmblem id={x.id} name={x.name} size={30} /><span className="max-w-full truncate">{x.name}</span></button>)}</div>
      <label className="mt-3 block"><span className="text-sm text-ash">Build</span><select className="field mt-1" value={id} onChange={(e) => setPick(e.target.value)}>{list.map((b) => <option key={b.id} value={b.id}>{b.name}{b.tier ? ` (${b.tier} tier)` : ""}</option>)}</select></label>
      <div className="relative -mx-4 mt-4 min-h-[9.5rem] overflow-hidden border-y border-line px-4 py-3">{first && <Backdrop type="boss" id={first.bossId} variant="card" side className="opacity-60" />}<div className="relative">
        {!plan ? <div className="skeleton h-28" role="status" aria-label="Loading" /> : first ? <><p className="text-ash">Farm first</p><Entity type="boss" id={first.bossId} icon size={60} className="mt-1 font-display text-3xl" /><p className="mt-2 max-w-[21rem] text-[#cfc5bc]">Bring {first.materials.map((m) => `${m.qty} ${m.name}`).join(" + ")} per run. {first.itemIds.length > 1 ? `Can drop ${first.itemIds.length} of the ${missing} items you're missing:` : `You're missing ${missing} item${missing === 1 ? "" : "s"}. This one can drop here:`}</p><ul className="mt-2 flex flex-wrap gap-1.5">{first.itemIds.map((x) => <li key={x}><Entity type="item" id={x} iconOnly size={44} /></li>)}</ul></> : <p className="text-ash">{missing ? "Nothing on this list comes from a specific boss." : "You own every Unique this build needs."}</p>}
      </div></div>
      <Link href={`/planner?build=${id}`} className="btn btn-main mt-3 w-full">See the full route<ArrowRight className="size-4" /></Link>
    </div>
  );
}

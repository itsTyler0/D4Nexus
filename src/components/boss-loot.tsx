"use client";
import { useState } from "react";
import type { Item } from "@/lib/types";
import { OwnedCheck } from "./actions";
import { Pick } from "./loot-table";
import { Entity } from "./tooltip";

export function BossLoot({ rows, classes }: { rows: { id: string; name: string; rarity: Item["rarity"]; type: string; classes: string[]; reported: boolean; builds: number }[]; classes: { id: string; name: string }[] }) {
  const [cls, setCls] = useState("");
  const [only, setOnly] = useState(false);
  const shown = rows.filter((r) => !cls || (only ? r.classes.includes(cls) : !r.classes.length || r.classes.includes(cls)));
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-3"><div className="w-48"><Pick label="Class" v={cls} on={setCls} all="All classes" opts={classes.map((c) => [c.id, c.name])} /></div>{cls && <label className="flex items-center gap-2 text-ash"><input type="checkbox" className="size-4 accent-[#a32934]" checked={only} onChange={(e) => setOnly(e.target.checked)} />Class-specific only</label>}</div>
      <ul className="panel divide-y divide-line">{shown.map((r) => <li key={r.id} className="flex items-center gap-2 px-2 py-1.5 sm:px-3"><OwnedCheck id={r.id} name={r.name} /><div className="min-w-0 flex-1"><Entity type="item" id={r.id} name={r.name} rarity={r.rarity} icon size={32} className="font-medium" />{r.reported && <span className="ml-2 text-sm text-[#e5cfa3]">Reported</span>}</div><div className="shrink-0 text-right text-sm text-ash">{r.type}<br /><span className="text-dust">{r.classes.length ? r.classes.map((c) => classes.find((x) => x.id === c)?.name).join(", ") : "All classes"}{r.builds > 0 && `, ${r.builds} build${r.builds > 1 ? "s" : ""}`}</span></div></li>)}{!shown.length && <li className="p-4 text-ash">Nothing here for that class.</li>}</ul>
    </div>
  );
}

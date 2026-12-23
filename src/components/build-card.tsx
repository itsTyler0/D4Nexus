"use client";
import Link from "next/link";
import type { BuildCard as Card } from "@/lib/codex";
import { FavoriteButton } from "./actions";
import { Backdrop, ClassEmblem } from "./icons";
import { Entity } from "./tooltip";
import { fmtDate, Tier } from "./ui";

export const ACTIVITY: Record<string, string> = { speed: "Speed farming", boss: "Boss killing", push: "Pushing", leveling: "Leveling", general: "All-round" };
export const SOURCE: Record<string, string> = { "icy-veins": "Icy Veins", d4builds: "D4Builds" };

export function BuildRow({ b, cls }: { b: Card; cls?: { name: string; color: string } }) {
  return (
    <li className="panel relative isolate grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 p-3 transition-colors hover:border-steel lg:grid-cols-[auto_minmax(13rem,1.2fr)_minmax(13rem,auto)_minmax(10rem,1fr)_auto]">
      <span aria-hidden className="absolute inset-y-0 left-0 -z-10 w-44 overflow-hidden opacity-55 [mask-image:linear-gradient(90deg,#000,#0000)] sm:w-60"><Backdrop type="class" id={b.classId} variant="card" /></span>
      <div className="flex items-center gap-2"><Tier tier={b.tier} /><ClassEmblem id={b.classId} name={cls?.name} size={40} /></div>
      <div className="min-w-0">
        <h3 className="font-sans text-base font-semibold"><Link href={`/builds/${b.id}`} prefetch={false} className="after:absolute after:inset-0 hover:underline">{b.name}</Link></h3>
        <p className="text-sm text-ash">{cls?.name}. {b.activities.map((a) => ACTIVITY[a]).join(", ")}</p>
        <p className="text-sm text-dust">{b.creator}, {SOURCE[b.sourceId] ?? b.sourceId}. {b.updatedAt ? `Updated ${fmtDate(b.updatedAt)}` : "Update date not given"}</p>
      </div>
      <div className="relative z-10 row-span-1 lg:order-last"><FavoriteButton kind="builds" id={b.id} name={b.name} compact /></div>
      <div className="relative z-10 col-span-3 flex w-fit gap-1.5 lg:col-span-1">{b.skills.length ? b.skills.map((s) => <Entity key={s} type="skill" id={s} iconOnly size={38} />) : <span className="text-sm text-dust">Skill bar not imported</span>}</div>
      <div className="col-span-3 flex flex-wrap items-center gap-1.5 text-sm lg:col-span-1">
        {b.uniques.length > 0 && <span className="relative z-10 flex flex-wrap gap-1.5">{b.uniques.slice(0, 6).map((u) => <Entity key={u.id} type="item" id={u.id} iconOnly size={36} rarity="unique" />)}</span>}
        {b.uniques.length > 6 && <span className="num text-dust">+{b.uniques.length - 6}</span>}
        {b.beginner?.value && <span className="tag" title="Our own rule: low gear needs, or a leveling build rated S or A. The guide's author didn't rate it.">Beginner friendly{b.beginner.derived ? "*" : ""}</span>}
        {b.detail === "metadata" && <span className="tag">Listing only</span>}
        {b.review && <span className="tag border-[#5a4524] text-[#e5cfa3]" title="A recent patch changed a skill or item this build uses">Patch review</span>}
      </div>
    </li>
  );
}

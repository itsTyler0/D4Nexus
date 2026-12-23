"use client";
import { ChevronDown, MapPinned } from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { useQuery } from "@/lib/client/query";
import { toggleAffix, useTracker } from "@/lib/client/store";
import type { Need } from "@/lib/codex";
import type { BalanceChange, Build, ClassDef, GearAffix, GearSlot, Item, Mercenary, Variant, WarPlan } from "@/lib/types";
import { FavoriteButton, OwnedCheck, ShareButton } from "./actions";
import { ACTIVITY } from "./build-card";
import { CodexGate } from "./codex";
import { FarmRoute, NeedList, Progress } from "./farm-route";
import { ClassCrest, ItemGlyph, Sigil } from "./icons";
import { GameText } from "./text";
import { Entity, useTip } from "./tooltip";
import { Paragon, SkillTree, WarPlans } from "./trees";
import { ChangeBadge, Empty, fmtDate, Notice, Out, Tier } from "./ui";

export type Lite = Pick<Item, "id" | "name" | "rarity" | "kind" | "slot" | "type">;
export interface BuildViewProps {
  build: Build; cls: ClassDef; items: Record<string, Lite>; acq: Record<string, string>; skills: Record<string, string>; sourceName: string; needs: Record<string, Need[]>;
  mercs: Mercenary[]; warPlans: WarPlan[]; changes: (BalanceChange & { name: string })[]; season: string; beginner: boolean;
}
const TABS = [["gear", "Gear & Skills"], ["tree", "Skill Tree"], ["paragon", "Paragon"], ["mercs", "Mercenaries"], ["warplans", "War Plans"], ["notes", "Notes"]] as const;
const ARMOR: [string, string, string][] = [["helm", "Helm", "Helm"], ["chest", "Chest armor", "Chest"], ["gloves", "Gloves", "Gloves"], ["pants", "Pants", "Pants"], ["boots", "Boots", "Boots"], ["amulet", "Amulet", "Amulet"], ["ring1", "Ring 1", "Ring"], ["ring2", "Ring 2", "Ring"]];
const glyphFor = (id: string) => (id === "offhand" ? "Off-hand" : id === "ranged" ? "Ranged" : "Weapon");

export function BuildView(p: BuildViewProps) {
  const { build, cls, sourceName } = p;
  const [q, set] = useQuery();
  const variant = build.variants.find((v) => v.id === q.get("variant")) ?? build.variants.find((v) => v.imported) ?? build.variants[0];
  const tab = TABS.find(([k]) => k === q.get("tab"))?.[0] ?? "gear";
  const needs = p.needs[variant.id];
  const pick = (k: string) => set({ tab: k === "gear" ? null : k });
  return (
    <div className="space-y-5">
      <header className="panel relative overflow-hidden p-4 sm:p-5">
        <div aria-hidden className="pointer-events-none absolute -top-8 -right-6 opacity-[0.13] max-sm:hidden"><ClassCrest id={cls.id} color={cls.color} size={250} /></div>
        <div className="relative flex flex-wrap items-start gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-[3px] border border-steel bg-[#0d0b0d]"><ClassCrest id={cls.id} color={cls.color} size={44} /></span>
          <div className="min-w-0 flex-1 basis-60">
            <div className="flex items-center gap-3"><h1 className="text-3xl sm:text-4xl">{build.name}</h1><Tier tier={build.tier} /></div>
            <p className="mt-1 text-ash"><Link className="link" href={`/classes/${cls.id}`}>{cls.name}</Link>, {build.phase === "leveling" ? "leveling build" : "endgame build"}. {p.season}. By {build.creator}, <Out href={build.sourceUrl}>{sourceName}</Out></p>
            <p className="text-sm text-dust">{build.updatedAt ? `Guide updated ${fmtDate(build.updatedAt)}` : "The source gives no update date"}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{build.activities.map((a) => <span key={a} className="tag">{ACTIVITY[a]}</span>)}{build.gearNeed && <span className="tag">{build.gearNeed[0].toUpperCase() + build.gearNeed.slice(1)} gear needs</span>}{p.beginner && <span className="tag" title="Our own rule, not the author's">Beginner friendly*</span>}{variant.specialization && <span className="tag">{variant.specialization}</span>}</div>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 basis-60 sm:max-w-sm"><span className="text-sm text-ash">Build variant</span><select className="field mt-1" value={variant.id} onChange={(e) => set({ variant: e.target.value })}>{build.variants.map((v) => <option key={v.id} value={v.id}>{v.name}{v.imported ? "" : " (not imported)"}</option>)}</select></label>
          <FavoriteButton kind="builds" id={build.id} name={build.name} /><ShareButton title={build.name} /><Link className="btn btn-main" href={`/planner?build=${build.id}&variant=${variant.id}`}><MapPinned className="size-4" />Plan my farming</Link>
        </div>
      </header>
      {p.changes.length > 0 && <Notice><p>A recent patch changed something this build uses. The guide may need a refresh.</p><ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">{p.changes.map((c, i) => <li key={i} className="flex items-center gap-2"><Entity type={c.entity as "item" | "skill"} id={c.entityId} name={c.name} rarity="unique" /><ChangeBadge {...c} /></li>)}</ul></Notice>}
      {!variant.imported && <Empty title={`“${variant.name}” isn't imported yet`}><p>{sourceName} has no import permission or public API, so we only show what an editor has entered. See this variant on <Out href={build.sourceUrl}>{sourceName}</Out>, or pick another above.</p></Empty>}

      {needs.length > 0 && <details className="panel group"><summary className="flex list-none flex-wrap items-center gap-x-6 gap-y-2 p-4 [&::-webkit-details-marker]:hidden"><ChevronDown className="size-5 shrink-0 text-ash transition-transform group-open:rotate-180" aria-hidden /><h2 className="text-xl">Farming checklist</h2><div className="min-w-48 flex-1"><Progress needs={needs} /></div></summary><div className="grid gap-6 border-t border-line p-4 lg:grid-cols-[19rem_minmax(0,1fr)]"><CodexGate>{(c) => <><NeedList c={c} needs={needs} /><div className="min-w-0"><FarmRoute c={c} needs={needs} classId={cls.id} /><Link className="btn btn-main mt-3" href={`/planner?build=${build.id}&variant=${variant.id}`}>Send to the Farming Planner</Link></div></>}</CodexGate></div></details>}

      <div role="tablist" aria-label="Build sections" className="sticky top-[3.4rem] z-30 -mx-3 flex gap-1.5 overflow-x-auto border-b border-line bg-ink px-3 py-2 sm:-mx-5 sm:px-5 xl:top-[6rem]" onKeyDown={(e) => { const i = TABS.findIndex(([k]) => k === tab); const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1; if (TABS[n]) { pick(TABS[n][0]); document.getElementById(`tab-${TABS[n][0]}`)?.focus(); } }}>
        {TABS.map(([k, n]) => <button key={k} id={`tab-${k}`} role="tab" aria-selected={tab === k} aria-controls="build-panel" tabIndex={tab === k ? 0 : -1} className="chip shrink-0" onClick={() => pick(k)}>{n}</button>)}
      </div>
      <div id="build-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1}>
        {tab === "gear" ? <Gear {...p} variant={variant} /> : tab === "tree" ? <SkillTree classId={cls.id} variant={variant} sourceName={sourceName} /> : tab === "paragon" ? <Paragon classId={cls.id} variant={variant} sourceName={sourceName} /> : tab === "mercs" ? <Mercs {...p} variant={variant} /> : tab === "warplans" ? <WarPlans plans={p.warPlans} variant={variant} sourceName={sourceName} /> : <Notes {...p} variant={variant} />}
      </div>
    </div>
  );
}

function Gear({ build, cls, items, acq, skills, sourceName, variant }: BuildViewProps & { variant: Variant }) {
  const slots: [string, string, string][] = [...ARMOR, ...cls.weaponSlots.map((w): [string, string, string] => [w.id, w.label, glyphFor(w.id)])];
  const known = new Set(slots.map((s) => s[0]));
  const extra = variant.gear.filter((g) => !known.has(g.slot));
  const at = (id: string) => variant.gear.find((g) => g.slot === id);
  const bar = [...variant.skills, ...Array<string>(6).fill("")].slice(0, 6);
  const hasGear = variant.gear.length > 0;
  const half = Math.ceil(slots.length / 2);
  return (
    <div className="space-y-7">
      <section aria-label="Skill bar" className="panel flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
        <h2 className="text-xl">Skill bar</h2>
        {variant.skills.length ? <ul className="flex flex-wrap gap-2.5">{bar.map((s, i) => <li key={i} className="w-[4.6rem] text-center">{s ? <><Entity type="skill" id={s} name={skills[s]} iconOnly size={52} /><span className="mt-1 block text-xs leading-tight text-ash">{skills[s]}</span></> : <span className="mx-auto block size-[52px] rounded-[3px] border border-dashed border-line" title="Empty in the source" />}</li>)}</ul> : <p className="text-ash">Skill bar not imported. <Out href={build.sourceUrl}>See it on {sourceName}</Out></p>}
      </section>
      {!hasGear ? (variant.imported && <Empty title="Gear isn't imported for this build">{sourceName} doesn&apos;t allow automated imports, and no editor has entered it yet. <Out href={build.sourceUrl}>Open the original guide</Out></Empty>) : (
        <>
          <section><h2 className="mb-3 text-2xl">Equipment</h2>
            <div className="grid gap-x-6 gap-y-2 lg:grid-cols-[1fr_10rem_1fr]">
              <div className="space-y-2">{slots.slice(0, half).map((s) => <Tile key={s[0]} s={s} g={at(s[0])} items={items} />)}</div>
              <div aria-hidden className="grid place-items-center border-x border-line max-lg:hidden"><ClassCrest id={cls.id} color={cls.color} size={130} /></div>
              <div className="space-y-2">{slots.slice(half).map((s) => <Tile key={s[0]} s={s} g={at(s[0])} items={items} />)}</div>
            </div>
            <div className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
              {variant.runes.length > 0 && <Extra title="Runewords">{variant.runes.map((r, i) => <li key={i} className="flex flex-wrap gap-x-4 gap-y-1">{r.map((id) => <Entity key={id} type="item" id={id} name={items[id]?.name} rarity={items[id]?.rarity} slot="Rune" icon />)}</li>)}</Extra>}
              {extra.length > 0 && <Extra title="Seal and charms">{extra.map((g, i) => <li key={i}>{g.itemId ? <Entity type="item" id={g.itemId} name={items[g.itemId]?.name} rarity={items[g.itemId]?.rarity} slot={items[g.itemId]?.slot} icon /> : <span className="text-ash">{g.label ?? g.baseType}</span>}</li>)}</Extra>}
              {variant.sets.length > 0 && <Extra title="Talisman sets">{variant.sets.map((s) => <li key={s.id}><Entity type="item" id={s.id} name={items[s.id]?.name} rarity="set" slot="Talisman" icon /> <span className="num text-ash">{s.pieces} pieces</span></li>)}</Extra>}
              <Extra title={cls.mechanic}><li className="text-ash">{variant.specialization ?? "This guide doesn't name a choice."}</li></Extra>
            </div>
          </section>
          <section><h2 className="mb-1 text-2xl">Detailed stats</h2>
            <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ash">{(["mandatory", "high", "optional"] as const).map((x) => <span key={x} className="flex items-center gap-1.5"><Mark p={x} />{{ mandatory: "Must have", high: "High priority", optional: "Optional" }[x]}</span>)}<span><span className="text-r-unique">GA</span> Greater Affix recommended</span></p>
            <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">{[...slots.map(([id, label]) => [at(id), label] as const), ...extra.map((g) => [g, g.slot === "seal" ? "Horadric Seal" : "Charm"] as const)].map(([g, label], i) => g && <GearCard key={i} g={g} label={label} base={`${build.id}/${variant.id}/${g.slot}${i}`} items={items} acq={acq} />)}</div>
            <p className="mt-3 text-sm text-dust">Masterworking order is left out because {sourceName}&apos;s guide doesn&apos;t give one we can import.</p>
          </section>
        </>
      )}
    </div>
  );
}
const Extra = ({ title, children }: { title: string; children: ReactNode }) => <div className="border-t border-line pt-2"><h3 className="font-sans font-medium">{title}</h3><ul className="mt-1.5 space-y-1.5">{children}</ul></div>;
const Mark = ({ p }: { p?: GearAffix["priority"] }) => <span title={p === "mandatory" ? "Must have" : p === "high" ? "High priority" : "Optional"} className={`inline-block size-2.5 shrink-0 rotate-45 border ${p === "mandatory" ? "border-[#e0555c] bg-[#e0555c]" : p === "high" ? "border-[#e0555c]" : "border-steel"}`} />;

function Tile({ s: [, label, glyph], g, items }: { s: [string, string, string]; g?: GearSlot; items: Record<string, Lite> }) {
  const id = g?.itemId ?? g?.aspectId;
  const it = id ? items[id] : undefined;
  return (
    <div className="panel flex min-h-[4.2rem] items-center gap-3 px-3 py-2">
      <ItemGlyph slot={glyph} rarity={it?.rarity ?? "normal"} size={46} />
      <div className="min-w-0 flex-1"><p className="text-sm text-dust">{label}{g?.baseType ? `, ${g.baseType}` : ""}</p>{it ? <Entity type="item" id={it.id} name={it.name} rarity={it.rarity} className="font-medium" /> : <p className="text-ash">{g?.label ?? "Not listed by this guide"}</p>}</div>
      <div className="flex shrink-0 items-center gap-1">{g?.affixes.some((a) => a.greater) && <span className="num text-sm text-r-unique" title="Recommended Greater Affixes">{g.affixes.filter((a) => a.greater).length} GA</span>}{g?.sockets.map((x, i) => <Entity key={i} type="item" id={x} name={items[x]?.name} rarity={items[x]?.rarity} slot="Socket" iconOnly size={24} />)}</div>
    </div>
  );
}
const GROUPS: [NonNullable<GearAffix["source"]>, string][] = [["affix", "Affixes"], ["temper", "Tempering"], ["horadric", "Horadric affix"], ["transfigure", "Transfiguration"]];
function GearCard({ g, label, base, items, acq }: { g: GearSlot; label: string; base: string; items: Record<string, Lite>; acq: Record<string, string> }) {
  const t = useTracker();
  const id = g.itemId ?? g.aspectId;
  const it = id ? items[id] : undefined;
  const boss = it && ["unique", "mythic", "charm", "seal"].includes(it.kind);
  return (
    <article className="panel p-3.5">
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="text-sm text-dust">{label}{g.baseType ? `, ${g.baseType}` : ""}</p><h3 className="font-sans text-base font-semibold">{it ? <Entity type="item" id={it.id} name={it.name} rarity={it.rarity} /> : (g.label ?? "Any Legendary")}</h3>{id && <p className="text-sm text-ash">{g.requirement === "required" ? "Required. " : g.requirement === "optional" ? "Optional. " : ""}{acq[id]}</p>}</div>{it && <OwnedCheck id={it.id} name={it.name} />}</div>
      {GROUPS.map(([k, title]) => { const list = g.affixes.map((a, i) => [a, i] as const).filter(([a]) => (a.source ?? "affix") === k); return list.length > 0 && <div key={k} className="mt-2.5 border-t border-line pt-2"><p className="text-sm text-dust">{title}</p><ul>{list.map(([a, i]) => { const key = `${base}/${i}`; const on = t.affixes.includes(key); return <li key={i}><label className="flex cursor-pointer items-center gap-2 py-0.5"><input type="checkbox" className="size-4 shrink-0 accent-[#7da173]" checked={on} onChange={() => toggleAffix(key)} /><Mark p={a.priority} /><span className={on ? "text-dust line-through" : ""}>{a.text}</span>{a.greater && <span className="ml-auto text-sm text-r-unique" title="Greater Affix recommended">GA</span>}</label></li>; })}</ul></div>; })}
      {g.sockets.length > 0 && <div className="mt-2.5 border-t border-line pt-2"><p className="text-sm text-dust">Sockets</p><ul className="space-y-1">{g.sockets.map((x, i) => <li key={i}><Entity type="item" id={x} name={items[x]?.name} rarity={items[x]?.rarity} slot="Socket" icon size={22} /></li>)}</ul></div>}
      {g.alternatives.length > 0 && <div className="mt-2.5 border-t border-line pt-2"><p className="text-sm text-dust">Alternatives</p><ul>{g.alternatives.map((x) => <li key={x}><Entity type="item" id={x} name={items[x]?.name} rarity={items[x]?.rarity} /></li>)}</ul></div>}
      {g.note && <p className="mt-2 text-sm text-ash">{g.note}</p>}
      {it && <Link className="btn mt-3 w-full" href={`/items/${it.id}`}>{boss ? "Find where to farm it" : "How to get it"}</Link>}
    </article>
  );
}

function Mercs({ mercs, variant, sourceName }: BuildViewProps & { variant: Variant }) {
  const m = variant.mercenaries;
  const chosen = [m?.primary?.id, m?.reinforcement?.id];
  const rest = mercs.filter((x) => !chosen.includes(x.id));
  const primary = mercs.find((x) => x.id === m?.primary?.id), rein = mercs.find((x) => x.id === m?.reinforcement?.id);
  return (
    <div className="space-y-4">
      {!m && <Notice>This guide has no mercenary setup we can import from {sourceName}. Here is every mercenary and what they can do.</Notice>}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {primary && <MercCard m={primary} role="Primary mercenary" picks={m!.primary!.skills} note={m!.primary!.why ?? "The guide doesn't say why it picks this mercenary."} />}
        {rein && <MercCard m={rein} role="Reinforcement" picks={m!.reinforcement!.skill ? [m!.reinforcement!.skill] : []} note={m!.reinforcement!.trigger ? `Trigger: ${m!.reinforcement!.trigger}` : "The guide doesn't give a trigger condition."} />}
      </div>
      {m && m.alternatives.length > 0 && <p className="text-ash">Alternatives: {m.alternatives.map((a) => mercs.find((x) => x.id === a)?.name).join(", ")}.</p>}
      {rest.length > 0 && <><h2 className="pt-2 text-2xl">{m ? "Other mercenaries" : "Mercenaries"}</h2><div className="grid items-start gap-3 lg:grid-cols-2">{rest.map((x) => <MercCard key={x.id} m={x} picks={[]} />)}</div></>}
    </div>
  );
}
function MercCard({ m, role, picks, note }: { m: Mercenary; role?: string; picks: string[]; note?: string }) {
  const has = (s: Mercenary["skills"][number]) => picks.includes(s.id);
  return <article className="panel p-4"><div className="flex items-center gap-3"><Sigil seed={m.name} color="#b98d5c" size={60} round /><div>{role && <p className="text-sm text-r-unique">{role}</p>}<h3 className="text-2xl">{m.name}</h3><p className="text-ash">{m.title}</p></div></div>{note && <p className="mt-2 text-ash">{note}</p>}<ul className="mt-3 flex flex-wrap gap-1.5">{m.skills.map((s) => <MercSkill key={s.id} s={s} on={has(s)} />)}</ul></article>;
}
function MercSkill({ s, on }: { s: Mercenary["skills"][number]; on: boolean }) {
  const tip = useTip(() => <div className="text-sm leading-snug"><p className="font-display text-xl">{s.name}</p><p className="text-dust">{s.passive ? "Passive" : "Active"}{on ? ", picked by this build" : ""}</p><p className="mt-2 text-ash"><GameText text={s.description} /></p></div>);
  return <li><button type="button" {...tip} className={`chip ${on ? "!border-[#a87332] !bg-[#35230f] !text-[#f3cd95]" : ""}`}>{s.name}{on && <span className="sr-only"> (selected)</span>}</button></li>;
}

/** `[[skill:id|Name]]` and `[[item:id|Name]]` become the same linked tooltips used everywhere. */
function Rich({ body, items }: { body: string; items: Record<string, Lite> }) {
  return <>{body.split(/(\[\[(?:item|skill):[^\]]+\]\])/).map((x, i) => { const m = /^\[\[(item|skill):([^|]+)\|([^\]]+)\]\]$/.exec(x); return m ? <Entity key={i} type={m[1] as "item" | "skill"} id={m[2]} name={m[3]} rarity={items[m[2]]?.rarity ?? "unique"} className="font-medium" /> : <span key={i}>{x}</span>; })}</>;
}
function Notes({ build, items, variant, sourceName }: BuildViewProps & { variant: Variant }) {
  const required = useMemo(() => [...new Set(variant.gear.filter((g) => g.requirement === "required" && g.itemId).map((g) => g.itemId!))], [variant]);
  const own = variant.notes.filter((n) => n.scope === "variant"), shared = variant.notes.filter((n) => n.scope !== "variant");
  const box = (title: string, tag: string, children: ReactNode, k: string) => <details key={k} open className="panel group"><summary className="flex list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden"><ChevronDown className="size-4 text-ash transition-transform group-open:rotate-180" aria-hidden /><h2 className="flex-1 text-xl">{title}</h2><span className="tag">{tag}</span></summary><div className="max-w-3xl px-4 pb-4 text-ash">{children}</div></details>;
  return (
    <div className="space-y-3">
      <p className="text-ash">Short summaries in our own words. For the full guide, read <Out href={build.sourceUrl}>{build.creator}&apos;s original on {sourceName}</Out>.</p>
      {own.map((n, i) => box(n.section, `Only ${variant.name}`, <Rich body={n.body} items={items} />, `o${i}`))}
      {shared.map((n, i) => box(n.section, "All variants", <Rich body={n.body} items={items} />, `s${i}`))}
      {(build.pros.length > 0 || build.cons.length > 0) && box("Strengths and weaknesses", "All variants", <div className="grid gap-4 sm:grid-cols-2"><div><p className="text-ok">Strengths</p><ul className="list-disc pl-5">{build.pros.map((x) => <li key={x}>{x}</li>)}</ul></div><div><p className="text-ember">Weaknesses</p><ul className="list-disc pl-5">{build.cons.map((x) => <li key={x}>{x}</li>)}</ul></div></div>, "pc")}
      {required.length > 0 && box("Required equipment", variant.name, <ul className="space-y-1.5">{required.map((id) => <li key={id}><Entity type="item" id={id} name={items[id]?.name} rarity={items[id]?.rarity} slot={items[id]?.slot} icon /></li>)}</ul>, "req")}
      {!variant.notes.length && !build.pros.length && <Empty title="No notes entered for this build">The original guide has the rotation, stat priorities and videos.</Empty>}
    </div>
  );
}

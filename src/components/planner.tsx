"use client";
import { Save, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@/lib/client/query";
import { addRun, savePlan, toggleWish, useTracker } from "@/lib/client/store";
import type { Need } from "@/lib/codex";
import { CodexGate, type CodexIndex } from "./codex";
import { FarmRoute, NeedList, Progress } from "./farm-route";
import { ClassCrest } from "./icons";
import { Entity } from "./tooltip";
import { Empty, Notice, Out } from "./ui";
import { SOURCE } from "./build-card";

export const Planner = () => <CodexGate rows={6}>{(c) => <Inner c={c} />}</CodexGate>;

function Inner({ c }: { c: CodexIndex }) {
  const [q, set] = useQuery();
  const t = useTracker();
  const build = c.build.get(q.get("build") ?? "");
  const cls = build?.classId ?? q.get("class") ?? "";
  const variant = build && (build.variants.find((v) => v.id === q.get("variant")) ?? build.variants.find((v) => v.imported) ?? build.variants[0]);
  const useWish = q.get("wishlist") !== "0";
  const [saved, setSaved] = useState(false);
  const wish = useMemo<Need[]>(() => t.wishlist.filter((id) => c.ix.item.has(id)).map((id) => ({ id, group: "unique", requirement: "recommended", slot: "" })), [t.wishlist, c]);
  const needs = useMemo(() => {
    const base = variant?.needs ?? [];
    const have = new Set(base.map((n) => n.id));
    return [...base, ...(useWish ? wish.filter((w) => !have.has(w.id)) : [])];
  }, [variant, wish, useWish]);
  const planId = build && variant ? `${build.id}/${variant.id}` : "wishlist";
  const plan = t.plans.find((p) => p.id === planId);
  const save = () => { savePlan({ id: planId, name: build ? `${build.name}: ${variant!.name}` : "My wishlist", buildId: build?.id ?? "", variantId: variant?.id ?? "", runs: plan?.runs ?? {}, createdAt: plan?.createdAt || new Date().toISOString() }); setSaved(true); setTimeout(() => setSaved(false), 2000); };
  const run = (boss: string, by: number) => { if (!plan) save(); addRun(planId, boss, by); };
  const list = c.raw.builds.filter((b) => b.classId === cls);
  const ready = list.filter((b) => b.detail === "guide"), links = list.filter((b) => b.detail !== "guide");
  return (
    <div className="space-y-6">
      <section className="panel p-4" aria-label="Choose a build">
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" role="group" aria-label="Class">{c.raw.classes.map((x) => <button key={x.id} aria-pressed={cls === x.id} className="chip flex-col !gap-1 !px-1 py-2 text-sm" onClick={() => set({ class: x.id, build: null, variant: null })}><ClassCrest id={x.id} color={x.color} size={30} /><span className="max-w-full truncate">{x.name}</span></button>)}</div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label><span className="text-sm text-ash">Build</span><select className="field mt-1" disabled={!cls} value={build?.id ?? ""} onChange={(e) => set({ build: e.target.value, variant: null, class: cls })}><option value="">{cls ? "Choose a build" : "Pick a class first"}</option>
            {ready.length > 0 && <optgroup label="Gear imported">{ready.map((b) => <option key={b.id} value={b.id}>{b.name}{b.tier ? ` (${b.tier} tier)` : ""}</option>)}</optgroup>}
            {links.length > 0 && <optgroup label="Listing only, gear not imported">{links.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</optgroup>}</select></label>
          <label><span className="text-sm text-ash">Variant</span><select className="field mt-1" disabled={!build} value={variant?.id ?? ""} onChange={(e) => set({ variant: e.target.value })}>{build ? build.variants.map((v) => <option key={v.id} value={v.id}>{v.name}{v.imported ? "" : " (not imported)"}</option>) : <option value="">Choose a build first</option>}</select></label>
        </div>
        <AddItem c={c} />
        {wish.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-1.5"><label className="mr-2 flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#a32934]" checked={useWish} onChange={(e) => set({ wishlist: e.target.checked ? null : "0" })} />Include my wishlist</label>{wish.map((w) => <span key={w.id} className="tag flex items-center gap-1 !py-0.5"><Entity type="item" id={w.id} /><button aria-label={`Remove ${c.ix.item.get(w.id)!.name} from wishlist`} className="grid size-6 place-items-center" onClick={() => toggleWish(w.id)}><X className="size-3.5" /></button></span>)}</div>}
      </section>
      {build && variant && !variant.needs.length && <Notice>We can&apos;t import this {build.detail === "guide" ? "variant" : "guide"}&apos;s gear, so there is no list to plan from. Open <Out href={build.sourceUrl}>the original on {SOURCE[build.sourceId] ?? build.sourceId}</Out> and add its Uniques above.</Notice>}
      {needs.length > 0 ? (
        <div className="grid gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="min-w-0"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl">Your farming route</h2><div className="flex gap-2">{build && <Link className="btn" href={`/builds/${build.id}?variant=${variant!.id}`}>Open build</Link>}<button className="btn btn-main" onClick={save}><Save className="size-4" /><span aria-live="polite">{saved ? "Saved" : plan ? "Update saved plan" : "Save plan"}</span></button></div></div><FarmRoute c={c} needs={needs} classId={cls || undefined} runs={plan?.runs ?? {}} onRun={run} /></section>
          <aside className="panel self-start p-4"><h2 className="mb-3 text-2xl">What you need</h2><Progress needs={needs} /><p className="my-3 text-sm text-dust">Tick what you own and the route updates. It is saved on this device.</p><NeedList c={c} needs={needs} /></aside>
        </div>
      ) : !build && <Empty title="Pick a build to see what to farm">Or add single items to your wishlist and plan around those.</Empty>}
    </div>
  );
}
function AddItem({ c }: { c: CodexIndex }) {
  const [q, setQ] = useState("");
  const t = useTracker();
  const s = q.trim().toLowerCase();
  const hits = s.length < 2 ? [] : c.raw.items.filter((i) => ["unique", "mythic", "charm", "seal"].includes(i.kind) && i.name.toLowerCase().includes(s) && !t.wishlist.includes(i.id)).slice(0, 6);
  return (
    <div className="mt-3"><label><span className="text-sm text-ash">Add a Unique or Mythic yourself</span><input className="field mt-1" type="search" value={q} placeholder="Type an item name" onChange={(e) => setQ(e.target.value)} /></label>
      {s.length >= 2 && <ul className="mt-1.5 flex flex-wrap gap-1.5">{hits.map((i) => <li key={i.id}><button className="chip" onClick={() => { toggleWish(i.id); setQ(""); }}>Add {i.name}</button></li>)}{!hits.length && <li className="text-ash">No Unique matches that.</li>}</ul>}</div>
  );
}

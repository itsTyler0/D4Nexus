"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { EMPTY, removePlan, sanitize, toggleWish, update, useHydrated, useTracker } from "@/lib/client/store";
import { FavoriteButton, OwnedCheck } from "./actions";
import { BuildRow } from "./build-card";
import { CodexGate } from "./codex";
import { Entity } from "./tooltip";
import { Empty, Section } from "./ui";

export function Favorites() {
  const t = useTracker();
  const ready = useHydrated();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [wipe, setWipe] = useState(false);
  const f = t.favorites;
  const none = !f.builds.length && !f.items.length && !f.bosses.length && !t.wishlist.length && !t.owned.length && !t.plans.length;
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 1)], { type: "application/json" })); a.download = "diablo-companion-progress.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return (
    <CodexGate>{(c) => !ready ? null : (
      <div className="space-y-8">
        {none && <Empty title="Nothing saved yet"><p>Favorite a build, item or boss and it shows up here.</p><Link className="btn btn-main mt-3" href="/builds">Browse builds</Link></Empty>}
        {t.plans.length > 0 && <Section title="Farming plans"><ul className="grid gap-2 md:grid-cols-2">{t.plans.map((p) => { const needs = c.build.get(p.buildId)?.variants.find((v) => v.id === p.variantId)?.needs ?? []; const runs = Object.values(p.runs).reduce((a, b) => a + b, 0); return <li key={p.id} className="panel flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1 basis-52"><p className="font-medium">{p.name}</p><p className="num text-sm text-ash">{needs.length > 0 && `${needs.filter((n) => t.owned.includes(n.id)).length} of ${needs.length} collected, `}{runs} runs logged</p></div><Link className="btn btn-main" href={p.buildId ? `/planner?build=${p.buildId}&variant=${p.variantId}` : "/planner"}>Continue</Link><button className="btn" aria-label={`Delete plan ${p.name}`} onClick={() => removePlan(p.id)}>Delete</button></li>; })}</ul></Section>}
        {f.builds.length > 0 && <Section title="Builds"><ul className="space-y-2">{f.builds.flatMap((id) => { const b = c.build.get(id); return b ? [<BuildRow key={id} b={b} cls={c.cls.get(b.classId)} />] : []; })}</ul></Section>}
        {t.wishlist.length > 0 && <Section title="Wishlist" aside={<Link className="link" href="/planner">Plan these</Link>}><ul className="panel divide-y divide-line">{t.wishlist.filter((id) => c.ix.item.has(id)).map((id) => <li key={id} className="flex items-center gap-2 px-3 py-1.5"><OwnedCheck id={id} name={c.ix.item.get(id)!.name} /><Entity type="item" id={id} icon size={32} className="flex-1" /><button className="btn" onClick={() => toggleWish(id)}>Remove</button></li>)}</ul></Section>}
        <div className="grid gap-8 md:grid-cols-2">
          {f.items.length > 0 && <Section title="Items"><ul className="panel divide-y divide-line">{f.items.filter((id) => c.ix.item.has(id)).map((id) => <li key={id} className="flex items-center justify-between gap-2 px-3 py-1.5"><Entity type="item" id={id} icon size={32} /><FavoriteButton kind="items" id={id} name={c.ix.item.get(id)!.name} compact /></li>)}</ul></Section>}
          {f.bosses.length > 0 && <Section title="Bosses"><ul className="panel divide-y divide-line">{f.bosses.filter((id) => c.ix.boss.has(id)).map((id) => <li key={id} className="flex items-center justify-between gap-2 px-3 py-1.5"><Entity type="boss" id={id} icon size={32} /><FavoriteButton kind="bosses" id={id} name={c.ix.boss.get(id)!.name} compact /></li>)}</ul></Section>}
        </div>
        {t.owned.length > 0 && <Section title="Equipment you own" aside={<span className="num text-ash">{t.owned.length}</span>}><ul className="panel grid gap-x-4 p-3 sm:grid-cols-2 lg:grid-cols-3">{t.owned.filter((id) => c.ix.item.has(id)).map((id) => <li key={id} className="flex min-w-0 items-center"><OwnedCheck id={id} name={c.ix.item.get(id)!.name} /><Entity type="item" id={id} icon size={28} /></li>)}</ul></Section>}
        <Section title="Back up or move your progress"><div className="panel p-4"><p className="text-ash">Your progress is saved in this browser, and in your <Link className="link" href="/account">account</Link> if you sign in. You can also keep a copy as a file.</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn" onClick={save}>Save to a file</button><button className="btn" onClick={() => file.current?.click()}>Load from a file</button><button className="btn" onClick={() => { if (wipe) { update(() => EMPTY); setMsg("Everything cleared."); } setWipe(!wipe); }}>{wipe ? "Press again to clear everything" : "Clear everything"}</button><input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Progress file" onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ""; if (!x) return; try { const raw = JSON.parse(await x.text()); if (raw?.v !== 1) throw new Error(); update(() => sanitize(raw)); setMsg("Progress loaded."); } catch { setMsg("That file isn't a progress file from this site. Nothing was changed."); } }} /></div><p role="status" className="mt-2 text-ash">{msg}</p></div></Section>
      </div>
    )}</CodexGate>
  );
}

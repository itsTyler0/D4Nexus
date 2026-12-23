"use client";
import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useQuery } from "@/lib/client/query";
import type { News } from "@/lib/server/news";
import { Pick as PickField } from "./loot-table";
import { Entity } from "./tooltip";
import { Empty, fmtDate, Out } from "./ui";

export const CATEGORY: Record<News["category"], string> = { patch: "Patch notes", season: "Season", developer: "Developer update", campfire: "Campfire Chat", event: "Event", expansion: "Expansion", maintenance: "Maintenance", ptr: "PTR", general: "Announcement" };
const isNew = (d: string | null) => !!d && Date.now() - Date.parse(d) < 7 * 86_400_000;

export function NewsMeta({ a }: { a: Pick<News, "category" | "publishedAt"> }) {
  const fresh = useSyncExternalStore(() => () => {}, () => isNew(a.publishedAt), () => false);
  return <p className="flex flex-wrap items-center gap-2 text-sm text-ash"><span className="tag">{CATEGORY[a.category]}</span><time dateTime={a.publishedAt ?? undefined}>{fmtDate(a.publishedAt)}</time>{fresh && <span className="tag !border-[#9a323b] !text-[#ffb9bd]">New</span>}</p>;
}
/** Blizzard's own announcement image, resized and cached by our image route. */
export function NewsThumb({ a, wide }: { a: Pick<News, "imageUrl">; wide?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!a.imageUrl || broken) return null;
  return <span aria-hidden className={`relative block shrink-0 overflow-hidden bg-[#0d0b0d] ${wide ? "aspect-[21/9] w-full border-b border-line" : "aspect-video w-28 border border-line sm:w-40"}`}><Image src={a.imageUrl} alt="" fill sizes={wide ? "(min-width: 64rem) 50rem, 100vw" : "160px"} className="object-cover" onError={() => setBroken(true)} /></span>;
}
export function NewsList({ articles, names }: { articles: News[]; names: Record<string, string> }) {
  const [q, set] = useQuery();
  const [limit, setLimit] = useState(25);
  const text = q.get("q") ?? "", cat = q.get("category") ?? "", old = q.get("sort") === "oldest";
  const shown = useMemo(() => { const t = text.trim().toLowerCase(); const l = articles.filter((a) => (!cat || a.category === cat) && (!t || `${a.title} ${a.summary} ${a.keyPoints.join(" ")}`.toLowerCase().includes(t))); return old ? [...l].reverse() : l; }, [articles, text, cat, old]);
  // Links from item and build pages open the article they point at.
  useEffect(() => { const go = () => { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: "center" }); } }; go(); window.addEventListener("hashchange", go); return () => window.removeEventListener("hashchange", go); }, []);
  const tabs: [string, string][] = [["", "All news"], ["patch", "Patch notes"], ["season", "Seasons"], ["developer", "Developer updates"], ["campfire", "Campfire Chats"], ["event", "Events"]];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Section">{tabs.map(([k, n]) => <button key={k} className="chip" aria-pressed={cat === k} onClick={() => set({ category: k })}>{n}</button>)}</div>
      <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_13rem_10rem]" role="search"><input className="field" type="search" placeholder="Search the archive" aria-label="Search news" value={text} onChange={(e) => set({ q: e.target.value })} /><PickField label="Category" v={cat} on={(v) => set({ category: v })} all="All categories" opts={Object.entries(CATEGORY)} /><select className="field" aria-label="Sort" value={old ? "oldest" : ""} onChange={(e) => set({ sort: e.target.value })}><option value="">Newest first</option><option value="oldest">Oldest first</option></select></div>
      {!shown.length ? <Empty title="No articles here yet">{text ? "Try another word." : "Nothing in this category has been collected yet."}</Empty> : <ul className="space-y-2">{shown.slice(0, limit).map((a) => (
        <li key={a.id}><details id={a.id} className="panel group"><summary className="list-none p-4 [&::-webkit-details-marker]:hidden"><div className="flex gap-4 max-xs:flex-col"><NewsThumb a={a} /><div className="min-w-0"><NewsMeta a={a} /><h2 className="mt-1.5 text-2xl group-hover:underline">{a.title}</h2><p className="mt-1 max-w-3xl text-ash">{a.summary}</p><span className="mt-1.5 inline-block text-sm text-r-unique group-open:hidden">Show details</span></div></div></summary>
          <div className="space-y-3 px-4 pb-4 text-ash">{a.keyPoints.length > 0 && <ul className="max-w-3xl list-disc space-y-0.5 pl-5">{a.keyPoints.map((k) => <li key={k}>{k}</li>)}</ul>}
            {a.links.length > 0 && <div><p className="text-sm text-dust">Mentions these entries{a.links.some((l) => !l.verified) ? " (matched by name, not checked by an editor)" : ""}</p><p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{a.links.filter((l) => l.entity !== "class").slice(0, 40).map((l) => <Entity key={l.entity + l.entityId} type={l.entity as "item"} id={l.entityId} name={names[`${l.entity}:${l.entityId}`]} rarity="unique" />)}</p></div>}
            <p><Out href={a.url}>Read the full article at Blizzard</Out></p></div></details></li>
      ))}</ul>}
      {shown.length > limit && <button className="btn mt-3 w-full" onClick={() => setLimit(limit + 25)}>Show more</button>}
    </div>
  );
}

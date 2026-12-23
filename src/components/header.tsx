"use client";
import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { site } from "@/config/site";
import { setSeason, useTracker } from "@/lib/client/store";
import type { Season } from "@/lib/types";
import { AccountLink } from "./account";
import { Logo } from "./brand";
import { useCodex } from "./codex";
import { hrefOf } from "./tooltip";
import { rarityText } from "./ui";

export const NAV = [
  ["/", "Home"], ["/builds", "Meta Builds"], ["/leveling", "Leveling Builds"], ["/loot", "Boss Loot Table"], ["/items", "Item Database"],
  ["/bosses", "Boss Database"], ["/planner", "Farming Planner"], ["/news", "News & Updates"], ["/community", "Community"], ["/favorites", "Favorites"],
] as const;

export function Header({ seasons, current }: { seasons: Pick<Season, "id" | "name">[]; current: number }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [at, setAt] = useState(path);
  if (at !== path) { setAt(path); setMenu(false); }
  const { season } = useTracker();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-[#0e0b0ee6] backdrop-blur-sm">
      <div className="mx-auto flex max-w-[92rem] items-center gap-3 px-3 py-2 sm:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2"><Logo /><span className="font-display text-2xl leading-none font-semibold max-sm:sr-only">{site.name}</span></Link>
        <GlobalSearch />
        <label className="shrink-0"><span className="sr-only">Season</span>
          <select className="field !w-auto max-w-[5rem] sm:max-w-none" value={season ?? current} onChange={(e) => setSeason(Number(e.target.value) === current ? null : Number(e.target.value))}>
            {seasons.map((s) => <option key={s.id} value={s.id}>S{s.id}: {s.name}</option>)}
          </select>
        </label>
        <AccountLink />
        <button className="btn !px-2 xl:hidden" aria-expanded={menu} aria-controls="site-nav" aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}>{menu ? <X className="size-5" /> : <Menu className="size-5" />}</button>
      </div>
      <nav id="site-nav" aria-label="Main" className={`${menu ? "block" : "hidden"} max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line xl:block`}>
        <ul className="mx-auto flex max-w-[92rem] flex-col px-3 sm:px-5 xl:flex-row xl:gap-1">
          {NAV.map(([href, label]) => <li key={href}><Link href={href} prefetch={false} aria-current={active(href) ? "page" : undefined} className={`block border-b-2 px-2.5 py-2.5 text-base transition-colors xl:py-2 xl:text-[0.9375rem] ${active(href) ? "border-[#c9414c] text-white" : "border-transparent text-ash hover:text-bone"}`}>{label}</Link></li>)}
        </ul>
      </nav>
    </header>
  );
}

interface Hit { id: string; name: string; sub: string; href: string; cls?: string }
export function GlobalSearch() {
  const { codex: c } = useCodex();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useId();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase();
    if (!c || t.length < 2) return [];
    const cn = (id: string) => c.cls.get(id)?.name ?? id;
    const all: Hit[] = [
      ...c.raw.bosses.map((b) => ({ id: b.id, name: b.name, sub: "Boss", href: hrefOf("boss", b.id) })),
      ...c.raw.classes.map((x) => ({ id: x.id, name: x.name, sub: "Class", href: `/classes/${x.id}` })),
      ...c.raw.builds.map((b) => ({ id: b.id, name: b.name, sub: `${cn(b.classId)} ${b.phase === "leveling" ? "leveling build" : "build"}`, href: `/builds/${b.id}` })),
      ...c.raw.items.map((x) => ({ id: x.id, name: x.name, sub: x.type, href: hrefOf("item", x.id), cls: rarityText(x.rarity) })),
      ...c.raw.skills.map((s) => ({ id: s.id, name: s.name, sub: `${cn(s.classId)} skill`, href: hrefOf("skill", s.id, s.classId) })),
    ];
    const rank = (n: string) => { const l = n.toLowerCase(); return l === t ? 0 : l.startsWith(t) ? 1 : l.includes(` ${t}`) ? 2 : l.includes(t) ? 3 : 9; };
    return all.map((h) => ({ h, r: rank(h.name) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r).slice(0, 9).map((x) => x.h);
  }, [c, q]);
  const go = (h: Hit) => { setOpen(false); setQ(""); input.current?.blur(); router.push(h.href); };
  const show = open && q.trim().length >= 2;
  return (
    <div className="relative ml-auto min-w-0 max-w-md flex-1" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-dust" />
      <input ref={input} className="field !pl-8" type="search" role="combobox" aria-expanded={show} aria-controls={list} aria-activedescendant={show && hits[i] ? `${list}-${i}` : undefined} aria-label="Search items, bosses, builds and skills" placeholder="Search items, bosses, builds" value={q}
        onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setI(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setI(Math.min(i + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setI(Math.max(i - 1, 0)); }
          else if (e.key === "Enter" && hits[i]) go(hits[i]);
          else if (e.key === "Escape") setOpen(false);
        }} />
      {show && (
        <ul id={list} role="listbox" aria-label="Results" className="panel absolute inset-x-0 top-full z-50 mt-1 max-h-[70dvh] overflow-y-auto shadow-[0_16px_40px_#000c] max-sm:fixed max-sm:inset-x-2 max-sm:top-14">
          {hits.map((h, n) => <li key={h.href} id={`${list}-${n}`} role="option" aria-selected={n === i} className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 ${n === i ? "bg-[#2a1f25]" : ""}`} onPointerMove={() => setI(n)} onMouseDown={(e) => e.preventDefault()} onClick={() => go(h)}><span className={`min-w-0 truncate ${h.cls ?? ""}`}>{h.name}</span><span className="shrink-0 text-sm text-dust">{h.sub}</span></li>)}
          {!hits.length && <li className="px-3 py-3 text-ash">{c ? `Nothing matches “${q.trim()}”.` : "Loading the search index."}</li>}
        </ul>
      )}
    </div>
  );
}

"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const KEY = "companion-banner";
const subs = new Set<() => void>();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const seen = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };

export function NewsBanner({ article }: { article: { id: string; title: string } }) {
  const dismissed = useSyncExternalStore(sub, seen, () => null);
  if (dismissed === null || dismissed === article.id) return null;
  return (
    <div className="border-b border-[#5b2329] bg-[#241014e6]">
      <div className="mx-auto flex max-w-[92rem] items-center gap-3 px-3 py-1 sm:px-5">
        <Link href={`/news#${article.id}`} className="min-w-0 flex-1 truncate text-sm text-[#f0c9cb] hover:underline">Official news: {article.title}</Link>
        <button className="grid size-8 shrink-0 place-items-center text-ash hover:text-bone" aria-label="Dismiss this announcement" onClick={() => { try { localStorage.setItem(KEY, article.id); } catch { /* ignore */ } subs.forEach((f) => f()); }}><X className="size-4" /></button>
      </div>
    </div>
  );
}

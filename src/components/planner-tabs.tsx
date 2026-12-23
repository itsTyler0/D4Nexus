"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function PlannerTabs() {
  const p = usePathname();
  return <nav aria-label="Planner" className="mb-4 flex gap-1.5">{[["/planner", "Build-to-farm planner"], ["/planner/torment", "Torment optimizer"]].map(([h, n]) => <Link key={h} href={h} className="chip" aria-current={p === h ? "page" : undefined}>{n}</Link>)}</nav>;
}

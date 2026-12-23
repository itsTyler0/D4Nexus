"use client";
import type { ReactNode } from "react";
import { setSeason, useTracker } from "@/lib/client/store";
import { Empty } from "./ui";

/** Never shows current-season data under another season's name. */
export function SeasonGate({ current, seasons, children }: { current: number; seasons: { id: number; name: string; hasData: boolean }[]; children: ReactNode }) {
  const { season } = useTracker();
  const s = seasons.find((x) => x.id === season);
  if (!s || s.id === current || s.hasData) return children;
  return <Empty title={`No verified data for Season ${s.id}, ${s.name}`}><p>Loot pools and builds change each season, so we don&apos;t show Season {current} data here.</p><button className="btn btn-main mt-4" onClick={() => setSeason(null)}>Go to Season {current}</button></Empty>;
}

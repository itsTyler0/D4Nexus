import type { FarmIndex } from "./farming";
import type { Item } from "./types";

export type AcquisitionKind = "exclusive" | "targeted" | "reported" | "any-lair" | "world" | "crafted" | "aspect" | "activity" | "unverified";
export const ACQUISITION: Record<AcquisitionKind, { label: string; blurb: string }> = {
  exclusive: { label: "Boss exclusive pool", blurb: "Only one boss has this in its confirmed pool. Uniques can still turn up as rare world drops." },
  targeted: { label: "Targeted boss drop", blurb: "In the confirmed pool of more than one boss." },
  reported: { label: "Reported boss drop", blurb: "A guide lists a boss for it, but it isn't confirmed." },
  "any-lair": { label: "Any lair boss", blurb: "In the pool every lair boss shares. No boss targets it." },
  world: { label: "Random world drop", blurb: "Not boss-farmable. It drops at random from enemies and chests." },
  crafted: { label: "Crafted", blurb: "Made or converted at a vendor." },
  aspect: { label: "Codex or extraction", blurb: "Unlock it in the Codex of Power, or extract it from a Legendary item." },
  activity: { label: "Other activities", blurb: "Comes from activities rather than a boss's loot pool." },
  unverified: { label: "Source not verified", blurb: "We have no confirmed source yet, so we don't guess." },
};
export function acquisitionOf(ix: FarmIndex, i: Item): AcquisitionKind {
  const src = ix.byItem.get(i.id) ?? [];
  const ok = src.filter((s) => s.confidence === "confirmed").length;
  if (ok) return ok === 1 ? "exclusive" : "targeted";
  if (src.length) return "reported";
  if (i.pools.includes("general") || i.kind === "mythic") return "any-lair";
  if (i.pools.includes("world")) return "world";
  if (i.kind === "aspect") return "aspect";
  if (i.kind === "gem") return "crafted";
  return i.acquisition.length ? "activity" : "unverified";
}

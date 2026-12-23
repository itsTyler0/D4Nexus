import type { Boss, Build, DropSource, Item, Material, Variant } from "./types";

/** The compact dataset the browser loads once for tooltips, search and the planner. */
export interface Codex {
  version: string;
  season: number;
  items: Item[];
  skills: { id: string; classId: string; name: string; category: string; description: string; tags: string[] }[];
  bosses: Boss[];
  materials: Material[];
  drops: DropSource[];
  classes: { id: string; name: string; color: string }[];
  builds: BuildCard[];
  /** `item:id` → latest balance change. */
  changes: Record<string, { change: string; patchId: string; detail: string; verified: boolean }>;
}
export interface BuildCard {
  id: string; name: string; classId: string; season: number; phase: Build["phase"]; tier: Build["tier"]; speedTier: Build["speedTier"];
  activities: Build["activities"]; beginner: { value: boolean; derived: boolean } | null; hardcore: boolean | null; gearNeed: Build["gearNeed"];
  creator: string; sourceId: string; sourceUrl: string; updatedAt: string | null; detail: Build["detail"]; skills: string[]; uniques: { id: string; required: boolean }[]; review: boolean;
  variants: { id: string; name: string; imported: boolean; needs: Need[] }[];
}
export type NeedGroup = "unique" | "aspect" | "rune" | "gem" | "charm";
export interface Need { id: string; group: NeedGroup; requirement: "required" | "recommended" | "optional"; slot: string }

/** Everything a variant asks a player to collect, one entry per item. */
export function needsOf(v: Variant, kindOf: (id: string) => Item["kind"] | undefined): Need[] {
  const out = new Map<string, Need>();
  const rank = { required: 0, recommended: 1, optional: 2 };
  const add = (id: string | undefined, requirement: Need["requirement"], slot: string) => {
    const kind = id && kindOf(id);
    if (!id || !kind) return;
    const group: NeedGroup = kind === "aspect" ? "aspect" : kind === "rune" ? "rune" : kind === "gem" ? "gem" : kind === "charm" || kind === "seal" || kind === "set" ? "charm" : "unique";
    const prev = out.get(id);
    if (!prev || rank[requirement] < rank[prev.requirement]) out.set(id, { id, group, requirement, slot });
  };
  for (const g of v.gear) {
    add(g.itemId, g.requirement, g.slot);
    add(g.aspectId, g.requirement, g.slot);
    for (const x of g.sockets) add(x, "recommended", g.slot);
  }
  for (const r of v.runes.flat()) add(r, "recommended", "socket");
  for (const x of v.sets) add(x.id, "recommended", "charm");
  return [...out.values()].sort((a, b) => rank[a.requirement] - rank[b.requirement]);
}

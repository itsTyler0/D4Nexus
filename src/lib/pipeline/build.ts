import { createHash } from "node:crypto";
import bossCategories from "@data/curated/bossCategories.json";
import bosses from "@data/curated/bosses.json";
import builds from "@data/curated/builds.json";
import changes from "@data/curated/changes.json";
import citations from "@data/curated/citations.json";
import classes from "@data/curated/classes.json";
import drops from "@data/curated/drops.json";
import materials from "@data/curated/materials.json";
import patches from "@data/curated/patches.json";
import pools from "@data/curated/pools.json";
import seasons from "@data/curated/seasons.json";
import items from "@data/generated/items.json";
import meta from "@data/generated/meta.json";
import skills from "@data/generated/skills.json";
import torments from "@data/generated/torments.json";
import { Dataset, type Item } from "@/lib/types";

export interface GameFacts {
  items: unknown[];
  skills: unknown[];
  torments: unknown[];
  meta: { gameBuild: string; gameDataDate: string; commit: string };
}

const BUNDLED: GameFacts = { items, skills, torments, meta };

/** Joins extracted game facts with the cited, hand-checked files. Throws when the result is not valid. */
export function assembleDataset(game: GameFacts = BUNDLED): Dataset {
  const general = new Set(pools.general);
  const world = new Set(pools.world);
  const season = seasons.find((s) => s.current)!;
  return Dataset.parse({
    meta: {
      season: season.id,
      patch: patches[0].id,
      gameBuild: game.meta.gameBuild,
      gameDataDate: game.meta.gameDataDate,
      curatedAt: "2026-12-23",
      generatedAt: new Date().toISOString(),
    },
    seasons, patches, classes, citations, bossCategories, bosses, materials, drops, builds, changes,
    skills: game.skills,
    torments: game.torments,
    items: (game.items as Item[]).map((i) => ({
      ...i,
      pools: [...(general.has(i.id) ? ["general" as const] : []), ...(world.has(i.id) ? ["world" as const] : []), ...(i.kind === "mythic" ? ["iconic" as const] : [])],
    })),
  });
}

/** Stable across runs: ignores the generation timestamp and key order. */
export function checksum(d: Dataset): string {
  const sorted = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
  return createHash("sha256").update(JSON.stringify(sorted({ ...d, meta: { ...d.meta, generatedAt: "" } }))).digest("hex");
}

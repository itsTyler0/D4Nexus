import "server-only";
import { cache } from "react";
import mercenaries from "@data/generated/mercenaries.json";
import warPlans from "@data/generated/warplans.json";
import { desc, eq } from "drizzle-orm";
import { getDb, hasDatabase, schema as s } from "@/db";
import { indexFarm, type FarmIndex } from "@/lib/farming";
import { assembleDataset } from "@/lib/pipeline/build";
import type { BalanceChange, Build, ClassTrees, Dataset, Item, Mercenary, Skill, WarPlan } from "@/lib/types";

export interface Loaded {
  data: Dataset;
  ix: FarmIndex;
  skill: Map<string, Skill>;
  buildsByItem: Map<string, Build[]>;
  changes: Map<string, BalanceChange[]>;
  versionId: number | null;
  publishedAt: string | null;
  /** `bundled` means the database could not be read and the shipped snapshot is showing. */
  origin: "database" | "bundled";
}
const CHECK_MS = 30_000;
const mem = globalThis as unknown as { __ds?: Loaded; __dsAt?: number; __bundled?: Loaded; __trees?: Map<string, ClassTrees> };

function load(data: Dataset, versionId: number | null, publishedAt: string | null, origin: Loaded["origin"]): Loaded {
  const buildsByItem = new Map<string, Build[]>();
  for (const b of data.builds) {
    const ids = new Set(b.variants.flatMap((v) => [...v.gear.flatMap((g) => [g.itemId, g.aspectId, ...g.alternatives, ...g.sockets]), ...v.runes.flat(), ...v.sets.map((x) => x.id)]).filter((x): x is string => !!x));
    for (const id of ids) buildsByItem.set(id, [...(buildsByItem.get(id) ?? []), b]);
  }
  const changes = new Map<string, BalanceChange[]>();
  for (const c of data.changes) changes.set(`${c.entity}:${c.entityId}`, [...(changes.get(`${c.entity}:${c.entityId}`) ?? []), c]);
  return { data, ix: indexFarm(data), skill: new Map(data.skills.map((x) => [x.id, x])), buildsByItem, changes, versionId, publishedAt, origin };
}
const bundled = () => (mem.__bundled ??= load(assembleDataset(), null, null, "bundled"));

/** The live dataset. Checks for a newer version at most every 30 seconds and survives a database outage. */
export const getDataset = cache(async (): Promise<Loaded> => {
  if (mem.__ds && Date.now() - (mem.__dsAt ?? 0) < CHECK_MS) return mem.__ds;
  if (!hasDatabase()) return bundled();
  try {
    const db = getDb();
    const [head] = await db.select({ id: s.datasetVersions.id, at: s.datasetVersions.publishedAt }).from(s.datasetVersions).where(eq(s.datasetVersions.status, "published")).orderBy(desc(s.datasetVersions.publishedAt)).limit(1);
    if (!head) return bundled();
    if (mem.__ds?.versionId !== head.id || mem.__ds.publishedAt !== (head.at?.toISOString() ?? null)) {
      const [v] = await db.select({ payload: s.datasetVersions.payload }).from(s.datasetVersions).where(eq(s.datasetVersions.id, head.id));
      const verified = new Set((await db.select().from(s.verifiedChanges)).map((x) => x.key));
      const payload = { ...v.payload, changes: v.payload.changes.map((c) => (verified.has(`${c.patchId}:${c.entity}:${c.entityId}`) ? { ...c, verified: true } : c)) };
      mem.__ds = load(payload, head.id, head.at?.toISOString() ?? null, "database");
      mem.__trees = undefined;
    }
    mem.__dsAt = Date.now();
    return mem.__ds!;
  } catch (e) {
    console.error("[dataset] database unavailable, serving cached data:", e instanceof Error ? e.message : e);
    return mem.__ds ?? bundled();
  }
});
export const invalidateDataset = () => { mem.__dsAt = 0; mem.__ds = undefined; mem.__trees = undefined; };

const TREES: Record<string, () => Promise<{ default: unknown }>> = {
  barbarian: () => import("@data/generated/trees/barbarian.json"),
  druid: () => import("@data/generated/trees/druid.json"),
  necromancer: () => import("@data/generated/trees/necromancer.json"),
  paladin: () => import("@data/generated/trees/paladin.json"),
  rogue: () => import("@data/generated/trees/rogue.json"),
  sorcerer: () => import("@data/generated/trees/sorcerer.json"),
  spiritborn: () => import("@data/generated/trees/spiritborn.json"),
  warlock: () => import("@data/generated/trees/warlock.json"),
};
export async function getTrees(classId: string): Promise<ClassTrees | null> {
  const { versionId } = await getDataset();
  if (versionId !== null) {
    try {
      if (!mem.__trees) {
        const [v] = await getDb().select({ trees: s.datasetVersions.trees }).from(s.datasetVersions).where(eq(s.datasetVersions.id, versionId));
        mem.__trees = new Map(v.trees.classes.map((t) => [t.classId, t]));
      }
      const hit = mem.__trees.get(classId);
      if (hit) return hit;
    } catch { /* fall through to the bundled copy */ }
  }
  return ((await TREES[classId]?.())?.default as ClassTrees | undefined) ?? null;
}
export const bundledTrees = async () => ({
  classes: await Promise.all(Object.values(TREES).map(async (f) => (await f()).default as ClassTrees)),
  mercenaries: mercenaries as Mercenary[],
  warPlans: warPlans as unknown as WarPlan[],
});
export const getMercenaries = () => mercenaries as Mercenary[];
export const getWarPlans = () => warPlans as unknown as WarPlan[];
export type { Item };

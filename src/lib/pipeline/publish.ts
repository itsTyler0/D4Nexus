import { desc, eq, sql } from "drizzle-orm";
import { getDb, schema as s, type Db } from "@/db";
import type { VersionTrees } from "@/db/schema";
import { indexFarm, recommend } from "@/lib/farming";
import { looseKey } from "@/lib/sources/d4data/text";
import { Dataset } from "@/lib/types";
import { checksum } from "./build";
import { applyOverrides, diffDatasets, summarize, validateDataset } from "./validate";

export type IngestResult =
  | { status: "unchanged"; message: string }
  | { status: "rejected"; message: string; errors: string[] }
  | { status: "success"; message: string; versionId: number; warnings: string[] };

export async function publishedVersion(db: Db = getDb()) {
  const [v] = await db.select().from(s.datasetVersions).where(eq(s.datasetVersions.status, "published")).orderBy(desc(s.datasetVersions.publishedAt)).limit(1);
  return v ?? null;
}

/** Validates a candidate, stores it as a version, and publishes unless asked not to. */
export async function ingest(candidate: Dataset, trees: VersionTrees, opts: { source: string; label: string; publish?: boolean; allowShrink?: boolean }): Promise<IngestResult> {
  const db = getDb();
  const current = await publishedVersion(db);
  const active = await db.select().from(s.overrides).where(eq(s.overrides.active, true)).orderBy(s.overrides.id);
  const { dataset, missing } = applyOverrides(candidate, active);
  const parsed = Dataset.safeParse(dataset);
  if (!parsed.success) return { status: "rejected", message: "The data does not match the expected shape.", errors: parsed.error.issues.slice(0, 50).map((i) => `${i.path.join(".")}: ${i.message}`) };

  const report = validateDataset(parsed.data, current?.payload ?? null, { maxShrink: opts.allowShrink ? 1 : undefined });
  if (trees.classes.length < parsed.data.classes.length) report.errors.push(`trees: ${trees.classes.length} of ${parsed.data.classes.length} classes present`);
  if (report.errors.length) return { status: "rejected", message: `${report.errors.length} validation errors. The published data was not touched.`, errors: report.errors.slice(0, 100) };

  const sum = checksum(parsed.data);
  if (current?.checksum === sum) return { status: "unchanged", message: "No changes since the published version." };
  const changes = diffDatasets(current?.payload ?? null, parsed.data);
  const warnings = [...report.warnings, ...missing.map((m) => `override target missing: ${m}`)];

  const versionId = await db.transaction(async (tx) => {
    const [v] = await tx.insert(s.datasetVersions).values({ label: opts.label, source: opts.source, checksum: sum, payload: parsed.data, base: candidate, trees, summary: summarize(changes), warnings }).returning({ id: s.datasetVersions.id });
    if (current) for (const part of chunks(changes)) await tx.insert(s.changeLog).values(part.map((c) => ({ versionId: v.id, ...c })));
    return v.id;
  });
  if (opts.publish !== false) await publish(versionId);
  return { status: "success", versionId, warnings, message: `Version ${versionId}: ${changes.length} changes${opts.publish === false ? ", saved as a draft" : ", published"}.` };
}

function* chunks<T>(list: T[], size = 400) {
  for (let i = 0; i < list.length; i += size) yield list.slice(i, i + size);
}

/**
 * Makes a version live. Also the rollback path: publishing an older version restores it.
 * Everything happens in one transaction, so readers see the old data or the new, never a mix.
 */
export async function publish(versionId: number) {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4104)`);
    const [v] = await tx.select().from(s.datasetVersions).where(eq(s.datasetVersions.id, versionId));
    if (!v) throw new Error(`Version ${versionId} does not exist`);
    const d = v.payload;
    const put = async <T extends Record<string, unknown>>(table: Parameters<typeof tx.insert>[0], rows: T[]) => {
      for (const part of chunks(rows)) await tx.insert(table).values(part as never);
    };
    for (const t of [s.farmingRecommendations, s.balanceChanges, s.buildSkills, s.buildItems, s.buildVariants, s.builds, s.dropSources, s.bossMaterials, s.bosses, s.bossCategories, s.materials, s.citations, s.itemClasses, s.items, s.skills, s.classes, s.patches, s.seasons]) await tx.delete(t);

    await put(s.seasons, d.seasons.map((x) => ({ ...x, startsAt: x.startsAt ? new Date(x.startsAt) : null })));
    await put(s.patches, d.patches.map(({ season, ...x }) => ({ ...x, seasonId: season })));
    await put(s.classes, d.classes);
    await put(s.skills, d.skills);
    await put(s.items, d.items.map((i) => ({ id: i.id, name: i.name, searchName: looseKey(i.name), kind: i.kind, rarity: i.rarity, slot: i.slot, type: i.type, power: i.power ?? null, data: i })));
    await put(s.itemClasses, d.items.flatMap((i) => i.classes.map((classId) => ({ itemId: i.id, classId }))));
    await put(s.bossCategories, d.bossCategories.map((c) => ({ id: c.id, name: c.name, sort: c.order, blurb: c.blurb })));
    await put(s.materials, d.materials);
    await put(s.bosses, d.bosses.map((b) => ({ id: b.id, name: b.name, categoryId: b.categoryId, location: b.location, minTorment: b.minTorment, data: b })));
    await put(s.bossMaterials, d.bosses.flatMap((b) => b.materials.map((m) => ({ bossId: b.id, ...m }))));
    await put(s.citations, d.citations);
    await put(s.dropSources, d.drops.map(({ citations, ...x }) => ({ ...x, citationIds: citations })));
    const nerfedOrReworked = new Set(d.changes.filter((c) => c.change !== "fix").map((c) => `${c.entity}:${c.entityId}`));
    await put(s.builds, d.builds.map(({ variants, ...b }) => ({
      id: b.id, name: b.name, classId: b.classId, seasonId: b.season, phase: b.phase, tier: b.tier, creator: b.creator, sourceUrl: b.sourceUrl, sourceUpdatedAt: b.updatedAt, detail: b.detail, data: b,
      needsReview: variants.some((x) => x.skills.some((k) => nerfedOrReworked.has(`skill:${k}`)) || x.gear.some((g) => g.itemId && nerfedOrReworked.has(`item:${g.itemId}`))),
    })));
    await put(s.buildVariants, d.builds.flatMap((b) => b.variants.map((x, sort) => ({ buildId: b.id, variantId: x.id, name: x.name, sort, data: x }))));
    await put(s.buildItems, d.builds.flatMap((b) => b.variants.flatMap((x) => x.gear.flatMap((g) => [g.itemId, g.aspectId].filter((id): id is string => !!id).map((itemId) => ({ buildId: b.id, variantId: x.id, itemId, slot: g.slot, requirement: g.requirement }))))));
    await put(s.buildSkills, d.builds.flatMap((b) => b.variants.flatMap((x) => [...new Set(x.skills)].map((skillId, position) => ({ buildId: b.id, variantId: x.id, skillId, position })))));
    await put(s.balanceChanges, d.changes);
    const ix = indexFarm(d);
    await put(s.farmingRecommendations, d.items.flatMap((i) => recommend(ix, i.id).recommendations.map((r) => ({ itemId: i.id, role: r.role, bossId: r.bossId, score: r.score, reason: r.reason }))));

    await tx.update(s.datasetVersions).set({ status: "archived" }).where(eq(s.datasetVersions.status, "published"));
    await tx.update(s.datasetVersions).set({ status: "published", publishedAt: new Date() }).where(eq(s.datasetVersions.id, versionId));
  });
}

/** Re-applies manual corrections to the newest published data and publishes the result. */
export async function republish(label: string, allowShrink = false): Promise<IngestResult> {
  const live = await publishedVersion();
  if (!live) return { status: "rejected", message: "Nothing is published yet. Run npm run data:publish first.", errors: [] };
  return ingest(live.base ?? live.payload, live.trees, { source: "admin", label, allowShrink });
}

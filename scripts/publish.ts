/**
 * Validates data/generated + data/curated and publishes them as a new dataset version.
 *   npm run data:publish [-- --draft] [-- --allow-shrink]
 */
import fs from "node:fs";
import path from "node:path";
import { closeDb } from "@/db";
import type { VersionTrees } from "@/db/schema";
import { assembleDataset } from "@/lib/pipeline/build";
import { ingest } from "@/lib/pipeline/publish";
import { recordRun, type RunOutcome } from "@/lib/pipeline/runs";
import { seedReference } from "@/lib/pipeline/seed";

const dir = path.join(process.cwd(), "data/generated");
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));

async function main() {
  await seedReference();
  const trees: VersionTrees = {
    classes: fs.readdirSync(path.join(dir, "trees")).map((f) => read(`trees/${f}`)),
    mercenaries: read("mercenaries.json"),
    warPlans: read("warplans.json"),
  };
  const meta = read("meta.json");
  const source = process.argv.includes("--from-sync") ? "d4data" : "curated";
  const res = await recordRun(source, source === "d4data" ? "schedule" : "deploy", async (): Promise<RunOutcome> => {
    const r = await ingest(assembleDataset(), trees, { source, label: `Game build ${meta.gameBuild}`, publish: !process.argv.includes("--draft"), allowShrink: process.argv.includes("--allow-shrink") });
    if (r.status === "rejected") console.error(r.errors.join("\n"));
    return { status: r.status, message: r.message, ...(r.status === "success" ? { versionId: r.versionId } : {}), cursor: meta.commit };
  });
  await seedReference();
  console.log(`${res.status}: ${res.message}`);
  if (res.status === "failed" || res.status === "rejected") process.exitCode = 1;
}
main().finally(closeDb);

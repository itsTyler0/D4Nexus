/**
 * Runs before `next build` on the host. Creates or upgrades the tables, and loads the bundled
 * data only when nothing is published yet, so a redeploy never undoes a sync, edit or rollback.
 */
import { spawnSync } from "node:child_process";
import { closeDb, hasDatabase } from "@/db";
import { publishedVersion } from "@/lib/pipeline/publish";

const run = (script: string) => {
  const r = spawnSync(process.execPath, ["--import", "tsx", script], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${script} failed`);
};

async function main() {
  if (!hasDatabase()) return console.log("DATABASE_URL is not set, so the site will use its bundled data.");
  // Preview builds share the database, so only production may change it.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return console.log("Preview build: database left as it is.");
  run("scripts/migrate.ts");
  if (await publishedVersion()) console.log("Data is already published, so it was left as it is.");
  else run("scripts/publish.ts");
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(closeDb);

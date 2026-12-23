/**
 * Builds data/generated/* from a local checkout of the public game-data repo.
 *   npm run data:extract -- --root <d4data>/json [--live <d4lf>/assets/lang/enUS/uniques.json]
 */
import fs from "node:fs";
import path from "node:path";
import { D4DataReader } from "@/lib/sources/d4data/extract";
import { looseKey } from "@/lib/sources/d4data/text";

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const root = arg("root");
if (!root) throw new Error("Pass --root <path to d4data/json>");
const livePath = arg("live");
const live = livePath ? new Set(Object.keys(JSON.parse(fs.readFileSync(livePath, "utf8"))).map(looseKey)) : null;
const out = path.join(process.cwd(), "data/generated");
const x = new D4DataReader(root).extract(live);
fs.mkdirSync(path.join(out, "trees"), { recursive: true });
const write = (f: string, v: unknown) => fs.writeFileSync(path.join(out, f), JSON.stringify(v));
write("items.json", x.items);
write("skills.json", x.skills);
write("torments.json", x.torments);
write("mercenaries.json", x.mercenaries);
write("warplans.json", x.warPlans);
for (const t of x.trees) write(`trees/${t.classId}.json`, t);
const commit = arg("commit") ?? "unknown";
write("meta.json", { gameBuild: arg("build") ?? "unknown", gameDataDate: arg("date") ?? new Date().toISOString().slice(0, 10), commit });
const kinds: Record<string, number> = {};
for (const i of x.items) kinds[i.kind] = (kinds[i.kind] ?? 0) + 1;
console.log({ kinds, skills: x.skills.length, trees: x.trees.map((t) => `${t.classId}: ${t.skillTree.nodes.length} nodes, ${t.boards.length} boards, ${t.glyphs.length} glyphs`) });
if (live) {
  const have = new Set(x.items.map((i) => looseKey(i.name)));
  console.log("Listed as live but not found:", [...live].filter((n) => !have.has(n)).join(", "));
}

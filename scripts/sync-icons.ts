/**
 * Fills the icon registry: finds the game icon of every class, skill, item and key, saves a local copy in public/icons,
 * and lists what is still missing in data/generated/icons.json.
 *
 *   npm run icons:sync              look up new entities, and old misses if the game version changed
 *   npm run icons:sync -- --all     look up every miss again
 *   npm run icons:sync -- --fresh   also compare known icons with their source
 *
 * The icons are game files owned by Blizzard, not licensed to this site. See "Game icons" in the README.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { byHandle, candidates, wronglyShared, type IconIndex, type IconRegistry, type IconRules, type IconSubject } from "../src/lib/icon-registry";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public/icons");
const cache = path.join(root, ".cache/icons");
const read = <T,>(p: string): T => JSON.parse(readFileSync(path.join(root, p), "utf8")) as T;
const flag = (f: string) => process.argv.includes(f);
const HOSTS = new Set(["sunderarmor.com", "raw.githubusercontent.com"]);
const MAX = 192;

const NO_SOURCE: Record<string, string> = {
  aspect: "No source publishes this aspect's icon or its Codex type.",
  rune: "Sources only have one shared picture per rune type, not one per rune.",
  glyph: "Sources pick glyph pictures by stat, which does not match the game data.",
};

function subjects(): IconSubject[] {
  type Row = { id: string; name: string; gameId: string; kind: string };
  const types = read<Record<string, string>>("data/curated/aspect-types.json");
  const classes = read<{ id: string; name: string }[]>("data/curated/classes.json");
  const list: IconSubject[] = classes.map((c) => ({ key: `class:${c.id}`, name: c.name, gameId: c.name, kind: "class" }));
  const skills = read<{ id: string; name: string; gameId: string }[]>("data/generated/skills.json");
  const skill = new Map(skills.map((s) => [s.id, s]));
  for (const s of skills) list.push({ key: `skill:${s.id}`, name: s.name, gameId: s.gameId, kind: "skill" });
  for (const c of classes) {
    const tree = read<{ skillTree: { nodes: { id: number; kind: string; name: string; skillId?: string; icon?: number }[] }; glyphs: { id: string; name: string }[] }>(`data/generated/trees/${c.id}.json`);
    for (const n of tree.skillTree.nodes) {
      const parent = n.skillId && skill.get(n.skillId);
      if (n.kind === "upgrade" && n.name && parent) list.push({ key: `upgrade:${c.id}-${n.id}`, name: n.name, gameId: `${parent.gameId}#${n.id}`, kind: "upgrade", parent: parent.name, parentKey: `skill:${parent.id}`, handle: n.icon });
    }
    for (const g of tree.glyphs) list.push({ key: `glyph:${c.id}-${g.id}`, name: g.name, gameId: g.id, kind: "glyph" });
  }
  for (const i of read<Row[]>("data/generated/items.json")) list.push({ key: `item:${i.id}`, name: i.name, gameId: i.gameId, kind: i.kind, aspectType: types[i.gameId] });
  for (const m of read<{ id: string; name: string; skills: { id: string; name: string }[] }[]>("data/generated/mercenaries.json"))
    for (const s of m.skills) list.push({ key: `mercskill:${m.id}-${s.id}`, name: s.name, gameId: `${m.name}/${s.id}`, kind: "mercskill" });
  for (const b of read<{ id: string; name: string }[]>("data/curated/bosses.json")) list.push({ key: `boss:${b.id}`, name: b.name, gameId: b.id, kind: "boss" });
  return list;
}

const fetched = new Map<string, Promise<Buffer | null>>();
/** One download per address, kept on disk. A 404 means "no such icon"; anything else is a real failure. */
function download(url: string): Promise<Buffer | null> {
  const known = fetched.get(url);
  if (known) return known;
  const p = (async () => {
    // Icons supplied by hand are kept in the repository.
    if (url.startsWith("art-src/icons/")) return readFileSync(path.join(root, url));
    if (!HOSTS.has(new URL(url).hostname)) throw new Error(`${url} is not on a known icon host`);
    const file = path.join(cache, createHash("sha1").update(url).digest("hex"));
    if (existsSync(file) && !flag("--fresh")) return readFileSync(file);
    for (let attempt = 1; ; attempt++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "Mozilla/5.0 (compatible; fansite-icons)" } });
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(`answered ${r.status}`);
        const body = Buffer.from(await r.arrayBuffer());
        writeFileSync(file, body);
        return body;
      } catch (e) {
        if (attempt === 3) throw new Error(`${url}: ${e instanceof Error ? e.message : e}`);
        await new Promise((done) => setTimeout(done, attempt * 1500));
      }
    }
  })();
  fetched.set(url, p);
  return p;
}

async function main() {
  mkdirSync(cache, { recursive: true });
  const rules = read<IconRules>("data/curated/icon-rules.json");
  const gameBuild = read<{ gameBuild: string }>("data/generated/meta.json").gameBuild;
  const before: IconRegistry = existsSync(path.join(root, "data/generated/icons.json")) ? read("data/generated/icons.json") : { gameBuild: "", icons: {}, missing: {} };
  const retry = flag("--all") || flag("--fresh") || before.gameBuild !== gameBuild;
  const all = subjects();
  const now: IconRegistry = { gameBuild, icons: {}, missing: {} };
  let failures = 0;

  const one = async (s: IconSubject) => {
    const miss = (reason: string) => { now.missing[s.key] = { name: s.name, gameId: s.gameId, reason }; };
    const had = before.icons[s.key];
    if (rules.skip[s.key]) return miss(rules.skip[s.key]);
    const urls = rules.use[s.key] ? [rules.use[s.key]] : candidates(s);
    if (had && !flag("--fresh") && (urls.includes(had.source) || s.kind === "upgrade") && existsSync(path.join(out, had.file))) { now.icons[s.key] = had; return; }
    if (!urls.length) return miss(NO_SOURCE[s.kind] ?? "No source has icons of this kind.");
    if (!retry && before.missing[s.key] && !rules.use[s.key]) { now.missing[s.key] = before.missing[s.key]; return; }
    try {
      for (const url of urls) {
        const body = await download(url);
        if (!body) continue;
        // Only the empty border goes. Shape, colors and transparency stay as they are in the game.
        const img = await sharp(body).ensureAlpha().trim({ background: "#00000000", threshold: 8 }).resize({ width: MAX, height: MAX, fit: "inside", withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100 }).toBuffer({ resolveWithObject: true });
        const file = `${createHash("sha256").update(img.data).digest("hex").slice(0, 16)}.webp`;
        mkdirSync(out, { recursive: true });
        writeFileSync(path.join(out, file), img.data);
        now.icons[s.key] = { name: s.name, gameId: s.gameId, source: url, sha256: createHash("sha256").update(body).digest("hex"), file, width: img.info.width, height: img.info.height };
        return;
      }
      miss("Not found at any source.");
    } catch (e) {
      // An outage must never take away an icon that already works.
      failures++;
      console.warn(e instanceof Error ? e.message : e);
      if (had) now.icons[s.key] = had; else miss("The source could not be reached. It will be tried again.");
    }
  };
  const queue = [...all];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let s = queue.shift(); s; s = queue.shift()) await one(s); }));

  const kind = new Map(all.map((s) => [s.key, s.kind]));
  for (const key of wronglyShared(Object.entries(now.icons).map(([k, i]) => ({ key: k, kind: kind.get(k)!, sha256: i.sha256 })), rules.shared)) {
    const i = now.icons[key];
    now.missing[key] = { name: i.name, gameId: i.gameId, reason: "The source uses the same picture for another entry, so it can't be trusted." };
    delete now.icons[key];
  }
  // Upgrades follow the icon handles in the game data rather than the names alone.
  const ups = all.filter((s) => s.kind === "upgrade");
  const settled = byHandle(ups.flatMap((s) => (s.handle ? [{ key: s.key, handle: s.handle }] : [])), now.icons);
  for (const s of ups) {
    const i = s.handle ? settled[s.key] : now.icons[s.parentKey!];
    if (i) { now.icons[s.key] = { ...i, name: s.name, gameId: s.gameId }; delete now.missing[s.key]; }
    else { delete now.icons[s.key]; now.missing[s.key] = { name: s.name, gameId: s.gameId, reason: "No source has the icon the game data names for it." }; }
  }
  if (failures > all.length / 4) throw new Error(`${failures} lookups failed, so nothing was saved.`);
  // Try failed lookups again on the next run.
  if (failures) now.gameBuild = before.gameBuild;

  const sort = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  now.icons = sort(now.icons);
  now.missing = sort(now.missing);
  const index = (upgrades: boolean): IconIndex => Object.fromEntries(Object.entries(now.icons).filter(([k]) => k.startsWith("upgrade:") === upgrades).map(([k, i]) => [k, [i.file, i.width, i.height]]));
  writeFileSync(path.join(root, "data/generated/icons.json"), `${JSON.stringify(now, null, 1)}\n`);
  writeFileSync(path.join(root, "data/generated/icon-index.json"), `${JSON.stringify(index(false))}\n`);
  // Kept apart, because only the skill tree viewer needs them.
  writeFileSync(path.join(root, "data/generated/icon-upgrades.json"), `${JSON.stringify(index(true))}\n`);
  const used = new Set(Object.values(now.icons).map((i) => i.file));
  if (existsSync(out)) for (const f of readdirSync(out)) if (!used.has(f)) rmSync(path.join(out, f));

  const count = new Map<string, [number, number]>();
  for (const s of all) { const c = count.get(s.kind) ?? [0, 0]; c[now.icons[s.key] ? 0 : 1]++; count.set(s.kind, c); }
  for (const [k, [have, gone]] of count) console.log(`${k.padEnd(10)} ${have} of ${have + gone}`);
  console.log(`${used.size} files${failures ? `, ${failures} lookups failed` : ""}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

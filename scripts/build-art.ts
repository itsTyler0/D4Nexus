/**
 * Builds the site's local artwork from data/curated/art.json.
 * Every source is an image Blizzard published on its own news site; each use is a plain crop of it.
 * Run `npm run art:build` after editing the manifest, then commit public/art and data/generated/art.json.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { artManifestSchema, VARIANT_WIDTH, type ArtIndex } from "../src/lib/art-manifest";

const root = path.resolve(import.meta.dirname, "..");
const cache = path.join(root, ".cache/art");
const out = path.join(root, "public/art");
const HOSTS = new Set(["bnetcmsus-a.akamaihd.net", "blz-contentstack-images.akamaized.net"]);

async function source(url: string): Promise<Buffer> {
  if (!HOSTS.has(new URL(url).hostname)) throw new Error(`${url} is not on a Blizzard image host`);
  const file = path.join(cache, createHash("sha1").update(url).digest("hex"));
  if (existsSync(file)) return readFileSync(file);
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  const body = Buffer.from(await r.arrayBuffer());
  writeFileSync(file, body);
  return body;
}

async function main() {
  const manifest = artManifestSchema.parse(JSON.parse(readFileSync(path.join(root, "data/curated/art.json"), "utf8")));
  mkdirSync(cache, { recursive: true });
  rmSync(out, { recursive: true, force: true });
  const index: ArtIndex = {};
  let bytes = 0;
  for (const s of manifest) {
    const img = s.file ? readFileSync(path.join(root, s.file)) : await source(s.image!);
    for (const u of s.uses) {
      const [entity, variant] = u.art.split("/");
      const [type, id] = entity.split(":");
      const [left, top, width, height] = u.box;
      // Page backgrounds also get a smaller copy for phones.
      for (const v of variant === "wide" ? ["wide", "wide-sm"] : [variant]) {
        const w = Math.min(VARIANT_WIDTH[v], width);
        const data = await sharp(img).extract({ left, top, width, height }).resize({ width: w }).webp({ quality: variant === "emblem" || variant === "icon" ? 88 : 78 }).toBuffer({ resolveWithObject: true });
        const file = `${type}/${id}-${v}.${createHash("sha1").update(data.data).digest("hex").slice(0, 8)}.webp`;
        mkdirSync(path.join(out, type), { recursive: true });
        writeFileSync(path.join(out, file), data.data);
        (index[entity] ??= {})[v] = [file, data.info.width, data.info.height];
        bytes += data.data.length;
      }
    }
  }
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(path.join(root, "data/generated/art.json"), `${JSON.stringify(sorted, null, 1)}\n`);
  console.log(`${Object.keys(index).length} entities, ${manifest.length} sources, ${Math.round(bytes / 1024)} KB`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

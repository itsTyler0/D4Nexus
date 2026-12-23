import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOSS_FALLBACK, CLASS_FOCUS, PAGE_BACKGROUND } from "@/config/backgrounds";
import { artManifestSchema } from "@/lib/art-manifest";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const index = json("data/generated/art.json") as Record<string, Record<string, [string, number, number]>>;
const rows = (f: string) => { const v = json(f); return (Array.isArray(v) ? v : Object.values(v)) as { id: string | number }[]; };
const ids = (...files: string[]) => new Set(files.flatMap((f) => rows(f).map((x) => String(x.id))));

describe("artwork registry", () => {
  it("is valid and every built file exists", () => {
    expect(() => artManifestSchema.parse(json("data/curated/art.json"))).not.toThrow();
    for (const v of Object.values(index)) for (const f of Object.values(v)) expect(existsSync(`public/art/${f[0]}`), f[0]).toBe(true);
  });
  it("points only at entities that exist", () => {
    const known: Record<string, Set<string>> = { boss: ids("data/curated/bosses.json"), class: ids("data/curated/classes.json"), season: ids("data/curated/seasons.json"), item: ids("data/generated/items.json") };
    for (const key of Object.keys(index)) { const [type, id] = key.split(":"); if (known[type]) expect(known[type].has(id), key).toBe(true); }
  });
  it("gives every main page and class its own background", () => {
    const pages = [...Object.values(PAGE_BACKGROUND).map((b) => b.art), BOSS_FALLBACK, ...Object.keys(CLASS_FOCUS).map((c) => `class:${c}`)];
    const files = pages.map((p) => index[p]?.wide?.[0]);
    expect(files.every(Boolean)).toBe(true);
    expect(new Set(files).size).toBe(files.length);
    expect(new Set(Object.keys(CLASS_FOCUS))).toEqual(ids("data/curated/classes.json"));
  });
});

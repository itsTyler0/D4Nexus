import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { byHandle, candidates, wronglyShared, type IconIndex, type IconRegistry, type IconRules } from "@/lib/icon-registry";

const json = <T,>(f: string) => JSON.parse(readFileSync(f, "utf8")) as T;
const reg = json<IconRegistry>("data/generated/icons.json");
const rules = json<IconRules>("data/curated/icon-rules.json");
type Row = { id: string; gameId: string; kind: string };
const items = json<Row[]>("data/generated/items.json"), skills = json<Row[]>("data/generated/skills.json");

describe("icon registry", () => {
  it("has every listed file, and no leftovers", () => {
    const files = new Set(Object.values(reg.icons).map((i) => i.file));
    for (const f of files) expect(existsSync(`public/icons/${f}`), f).toBe(true);
    expect(readdirSync("public/icons").filter((f) => !files.has(f))).toEqual([]);
  });
  it("serves the browser the same icons", () => {
    const index = { ...json<IconIndex>("data/generated/icon-index.json"), ...json<IconIndex>("data/generated/icon-upgrades.json") };
    expect(Object.fromEntries(Object.entries(index).map(([k, v]) => [k, v[0]]))).toEqual(Object.fromEntries(Object.entries(reg.icons).map(([k, v]) => [k, v.file])));
  });
  it("accounts for every skill and item by its game ID", () => {
    for (const [type, rows] of [["item", items], ["skill", skills]] as const) for (const x of rows) {
      const hit = reg.icons[`${type}:${x.id}`] ?? reg.missing[`${type}:${x.id}`];
      expect(hit?.gameId, `${type}:${x.id}`).toBe(x.gameId);
    }
  });
  it("keeps blocked icons out", () => { for (const k of Object.keys(rules.skip)) expect(reg.icons[k], k).toBeUndefined(); });
  it("never shows one skill or Unique's picture for another", () => {
    const kind = new Map<string, string>([...items.map((i) => [`item:${i.id}`, i.kind] as const), ...skills.map((s) => [`skill:${s.id}`, "skill"] as const)]);
    const rows = Object.entries(reg.icons).flatMap(([key, i]) => (kind.has(key) ? [{ key, kind: kind.get(key)!, sha256: i.sha256 }] : []));
    expect([...wronglyShared(rows, rules.shared)]).toEqual([]);
  });
});
describe("wronglyShared", () => {
  const row = (key: string, kind = "unique") => ({ key, kind, sha256: "same" });
  it("rejects a repeated picture unless the entries are known to share it", () => {
    expect(wronglyShared([row("item:a"), row("item:b")], []).size).toBe(2);
    expect(wronglyShared([row("item:a"), row("item:b")], [["item:a", "item:b"]]).size).toBe(0);
    expect(wronglyShared([row("item:a"), row("item:b"), row("item:c")], [["item:a", "item:b"]]).size).toBe(3);
  });
  it("lets aspects of one type share their type icon", () => { expect(wronglyShared([row("item:a", "aspect"), row("item:b", "aspect")], []).size).toBe(0); });
});
it("does not guess an address for kinds without a real source", () => { expect(candidates({ key: "item:rune-yul", name: "Yul", gameId: "x", kind: "rune" })).toEqual([]); });
describe("byHandle", () => {
  const a = { sha256: "a" }, b = { sha256: "b" };
  const row = (key: string, handle: number) => ({ key, handle });
  it("corrects the odd one out and fills the gaps", () => {
    expect(byHandle([row("1", 7), row("2", 7), row("3", 7), row("4", 7), row("5", 8)], { "1": a, "2": a, "3": b, "5": b })).toEqual({ "1": a, "2": a, "3": a, "4": a, "5": b });
  });
  it("leaves a tie, or a picture another handle owns, without an icon", () => {
    expect(byHandle([row("1", 7), row("2", 7)], { "1": a, "2": b })).toEqual({});
    expect(byHandle([row("1", 7), row("2", 7), row("3", 8)], { "1": a, "2": a, "3": a })).toEqual({ "1": a, "2": a });
  });
});

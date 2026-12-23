import { describe, expect, it } from "vitest";
import items from "@data/generated/items.json";
import { sanitize } from "@/lib/client/store";
import { gameHash, slugify } from "@/lib/sources/d4data/text";

describe("game text", () => {
  it("leaves no raw markup or formulas in the published text", () => {
    for (const i of items as { id: string; power?: string; affixes: { text: string }[] }[]) for (const t of [i.power ?? "", ...i.affixes.map((a) => a.text)]) { const bare = t.replace(/<\/?[nk]>/g, ""); expect(bare, i.id).not.toMatch(/\{[/a-z]|SF_\d|Affix_Value|\|4/); }
  });
  it("hashes and slugs are stable", () => { expect(gameHash("abc")).toBe(gameHash("ABC")); expect(slugify("Ae'grom's Schism")).toBe("aegroms-schism"); });
});
describe("saved progress", () => {
  it("survives damaged input", () => {
    for (const bad of [null, 4, "x", { favorites: 3, plans: [{ id: 1 }], points: { a: "b" }, keys: { k: -4 } }]) { const t = sanitize(bad); expect(t.favorites.builds).toEqual([]); expect(t.plans).toEqual([]); expect(t.keys).toEqual({}); }
    expect(sanitize({ owned: ["a", "a", 3] }).owned).toEqual(["a"]);
  });
});

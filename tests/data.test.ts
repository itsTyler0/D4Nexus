import { describe, expect, it } from "vitest";
import changes from "../data/curated/changes.json";
import items from "../data/generated/items.json";
import { D4DataReader } from "@/lib/sources/d4data/extract";
import { renderGameText } from "@/lib/sources/d4data/text";

describe("item powers against the official patch notes", () => {
  const byId = new Map((items as { id: string; power?: string }[]).map((i) => [i.id, i]));
  const rolled = changes.filter((c) => c.entity === "item" && /\d+–\d+%? → \d/.test(c.detail));
  it("has notes to compare", () => expect(rolled.length).toBeGreaterThan(15));
  it.each(rolled.map((c) => [c.entityId, c.detail]))("%s shows the new roll of %s", (id, detail) => {
    const power = byId.get(id)?.power ?? "";
    for (const [, to] of detail.matchAll(/→ ([\d.]+–[\d.]+)/g)) expect(power).toContain(to);
  });
});
describe("legendary scaling by slot", () => {
  it.each([["Amulet", 1.5], ["Two-Handed Sword", 2], ["Crossbow", 2], ["Hand Crossbow", 1], ["Sword", 1], ["Helm", 1]])("%s × %s", (type, x) => expect(D4DataReader.slotScale(type)).toBe(x));
  it("applies a multiplier written after the format", () => expect(renderGameText("[X|%x|*100]", (t) => (t === "X" ? "0.6–0.7" : null))).toBe("<n>60–70%[x]</n>"));
});

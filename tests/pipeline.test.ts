import { describe, expect, it } from "vitest";
import { assembleDataset, checksum } from "@/lib/pipeline/build";
import { PermanentError, withRetry } from "@/lib/pipeline/runs";
import { applyOverrides, diffDatasets, validateDataset } from "@/lib/pipeline/validate";

const d = assembleDataset();
const copy = () => structuredClone(d);

describe("validation", () => {
  it("accepts the shipped data", () => expect(validateDataset(d, d)).toEqual({ errors: [], warnings: [] }));
  it("rejects an incomplete update", () => { const n = copy(); n.items = n.items.slice(0, 500); expect(validateDataset(n, d).errors.join()).toMatch(/incomplete update/); });
  it("rejects duplicates and broken links", () => {
    const n = copy();
    n.bosses.push(structuredClone(n.bosses[0]));
    n.drops[0].bossId = "nobody";
    const e = validateDataset(n, d).errors.join("\n");
    expect(e).toMatch(/duplicate record/);
    expect(e).toMatch(/unknown boss nobody/);
  });
  it("requires a citation for every drop", () => { const n = copy(); n.drops[0].citations = []; expect(validateDataset(n, d).errors.join()).toMatch(/no citation/); });
});
describe("change detection", () => {
  it("ignores key order and generation time", () => { const n = copy(); n.meta.generatedAt = "x"; n.items[0] = Object.fromEntries(Object.entries(n.items[0]).reverse()) as never; expect(checksum(n)).toBe(checksum(d)); expect(diffDatasets(d, n)).toEqual([]); });
  it("names the changed fields", () => { const n = copy(); n.items[3].name = "Renamed"; expect(diffDatasets(d, n)).toEqual([{ entity: "items", entityId: n.items[3].id, kind: "changed", fields: ["name"] }]); });
});
describe("corrections", () => {
  it("edits, creates, hides and reports missing targets", () => {
    const b = d.bosses[0], x = d.drops[0];
    const { dataset, missing } = applyOverrides(d, [
      { entity: "bosses", entityId: b.id, patch: { location: "Elsewhere" } },
      { entity: "drops", entityId: `${x.itemId}@${x.bossId}`, patch: { $delete: true } },
      { entity: "items", entityId: "nope", patch: { name: "No" } },
      { entity: "patches", entityId: "9.9.9", patch: { $create: true, id: "9.9.9", build: "1", releasedAt: "2027-01-01", season: 16, url: "https://example.com" } },
    ]);
    expect(dataset.bosses[0].location).toBe("Elsewhere");
    expect(dataset.drops.length).toBe(d.drops.length - 1);
    expect(dataset.patches.at(-1)).toMatchObject({ id: "9.9.9" });
    expect(dataset.patches.at(-1)).not.toHaveProperty("$create");
    expect(missing).toEqual(["items: nope"]);
    expect(d.bosses[0].location).not.toBe("Elsewhere");
  });
});
describe("retries", () => {
  it("retries a flaky source", async () => { let n = 0; expect(await withRetry(async () => { if (++n < 3) throw new Error("x"); return n; }, { baseMs: 1 })).toBe(3); });
  it("does not retry a refusal", async () => { let n = 0; await expect(withRetry(async () => { n++; throw new PermanentError("403"); }, { baseMs: 1 })).rejects.toThrow("403"); expect(n).toBe(1); });
});

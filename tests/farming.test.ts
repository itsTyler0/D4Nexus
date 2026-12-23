import { describe, expect, it } from "vitest";
import { acquisitionOf } from "@/lib/acquisition";
import { needsOf } from "@/lib/codex";
import { buildPlan, indexFarm, optimize, recommend, type OptimizerInput } from "@/lib/farming";
import { assembleDataset } from "@/lib/pipeline/build";

const d = assembleDataset();
const ix = indexFarm(d);

describe("recommendations", () => {
  it("only recommends confirmed bosses, or Belial's choice, for targeted items", () => {
    for (const i of d.items) {
      const p = recommend(ix, i.id);
      if (p.kind !== "targeted") continue;
      const ok = new Set(ix.byItem.get(i.id)!.filter((s) => s.confidence === "confirmed").map((s) => s.bossId));
      for (const r of p.recommendations) expect(ok.has(r.bossId) || r.bossId === "belial", `${i.id} → ${r.bossId}`).toBe(true);
    }
  });
  it("never recommends a boss for world drops, aspects or materials", () => {
    for (const i of d.items) if (["world", "crafted", "aspect", "activity", "unverified"].includes(acquisitionOf(ix, i))) expect(recommend(ix, i.id).recommendations, i.id).toEqual([]);
  });
  it("labels every recommendation as an estimate or a report", () => {
    for (const i of d.items) for (const r of recommend(ix, i.id).recommendations) expect(["estimated", "reported"]).toContain(r.basis);
  });
});

describe("build-to-farm plan", () => {
  const builds = d.builds.flatMap((b) => b.variants.filter((v) => v.gear.length).map((v) => ({ b, needs: needsOf(v, (id) => ix.item.get(id)?.kind).filter((n) => n.group === "unique").map((n) => ({ itemId: n.id, requirement: n.requirement })) })));
  it("places every missing item exactly once, at a boss that drops it", () => {
    expect(builds.length).toBeGreaterThan(20);
    for (const { b, needs } of builds) {
      const p = buildPlan(ix, needs, new Set(), b.classId);
      const placed = [...p.stops.flatMap((s) => s.itemIds), ...p.anyLair, ...p.unfarmable.map((u) => u.itemId)].sort();
      expect(placed, b.id).toEqual([...new Set(needs.map((n) => n.itemId))].sort());
      for (const s of p.stops) for (const id of s.itemIds) expect(ix.byItem.get(id)!.some((x) => x.bossId === s.bossId)).toBe(true);
    }
  });
  it("puts a boss that covers several items ahead of single-item bosses", () => {
    const rogue = builds.find((x) => x.b.id === "flurry-rogue-endgame")!;
    const [first, ...rest] = buildPlan(ix, rogue.needs, new Set(), "rogue").stops;
    expect(first.itemIds.length).toBeGreaterThan(1);
    expect(rest.every((s) => s.itemIds.length <= first.itemIds.length)).toBe(true);
  });
  it("drops owned items and ends empty when everything is owned", () => {
    const { b, needs } = builds[0];
    const one = buildPlan(ix, needs, new Set([needs[0].itemId]), b.classId);
    expect(JSON.stringify(one)).not.toContain(`"${needs[0].itemId}"`);
    expect(buildPlan(ix, needs, new Set(needs.map((n) => n.itemId)), b.classId)).toEqual({ stops: [], unfarmable: [], anyLair: [] });
  });
});

describe("Torment optimizer", () => {
  const input = (o: Partial<OptimizerInput>): OptimizerInput => ({ torments: d.torments.slice(0, 8).map((t) => ({ id: t.id, killSeconds: t.id === 1 ? 10 : t.id === 8 ? 200 : null })), betweenSeconds: 20, keys: null, keysPerRun: 1, hours: 2, goal: "any", ...o });
  it("prefers a fast low Torment when any copy will do", () => {
    const r = optimize(d.torments, input({}));
    expect(r.best!.tormentId).toBe(1);
    expect(r.best!.runs).toBe(240);
  });
  it("prefers higher quality when keys are the limit", () => {
    const r = optimize(d.torments, input({ keys: 5, goal: "mythic" }));
    expect(r.limitedBy).toBe("keys");
    expect(r.best!.runs).toBe(5);
    expect(r.best!.tormentId).toBe(8);
  });
  it("fills blank kill times between the known ones", () => {
    const r = optimize(d.torments, input({ torments: d.torments.slice(0, 8).map((t) => ({ id: t.id, killSeconds: ({ 1: 20, 4: 35, 8: 90 } as Record<number, number>)[t.id] ?? null })) }));
    const k = r.rows.map((x) => x.killSeconds);
    expect(k).toEqual([...k].sort((a, b) => a - b));
    expect(k[1]).toBeGreaterThanOrEqual(20);
    expect(k[1]).toBeLessThanOrEqual(35);
  });
  it("handles no kill times and no keys", () => {
    expect(optimize(d.torments, input({ torments: [{ id: 1, killSeconds: null }] })).best).toBeNull();
    expect(optimize(d.torments, input({ keys: 0 })).best).toBeNull();
  });
});

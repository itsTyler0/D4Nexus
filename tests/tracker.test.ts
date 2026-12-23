import { describe, expect, it } from "vitest";
import { checkPassword, hashPassword, weakPassword } from "@/lib/server/password";
import { EMPTY, isEmpty, merge, same, sanitize, type Tracker } from "@/lib/tracker";

const t = (p: Partial<Tracker>): Tracker => ({ ...EMPTY, ...p });
const plan = (id: string, runs: Record<string, number>) => ({ id, name: id, buildId: "b", variantId: "v", runs, createdAt: "" });

describe("merging progress", () => {
  it("keeps both sides on a first sign-in", () => {
    const m = merge(EMPTY, t({ owned: ["a"], keys: { k: 3 } }), t({ owned: ["b"], wishlist: ["w"], season: 15 }));
    expect(m.owned.sort()).toEqual(["a", "b"]);
    expect(m).toMatchObject({ wishlist: ["w"], keys: { k: 3 }, season: 15 });
  });
  it("does not bring back something removed on either device", () => {
    const base = t({ owned: ["a", "b", "c"] });
    expect(merge(base, t({ owned: ["b", "c", "new"] }), t({ owned: ["a", "b"] })).owned.sort()).toEqual(["b", "new"]);
  });
  it("adds runs counted on two devices", () => {
    const base = t({ plans: [plan("p", { duriel: 2 })] });
    expect(merge(base, t({ plans: [plan("p", { duriel: 5 })] }), t({ plans: [plan("p", { duriel: 3, varshan: 1 })] })).plans[0].runs).toEqual({ duriel: 6, varshan: 1 });
  });
  it("prefers the side that changed a value", () => {
    const base = t({ keys: { k: 1, j: 1 }, points: { x: [1] }, season: null });
    expect(merge(base, t({ keys: { k: 9, j: 1 }, points: { x: [1] } }), t({ keys: { k: 1, j: 7 }, points: { x: [2] }, season: 15 }))).toMatchObject({ keys: { k: 9, j: 7 }, points: { x: [2] }, season: 15 });
  });
  it("changes nothing when both sides already match", () => {
    const a = t({ owned: ["a"], plans: [plan("p", { x: 1 })], keys: { b: 1, a: 2 } });
    expect(same(merge(a, a, a), a)).toBe(true);
    expect(same({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(isEmpty(sanitize({}))).toBe(true);
  });
});

describe("account passwords", () => {
  it("accepts only the right password and salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("stay awhile and listen"), hashPassword("stay awhile and listen")]);
    expect(a).not.toBe(b);
    expect(a).not.toContain("awhile");
    expect(await checkPassword("stay awhile and listen", a)).toBe(true);
    expect(await checkPassword("Stay awhile and listen", a)).toBe(false);
    expect(await checkPassword("x", "damaged")).toBe(false);
  });
  it("refuses short, common and username passwords", () => {
    for (const p of ["short", "Password123", "aaaaaaaaaa", "Lilith_Fan"]) expect(weakPassword(p, "lilith_fan")).toBeTruthy();
    expect(weakPassword("a longer sentence", "lilith_fan")).toBeNull();
  });
});

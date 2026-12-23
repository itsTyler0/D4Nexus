import "server-only";
import { bestBoss, recommend, tormentAdvice } from "@/lib/farming";
import type { Item } from "@/lib/types";
import type { Loaded } from "./dataset";

export interface LootRow {
  id: string; name: string; type: string; slot: string; rarity: Item["rarity"]; kind: Item["kind"]; classes: string[];
  sources: { id: string; name: string; reported: boolean }[];
  /** How the item is obtained; `targeted` is the only kind a boss can be farmed for directly. */
  farm: "targeted" | "reported" | "general" | "iconic" | "none";
  boss: { id: string; name: string } | null; key: string; torment: string; note: string;
}
export function lootRows(l: Loaded): LootRow[] {
  return l.data.items.filter((i) => ["unique", "mythic", "charm", "seal"].includes(i.kind)).map((i): LootRow => {
    const p = recommend(l.ix, i.id);
    const b = l.ix.boss.get(bestBoss(p) ?? "");
    return {
      id: i.id, name: i.name, type: i.type, slot: i.slot, rarity: i.rarity, kind: i.kind, classes: i.classes, farm: p.kind,
      sources: (l.ix.byItem.get(i.id) ?? []).map((d) => ({ id: d.bossId, name: l.ix.boss.get(d.bossId)!.name, reported: d.confidence === "reported" })).sort((a, z) => +a.reported - +z.reported || a.name.localeCompare(z.name)),
      boss: b ? { id: b.id, name: b.name } : null,
      key: b ? b.materials.map((m) => `${m.qty} ${l.ix.material.get(m.materialId)!.name}`).join(" + ") : "",
      torment: b ? tormentAdvice(i).label : "", note: p.note,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

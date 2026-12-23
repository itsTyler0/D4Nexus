import { ROLE_LABEL, tormentAdvice, type FarmPlan } from "@/lib/farming";
import type { Item } from "@/lib/types";
import { Entity } from "./tooltip";

/** "Where to farm" block: one row per recommendation, with its reason. */
export function FarmPanel({ item, plan }: { item: Item; plan: FarmPlan }) {
  const seen = new Map<string, { roles: string[]; reason: string; basis: string }>();
  for (const r of plan.recommendations) {
    const p = seen.get(r.bossId);
    if (p) p.roles.push(ROLE_LABEL[r.role]);
    else seen.set(r.bossId, { roles: [ROLE_LABEL[r.role]], reason: r.reason, basis: r.basis });
  }
  const t = tormentAdvice(item);
  if (!seen.size) return <p className="panel p-4 text-ash">{plan.note}</p>;
  return (
    <div className="panel divide-y divide-line">
      {plan.note && <p className="px-4 py-3 text-ash">{plan.note}</p>}
      {[...seen].map(([id, r]) => <div key={id} className="grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[14rem_1fr]"><div><Entity type="boss" id={id} icon size={48} className="text-lg font-medium" /><p className="mt-1 text-sm text-r-unique">{r.roles.join(", ")}</p></div><p className="text-ash">{r.reason}</p></div>)}
      <div className="grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[14rem_1fr]"><p className="font-medium">Torment {t.label}</p><p className="text-ash">{t.why}</p></div>
      <p className="px-4 py-2.5 text-sm text-dust">Estimated from pool size, key cost and how easy keys are to get. Blizzard doesn&apos;t publish drop rates.</p>
    </div>
  );
}

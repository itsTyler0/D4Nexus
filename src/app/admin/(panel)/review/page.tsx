import { eq } from "drizzle-orm";
import { ActionButton } from "@/components/admin";
import { ChangeBadge, Out, Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { affectedBy } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";
import { resolveConflict, verifyChange } from "../../actions";
export default async function Page() {
  await requireAdmin();
  const l = await getDataset();
  const open = await getDb().select().from(s.conflicts).where(eq(s.conflicts.status, "open")).orderBy(s.conflicts.id);
  const cite = new Map(l.data.citations.map((c) => [c.id, c]));
  const name = (e: string, id: string) => (e === "item" ? l.ix.item.get(id)?.name : e === "skill" ? l.skill.get(id)?.name : l.ix.boss.get(id)?.name) ?? id;
  const flagged = l.data.builds.map((b) => [b, affectedBy(l, b)] as const).filter(([, c]) => c.length);
  return (
    <>
      <Section title={`Conflicting sources (${open.length})`}><ul className="grid gap-2 lg:grid-cols-2">{open.map((c) => <li key={c.id} className="panel p-4"><p className="font-medium">{c.question}</p>{c.claims.map((x) => <div key={x.bossId} className="mt-2"><p className="text-sm text-ash">{l.ix.boss.get(x.bossId)?.name}: {x.citations.map((k, i) => <span key={k}>{i > 0 && ", "}{cite.get(k) ? <Out href={cite.get(k)!.url}>{cite.get(k)!.name}</Out> : k}</span>)}</p><div className="mt-1.5 flex flex-wrap gap-2"><ActionButton action={resolveConflict} fields={{ id: c.id, pick: `confirm:${x.bossId}` }}>Confirm this source</ActionButton><ActionButton action={resolveConflict} fields={{ id: c.id, pick: `reject:${x.bossId}` }}>Remove it</ActionButton></div></div>)}<div className="mt-2"><ActionButton action={resolveConflict} fields={{ id: c.id, pick: "dismiss" }}>Leave as it is</ActionButton></div></li>)}{!open.length && <li className="panel p-4 text-ash">Nothing to settle.</li>}</ul></Section>
      <Section title="Balance changes"><p className="-mt-2 mb-3 text-ash">Compare each with the official notes before marking it checked. Until then it shows as unchecked.</p><ul className="panel divide-y divide-line">{l.data.changes.map((c) => { const key = `${c.patchId}:${c.entity}:${c.entityId}`; return <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2"><span className="min-w-44 font-medium">{name(c.entity, c.entityId)}</span><ChangeBadge {...c} /><span className="flex-1 text-sm text-ash">{c.detail}</span><ActionButton action={verifyChange} fields={c.verified ? { key, undo: "1" } : { key }}>{c.verified ? "Undo check" : "Mark checked"}</ActionButton></li>; })}</ul></Section>
      <Section title={`Builds touched by a patch (${flagged.length})`}><ul className="panel divide-y divide-line">{flagged.map(([b, c]) => <li key={b.id} className="px-4 py-2"><Out href={b.sourceUrl}>{b.name}</Out> <span className="text-sm text-ash">{c.map((x) => `${name(x.entity, x.entityId)} (${x.change})`).join(", ")}</span></li>)}</ul></Section>
    </>
  );
}

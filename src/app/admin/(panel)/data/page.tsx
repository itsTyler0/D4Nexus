import { desc, eq } from "drizzle-orm";
import { ActionButton, CorrectionEditor, ImportForm } from "@/components/admin";
import { Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { removeOverride } from "../../actions";
export default async function Page() {
  await requireAdmin();
  const list = await getDb().select().from(s.overrides).where(eq(s.overrides.active, true)).orderBy(desc(s.overrides.id));
  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <Section title="Correct a record"><p className="-mt-2 mb-3 text-ash">Items, bosses, builds, drops, seasons and patches. Corrections stay on top of every later sync until you remove them.</p><CorrectionEditor /></Section>
      <div className="space-y-8"><Section title="Import builds"><ImportForm /></Section>
        <Section title={`Active corrections (${list.length})`}><ul className="space-y-2">{list.map((o) => <li key={o.id} className="panel p-3"><div className="flex flex-wrap items-start justify-between gap-3"><p><span className="font-medium">{o.entity}: {o.entityId}</span><br /><span className="text-sm text-ash">{o.note || "No note"}</span></p><ActionButton action={removeOverride} fields={{ id: String(o.id) }}>Remove</ActionButton></div><details><summary className="text-sm text-r-unique">Show change</summary><pre className="mt-1 max-h-60 overflow-auto text-xs text-ash">{JSON.stringify(o.patch, null, 1)}</pre></details></li>)}{!list.length && <li className="panel p-4 text-ash">None.</li>}</ul></Section></div>
    </div>
  );
}

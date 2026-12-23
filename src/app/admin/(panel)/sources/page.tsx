import { ActionButton, ActionForm } from "@/components/admin";
import { Out, Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { BUILD_FEEDS } from "@/lib/sources";
import { saveSource, toggleSource } from "../../actions";
export default async function Page() {
  await requireAdmin();
  const list = await getDb().select().from(s.dataSources).orderBy(s.dataSources.name);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Section title="Data sources"><ul className="space-y-2">{list.map((x) => <li key={x.id} className="panel flex flex-wrap items-start gap-4 p-4"><div className="min-w-0 flex-1 basis-64"><p className="flex items-center gap-2"><Out href={x.url}>{x.name}</Out><span className="tag">{x.mode}</span></p><p className="mt-1 text-ash">{x.permission}</p></div><ActionButton action={toggleSource} fields={{ id: x.id, enabled: x.enabled ? "0" : "1" }}>{x.enabled ? "Turn off" : "Turn on"}</ActionButton></li>)}</ul></Section>
      <Section title="Add a source"><ActionForm action={saveSource} className="panel space-y-3 p-4"><label className="block text-sm text-ash">Id<input className="field mt-1" name="id" placeholder="my-source" required /></label><label className="block text-sm text-ash">Name<input className="field mt-1" name="name" required /></label><label className="block text-sm text-ash">Address<input className="field mt-1" name="url" type="url" placeholder="https://" required /></label><label className="block text-sm text-ash">How data gets in<select className="field mt-1" name="mode"><option value="manual">Manual import</option><option value="link">Links only</option></select></label><label className="block text-sm text-ash">What permission you have<textarea className="field mt-1 h-20" name="permission" required /></label><button className="btn btn-main">Add source</button></ActionForm><p className="mt-3 text-sm text-dust">Automatic feeds need an adapter in src/lib/sources. {BUILD_FEEDS.length ? `${BUILD_FEEDS.length} registered.` : "None is registered yet, because no build site has granted access."}</p></Section>
    </div>
  );
}

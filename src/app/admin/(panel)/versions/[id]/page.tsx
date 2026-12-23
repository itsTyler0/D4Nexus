import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const db = getDb();
  const [v] = await db.select({ label: s.datasetVersions.label, warnings: s.datasetVersions.warnings }).from(s.datasetVersions).where(eq(s.datasetVersions.id, id));
  if (!v) notFound();
  const log = await db.select().from(s.changeLog).where(eq(s.changeLog.versionId, id)).orderBy(asc(s.changeLog.entity), asc(s.changeLog.entityId)).limit(1000);
  return <><Section title={`Version ${id}: ${v.label}`}>{log.length ? <ul className="panel divide-y divide-line">{log.map((c) => <li key={c.id} className="flex flex-wrap gap-x-3 px-4 py-1.5"><span className={c.kind === "added" ? "text-ok" : c.kind === "removed" ? "text-[#f0a3a7]" : "text-r-magic"}>{c.kind}</span><span>{c.entity}: {c.entityId}</span><span className="text-ash">{c.fields.join(", ")}</span></li>)}</ul> : <p className="panel p-4 text-ash">This was the first version, so there is nothing to compare it with.</p>}</Section>{v.warnings.length > 0 && <Section title="Warnings"><ul className="panel list-disc py-3 pr-4 pl-8 text-ash">{v.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Section>}</>;
}

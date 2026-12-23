import { desc } from "drizzle-orm";
import Link from "next/link";
import { ActionButton } from "@/components/admin";
import { fmtDate, Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { publishVersion } from "../../actions";
export default async function Page() {
  await requireAdmin();
  const v = s.datasetVersions;
  const rows = await getDb().select({ id: v.id, label: v.label, status: v.status, source: v.source, summary: v.summary, warnings: v.warnings, createdAt: v.createdAt }).from(v).orderBy(desc(v.id)).limit(60);
  return <Section title="Dataset versions"><p className="-mt-2 mb-3 text-ash">Publishing an older version rolls the whole site back to it.</p><ul className="space-y-2">{rows.map((r) => <li key={r.id} className={`panel flex flex-wrap items-start gap-4 p-4 ${r.status === "published" ? "!border-[#4d6b46]" : ""}`}><div className="min-w-0 flex-1 basis-72"><p className="font-medium">Version {r.id}: {r.label} {r.status !== "archived" && <span className={`tag ${r.status === "published" ? "text-ok" : ""}`}>{r.status === "published" ? "Live" : "Draft"}</span>}</p><p className="text-sm text-ash">{fmtDate(r.createdAt.toISOString(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} UTC, from {r.source}</p><p className="num text-sm text-dust">{Object.entries(r.summary).map(([k, c]) => `${k}: +${c.added} ~${c.changed} -${c.removed}`).join(", ")}{r.warnings.length > 0 && `. ${r.warnings.length} warnings`}</p></div><Link className="btn" href={`/admin/versions/${r.id}`}>See changes</Link>{r.status !== "published" && <ActionButton action={publishVersion} fields={{ id: String(r.id) }}>{r.status === "draft" ? "Publish" : "Roll back to this"}</ActionButton>}</li>)}</ul></Section>;
}

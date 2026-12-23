import Link from "next/link";
import { desc, eq, isNotNull, and, isNull } from "drizzle-orm";
import { ActionButton } from "@/components/admin";
import { fmtDate, Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { mailReady } from "@/lib/news/digest";
import { currentAccount } from "@/lib/server/accounts";
import { requireAdmin } from "@/lib/server/auth";
import { Badge } from "@/components/player";
import { linkAccount, runSync, testEmail, unlinkAccount } from "../actions";

const dt = (d: Date | null) => (d ? `${fmtDate(d.toISOString(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} UTC` : "Never");
const TONE: Record<string, string> = { success: "text-ok", unchanged: "text-ash", running: "text-r-magic", rejected: "text-[#e5cfa3]", failed: "text-[#f0a3a7]" };
export default async function Page() {
  await requireAdmin();
  const db = getDb();
  const [me, admins, sources, runs, subs] = await Promise.all([currentAccount(), db.select({ id: s.accounts.id, username: s.accounts.username, owner: s.accounts.owner, admin: s.accounts.admin }).from(s.accounts).where(eq(s.accounts.admin, true)).orderBy(s.accounts.username), db.select().from(s.dataSources).orderBy(s.dataSources.id), db.select().from(s.syncRuns).orderBy(desc(s.syncRuns.id)).limit(40), db.$count(s.subscribers, and(isNotNull(s.subscribers.confirmedAt), isNull(s.subscribers.unsubscribedAt)))]);
  return (
    <>
      <Section title="Run now"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{([["news", "Check Blizzard news", "Reads the official feed and stores new articles."], ["rebuild", "Rebuild from data files", "Validates the data shipped with this deployment."], ["dispatch", "Check game data", "Starts the GitHub workflow that reads the latest patch."], ["digest", "Send due digests", mailReady() ? `${subs} confirmed subscribers.` : "Email isn't configured yet."]] as const).map(([job, t, d]) => <div key={job} className="panel p-4"><p className="mb-3 text-ash">{d}</p><ActionButton action={runSync} fields={{ job }} main={job === "news"}>{t}</ActionButton></div>)}</div></Section>
      <Section title="Accounts with admin access">
        <div className="panel space-y-3 p-4">
          {admins.map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-3"><span className="flex items-center gap-2"><span>{a.username}{a.id === me?.id && " (you)"}</span><Badge player={a} label /></span><ActionButton action={unlinkAccount} fields={{ id: a.id }}>Remove access</ActionButton></div>)}
          {!me ? <p className="text-ash">To open admin without the password, <Link className="link" href="/account">sign in to your player account</Link>, then come back here.</p>
            : !me.admin && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-ash">You&apos;re signed in as {me.username}. Anyone with that account&apos;s password would be able to change the whole site.</p><ActionButton action={linkAccount} fields={{}} main>{`Give ${me.username} admin access`}</ActionButton></div>}
        </div>
      </Section>
      <Section title="Email"><div className="panel p-4">{mailReady() ? <><p className="mb-3 text-ash">Password reset emails and news digests are on.</p><ActionButton action={testEmail} fields={{}}>Send me a test email</ActionButton></> : <p className="text-ash">Off. Players can&apos;t reset a forgotten password until <code>GMAIL_USER</code> and <code>GMAIL_APP_PASSWORD</code> are set in Vercel. README.md has the steps.</p>}</div></Section>
      <Section title="Sources"><div className="panel overflow-x-auto"><table className="w-full min-w-[40rem] text-left"><thead className="text-ash"><tr className="border-b border-line">{["Source", "How", "Every", "Last checked", "Last success"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead><tbody>{sources.map((x) => <tr key={x.id} className="border-b border-line/60 last:border-0"><td className="px-3 py-2">{x.name}{!x.enabled && <span className="tag ml-2">Off</span>}</td><td className="px-3 py-2 text-ash">{x.mode}</td><td className="num px-3 py-2 text-ash">{x.intervalMinutes ? (x.intervalMinutes >= 60 ? `${x.intervalMinutes / 60} h` : `${x.intervalMinutes} min`) : "By hand"}</td><td className="num px-3 py-2 text-ash">{dt(x.lastCheckedAt)}</td><td className="num px-3 py-2 text-ash">{dt(x.lastSuccessAt)}</td></tr>)}</tbody></table></div></Section>
      <Section title="Recent runs"><ul className="panel divide-y divide-line">{runs.map((r) => <li key={r.id} className="grid gap-x-4 px-4 py-2 md:grid-cols-[11rem_9rem_7rem_1fr]"><span className="num text-ash">{dt(r.startedAt)}</span><span>{r.sourceId}</span><span className={TONE[r.status]}>{r.status}{r.attempts > 1 && ` (${r.attempts} tries)`}</span><span className="min-w-0 break-words text-ash">{r.message}</span></li>)}{!runs.length && <li className="p-4 text-ash">No runs yet.</li>}</ul></Section>
    </>
  );
}

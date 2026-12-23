import { desc, eq, isNotNull, isNull } from "drizzle-orm";
import Link from "next/link";
import { ActionButton } from "@/components/admin";
import { Avatar, PlayerName } from "@/components/player";
import { Section } from "@/components/ui";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/server/auth";
import { toAuthor } from "@/lib/server/community";
import { stamp } from "@/lib/time";
import { blockAccount, clearPicture, moderate } from "../../actions";

const cut = (v: string) => (v.length > 280 ? `${v.slice(0, 280)}…` : v);
export default async function Page({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  await requireAdmin();
  const db = getDb(), name = String((await searchParams).user ?? "").trim();
  const [reports, blocked, goneT, goneR, found] = await Promise.all([
    db.select({ r: s.reports, thread: s.threads, reply: s.replies, by: s.accounts.username }).from(s.reports).leftJoin(s.threads, eq(s.threads.id, s.reports.threadId)).leftJoin(s.replies, eq(s.replies.id, s.reports.replyId)).innerJoin(s.accounts, eq(s.accounts.id, s.reports.reporterId)).where(isNull(s.reports.resolvedAt)).orderBy(s.reports.id).limit(50),
    db.select().from(s.accounts).where(isNotNull(s.accounts.blockedAt)).orderBy(desc(s.accounts.blockedAt)).limit(50),
    db.select().from(s.threads).where(isNotNull(s.threads.removedAt)).orderBy(desc(s.threads.removedAt)).limit(20),
    db.select().from(s.replies).where(isNotNull(s.replies.removedAt)).orderBy(desc(s.replies.removedAt)).limit(20),
    name ? db.select().from(s.accounts).where(eq(s.accounts.usernameKey, name.toLowerCase())) : [],
  ]);
  const removed = [...goneT.map((t) => ({ kind: "thread" as const, id: t.id, text: `${t.title}: ${t.body}`, at: t.removedAt! })), ...goneR.map((r) => ({ kind: "reply" as const, id: r.id, text: r.body, at: r.removedAt! }))].sort((a, b) => +b.at - +a.at).slice(0, 20);
  const person = (a: typeof s.accounts.$inferSelect) => (
    <div key={a.id} className="flex flex-wrap items-center gap-3 p-3"><Avatar player={toAuthor(a)} /><div className="mr-auto min-w-0"><PlayerName player={toAuthor(a)} label /><p className="text-sm text-dust">{a.blockedAt ? `Blocked ${stamp(a.blockedAt)}` : `Joined ${stamp(a.createdAt)}`}</p></div>
      {a.avatar && <ActionButton action={clearPicture} fields={{ id: a.id }}>Remove picture</ActionButton>}
      {!a.admin && (a.blockedAt ? <ActionButton action={blockAccount} fields={{ id: a.id, mode: "unblock" }}>Unblock</ActionButton> : <ActionButton action={blockAccount} fields={{ id: a.id, mode: "block" }}>Block from posting</ActionButton>)}
      {!a.admin && <ActionButton action={blockAccount} fields={{ id: a.id, mode: "wipe" }}>Block and hide all posts</ActionButton>}</div>
  );
  return (
    <>
      <Section title="Reports">
        <ul className="panel divide-y divide-line">
          {reports.map(({ r, thread, reply, by }) => { const kind = reply ? "reply" : "thread", post = reply ?? thread; return post && (
            <li key={r.id} className="space-y-2 p-4"><p><span className="text-ash">{by} reported a {kind}: </span>{r.reason}</p><blockquote className="border-l-2 border-steel pl-3 break-words whitespace-pre-wrap text-ash">{thread && !reply && <strong className="text-bone">{thread.title}{"\n"}</strong>}{cut(post.body)}</blockquote>
              <div className="flex flex-wrap items-start gap-2"><Link className="btn" href={`/community/thread/${reply?.threadId ?? post.id}`}>Open thread</Link><ActionButton main action={moderate} fields={{ kind, id: String(post.id), to: "remove" }}>{`Remove ${kind}`}</ActionButton><ActionButton action={moderate} fields={{ kind: "report", id: String(r.id), to: "dismiss" }}>Dismiss report</ActionButton></div></li>); })}
          {!reports.length && <li className="p-4 text-ash">No open reports.</li>}
        </ul>
      </Section>
      <Section title="Find an account"><form className="flex max-w-md gap-2"><input name="user" className="field" aria-label="Username" placeholder="Username" defaultValue={name} /><button className="btn">Find</button></form>{name && <div className="panel mt-3">{found.length ? found.map(person) : <p className="p-3 text-ash">No account has that username.</p>}</div>}</Section>
      <Section title="Blocked accounts"><div className="panel divide-y divide-line">{blocked.length ? blocked.map(person) : <p className="p-4 text-ash">Nobody is blocked.</p>}</div></Section>
      <Section title="Removed posts"><ul className="panel divide-y divide-line">{removed.map((p) => <li key={`${p.kind}${p.id}`} className="flex flex-wrap items-start justify-between gap-3 p-3"><p className="min-w-0 flex-1 break-words text-ash">{cut(p.text)}</p><ActionButton action={moderate} fields={{ kind: p.kind, id: String(p.id), to: "restore" }}>Put back</ActionButton></li>)}{!removed.length && <li className="p-4 text-ash">Nothing has been removed.</li>}</ul></Section>
    </>
  );
}

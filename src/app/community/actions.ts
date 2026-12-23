"use server";
import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LIMITS } from "@/config/community";
import { getDb, schema as s } from "@/db";
import { AccountError, limit, requireAccount } from "@/lib/server/accounts";
import { isAdmin } from "@/lib/server/auth";
import { findChannel, PER_PAGE } from "@/lib/server/community";

export type Said = { ok: boolean; message: string } | null;
const clean = (max: number, what: string) => z.string().transform((v) => v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/g, "").trim()).pipe(z.string().min(1, `Add ${what}.`).max(max, `Keep ${what} under ${max} characters.`));
const Title = clean(LIMITS.title, "a title"), Body = clean(LIMITS.body, "a message"), Id = z.coerce.number().int().positive().max(2_147_483_647);
const Target = z.object({ kind: z.enum(["thread", "reply"]), id: Id });

async function attempt(job: () => Promise<string>): Promise<Said> {
  let message: string;
  try { message = await job(); } catch (e) {
    if (e instanceof AccountError) return { ok: false, message: e.message };
    if (e instanceof z.ZodError) return { ok: false, message: e.issues[0].message };
    console.error("[community]", e instanceof Error ? e.message : e);
    return { ok: false, message: "Something went wrong on our side. Try again in a moment." };
  }
  revalidatePath("/community", "layout");
  return { ok: true, message };
}
async function poster() {
  const a = await requireAccount();
  if (a.blockedAt) throw new AccountError("An admin has stopped this account from posting.", 403);
  return a;
}
async function openThread(id: number) {
  const [t] = await getDb().select().from(s.threads).where(and(eq(s.threads.id, id), isNull(s.threads.removedAt)));
  if (!t) throw new AccountError("That thread is no longer here.", 404);
  return t;
}
async function findPost(f: FormData) {
  const { kind, id } = Target.parse(Object.fromEntries(f));
  if (kind === "thread") return { kind, table: s.threads, post: await openThread(id) } as const;
  const [post] = await getDb().select().from(s.replies).where(and(eq(s.replies.id, id), isNull(s.replies.removedAt)));
  if (!post) throw new AccountError("That reply is no longer here.", 404);
  return { kind, table: s.replies, post } as const;
}

export async function startThread(_: Said, f: FormData): Promise<Said> {
  let id = 0;
  const r = await attempt(async () => {
    const a = await poster(), v = z.object({ channel: z.string(), title: Title, body: Body }).parse(Object.fromEntries(f));
    const c = await findChannel(v.channel);
    if (!c) throw new AccountError("Pick a channel first.");
    if (c.staff && !(await isAdmin())) throw new AccountError("Only admins can start threads in this channel.", 403);
    await limit("thread", a.id, 6, 60);
    [{ id }] = await getDb().insert(s.threads).values({ channel: c.id, title: v.title.replace(/\s+/g, " "), body: v.body, authorId: a.id }).returning({ id: s.threads.id });
    return "Posted.";
  });
  if (r?.ok) redirect(`/community/thread/${id}`);
  return r;
}
export async function sendReply(_: Said, f: FormData): Promise<Said> {
  let to = "";
  const r = await attempt(async () => {
    const a = await poster(), v = z.object({ thread: Id, body: Body }).parse(Object.fromEntries(f));
    const t = await openThread(v.thread);
    if (t.locked && !(await isAdmin())) throw new AccountError("This thread is locked.", 403);
    await limit("reply", a.id, 60, 60);
    const db = getDb();
    const [n] = await db.insert(s.replies).values({ threadId: t.id, body: v.body, authorId: a.id }).returning({ id: s.replies.id });
    await db.update(s.threads).set({ lastPostAt: new Date() }).where(eq(s.threads.id, t.id));
    const count = await db.$count(s.replies, and(eq(s.replies.threadId, t.id), isNull(s.replies.removedAt)));
    to = `/community/thread/${t.id}?page=${Math.max(1, Math.ceil(count / PER_PAGE))}#reply-${n.id}`;
    return "Posted.";
  });
  if (r?.ok) redirect(to);
  return r;
}
export async function editPost(_: Said, f: FormData): Promise<Said> {
  return attempt(async () => {
    const a = await poster(), body = Body.parse(f.get("body")), { table, post } = await findPost(f);
    if (post.authorId !== a.id) throw new AccountError("You can only edit your own posts.", 403);
    await limit("edit", a.id, 60, 60);
    await getDb().update(table).set({ body, editedAt: new Date() }).where(eq(table.id, post.id));
    return "Saved.";
  });
}
/** Authors delete their own posts for good. Admins hide a post, and can bring it back from the dashboard. */
export async function removePost(_: Said, f: FormData): Promise<Said> {
  let gone = "";
  const r = await attempt(async () => {
    const db = getDb(), { kind, table, post } = await findPost(f);
    const me = await requireAccount().catch(() => null);
    if (me && post.authorId === me.id) {
      if (kind === "thread" && !(await isAdmin()) && (await db.$count(s.replies, and(eq(s.replies.threadId, post.id), isNull(s.replies.removedAt), ne(s.replies.authorId, me.id))))) throw new AccountError("Other people have replied, so only an admin can remove this thread.", 403);
      await db.delete(table).where(eq(table.id, post.id));
    } else if (await isAdmin()) {
      await db.update(table).set({ removedAt: new Date() }).where(eq(table.id, post.id));
      await db.update(s.reports).set({ resolvedAt: new Date() }).where(eq(kind === "thread" ? s.reports.threadId : s.reports.replyId, post.id));
    } else throw new AccountError("You can only remove your own posts.", 403);
    if (kind === "thread") gone = `/community/${post.channel}`;
    return "Removed.";
  });
  if (r?.ok && gone) redirect(gone);
  return r;
}
export async function reportPost(_: Said, f: FormData): Promise<Said> {
  return attempt(async () => {
    const a = await poster(), reason = clean(LIMITS.reason, "a reason").parse(f.get("reason")), { kind, post } = await findPost(f);
    await limit("report", a.id, 20, 60);
    const on = kind === "thread" ? { threadId: post.id } : { replyId: post.id }, col = kind === "thread" ? s.reports.threadId : s.reports.replyId;
    const mine = await getDb().$count(s.reports, and(eq(col, post.id), eq(s.reports.reporterId, a.id), isNull(s.reports.resolvedAt)));
    if (!mine) await getDb().insert(s.reports).values({ ...on, reporterId: a.id, reason });
    return "Reported. An admin will take a look.";
  });
}
export async function setThread(_: Said, f: FormData): Promise<Said> {
  return attempt(async () => {
    if (!(await isAdmin())) throw new AccountError("Only admins can do that.", 403);
    const v = z.object({ id: Id, field: z.enum(["pinned", "locked"]), value: z.enum(["1", "0"]) }).parse(Object.fromEntries(f));
    await getDb().update(s.threads).set({ [v.field]: v.value === "1" }).where(eq(s.threads.id, v.id));
    return "Saved.";
  });
}

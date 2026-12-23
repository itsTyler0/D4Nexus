import "server-only";
import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { CHANNEL_GROUPS, classChannel, type Channel } from "@/config/community";
import type { Player } from "@/components/player";
import { getDb, schema as s } from "@/db";
import { avatarSrc } from "@/lib/avatar";
import { getDataset } from "./dataset";

export const PER_PAGE = 30;
export async function channelGroups() {
  const { data } = await getDataset();
  return CHANNEL_GROUPS.map((g) => ({ title: g.title, channels: g.classes ? [...data.classes.map(classChannel), ...g.channels] : g.channels }));
}
export async function findChannel(id: string): Promise<Channel | undefined> {
  return (await channelGroups()).flatMap((g) => g.channels).find((c) => c.id === id);
}

const author = { id: s.accounts.id, username: s.accounts.username, admin: s.accounts.admin, owner: s.accounts.owner, avatar: s.accounts.avatar, blockedAt: s.accounts.blockedAt };
export interface Author extends Player { id: string; blocked: boolean }
type Row = { [K in keyof typeof author]: (typeof s.accounts.$inferSelect)[K] };
export const toAuthor = (a: Row | null): Author | null => a && { id: a.id, username: a.username, admin: a.admin, owner: a.owner, blocked: !!a.blockedAt, src: avatarSrc(a.id, a.avatar) };

const replyCount = sql<number>`(select count(*)::int from ${s.replies} where ${s.replies.threadId} = ${s.threads.id} and ${s.replies.removedAt} is null)`;
export async function listThreads({ channel, q, page = 1 }: { channel?: string; q?: string; page?: number }) {
  const like = q && `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const where = and(isNull(s.threads.removedAt), channel ? eq(s.threads.channel, channel) : undefined, like ? or(ilike(s.threads.title, like), ilike(s.threads.body, like)) : undefined);
  const order: SQL[] = [...(channel && !q ? [desc(s.threads.pinned)] : []), desc(s.threads.lastPostAt)];
  const rows = await getDb().select({ id: s.threads.id, channel: s.threads.channel, title: s.threads.title, pinned: s.threads.pinned, locked: s.threads.locked, lastPostAt: s.threads.lastPostAt, replies: replyCount, author }).from(s.threads).leftJoin(s.accounts, eq(s.accounts.id, s.threads.authorId)).where(where).orderBy(...order).limit(PER_PAGE + 1).offset((page - 1) * PER_PAGE);
  return { threads: rows.slice(0, PER_PAGE).map((r) => ({ ...r, author: toAuthor(r.author) })), more: rows.length > PER_PAGE };
}
export type ThreadRow = Awaited<ReturnType<typeof listThreads>>["threads"][number];

export async function getThread(id: number) {
  const [r] = await getDb().select({ t: s.threads, author, replies: replyCount }).from(s.threads).leftJoin(s.accounts, eq(s.accounts.id, s.threads.authorId)).where(and(eq(s.threads.id, id), isNull(s.threads.removedAt)));
  return r ? { ...r.t, replies: r.replies, author: toAuthor(r.author) } : null;
}
export async function listReplies(threadId: number, page: number) {
  const rows = await getDb().select({ r: s.replies, author }).from(s.replies).leftJoin(s.accounts, eq(s.accounts.id, s.replies.authorId)).where(and(eq(s.replies.threadId, threadId), isNull(s.replies.removedAt))).orderBy(s.replies.id).limit(PER_PAGE).offset((page - 1) * PER_PAGE);
  return rows.map((x) => ({ ...x.r, author: toAuthor(x.author) }));
}

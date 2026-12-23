import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PageArt } from "@/components/background";
import { ChannelNav, Flags, PostBody, ReplyBox } from "@/components/community";
import { Avatar, PlayerName } from "@/components/player";
import { Pager, PlainText } from "@/components/thread-list";
import { PageHead } from "@/components/ui";
import { currentAccount } from "@/lib/server/accounts";
import { isAdmin } from "@/lib/server/auth";
import { channelGroups, getThread, listReplies, PER_PAGE, type Author } from "@/lib/server/community";
import { ago, stamp } from "@/lib/time";
import { pageNo } from "../../view";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> };
const load = cache(async (id: string) => (/^\d{1,9}$/.test(id) ? getThread(Number(id)) : null));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await load((await params).id);
  return t ? { title: t.title, description: t.body.slice(0, 150), alternates: { canonical: `/community/thread/${t.id}` } } : {};
}
export default async function Page({ params, searchParams }: P) {
  const t = await load((await params).id);
  if (!t) notFound();
  const page = pageNo((await searchParams).page);
  const [groups, me, admin, replies] = await Promise.all([channelGroups(), currentAccount(), isAdmin(), listReplies(t.id, page)]);
  const channel = groups.flatMap((g) => g.channels).find((c) => c.id === t.channel);
  const writer = !!me && !me.blockedAt;
  const can = (a: Author | null) => ({ edit: writer && a?.id === me.id, remove: admin || (!!me && a?.id === me.id), report: writer && a?.id !== me.id, admin });
  const post = (kind: "thread" | "reply", p: { id: number; body: string; author: Author | null; createdAt: Date; editedAt: Date | null }) => (
    <article id={`${kind}-${p.id}`} className="panel relative flex scroll-mt-32 gap-3 p-4 target:border-[#9a323b]">
      <Avatar player={p.author} size={44} />
      <div className="min-w-0 flex-1">
        <p className="mb-2 flex flex-wrap items-center gap-x-2 pr-10"><PlayerName player={p.author} label /><time className="text-sm text-dust" dateTime={p.createdAt.toISOString()} title={stamp(p.createdAt)}>{ago(p.createdAt)}</time>{p.editedAt && <span className="text-sm text-dust" title={stamp(p.editedAt)}>edited</span>}{admin && p.author?.blocked && <span className="tag">Blocked</span>}{admin && p.author && <Link className="link text-sm" href={`/admin/community?user=${encodeURIComponent(p.author.username)}`}>Manage</Link>}</p>
        <PostBody kind={kind} id={p.id} body={p.body} can={can(p.author)} pinned={t.pinned} locked={t.locked}><div className="break-words whitespace-pre-wrap"><PlainText text={p.body} /></div></PostBody>
      </div>
    </article>
  );
  return (
    <>
      <PageHead art={<PageArt page="community" />} title="Community" />
      <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ChannelNav groups={groups} current={t.channel} />
        <div className="min-w-0 space-y-3">
          <div><Link className="link" href={`/community/${t.channel}`}>{channel?.name ?? "Back"}</Link><h2 className="flex items-center gap-2 text-3xl"><Flags pinned={t.pinned} locked={t.locked} /><span className="min-w-0 break-words">{t.title}</span></h2></div>
          {page === 1 && post("thread", t)}
          <h3 className="pt-2 text-xl">{t.replies === 1 ? "1 reply" : `${t.replies} replies`}</h3>
          {replies.map((r) => <div key={r.id}>{post("reply", r)}</div>)}
          <Pager page={page} more={t.replies > page * PER_PAGE} href={(p) => `/community/thread/${t.id}?page=${p}`} />
          {t.locked && !admin ? <p className="text-ash">This thread is locked, so it takes no new replies.</p> : writer ? <ReplyBox thread={t.id} /> : me ? <p className="text-ash">An admin has stopped this account from posting.</p> : <p className="text-ash"><Link className="link" href="/account">Sign in or create an account</Link> to reply.</p>}
        </div>
      </div>
    </>
  );
}

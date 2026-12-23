import Link from "next/link";
import { PageArt } from "@/components/background";
import { ChannelMark, ChannelNav, NewThread } from "@/components/community";
import { Pager, ThreadList } from "@/components/thread-list";
import { Empty, PageHead } from "@/components/ui";
import type { Channel } from "@/config/community";
import { currentAccount } from "@/lib/server/accounts";
import { isAdmin } from "@/lib/server/auth";
import { channelGroups, listThreads } from "@/lib/server/community";

export type Search = Promise<{ q?: string | string[]; page?: string | string[] }>;
export const pageNo = (v: unknown) => Math.min(1000, Math.max(1, Math.trunc(Number(v)) || 1));

export async function ChannelView({ channel, search }: { channel?: Channel; search: Search }) {
  const sp = await search, q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80), page = pageNo(sp.page);
  const [groups, me, admin, list] = await Promise.all([channelGroups(), currentAccount(), isAdmin(), listThreads({ channel: channel?.id, q, page })]);
  const base = channel ? `/community/${channel.id}` : "/community";
  const mayPost = channel && me && !me.blockedAt && (!channel.staff || admin);
  return (
    <>
      <PageHead art={<PageArt page="community" />} title="Community">Trade, find a group and share builds with other players. Be kind, no real-money sales, and never share a password.</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ChannelNav groups={groups} current={channel?.id} />
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><h2 className="flex items-center gap-2 text-3xl">{channel && <ChannelMark channel={channel} size={30} />}{channel?.name ?? "Latest threads"}</h2><p className="text-ash">{channel?.about ?? "New activity across every channel. Pick a channel to start a thread."}</p></div>
            <form role="search" action={base} className="flex w-full gap-2 sm:w-auto"><input type="search" name="q" defaultValue={q} maxLength={80} className="field sm:!w-56" aria-label={`Search ${channel?.name ?? "all channels"}`} placeholder="Search threads" /><button className="btn">Search</button></form>
          </div>
          {channel && (mayPost ? <NewThread channel={channel} /> : !me ? <p className="text-ash"><Link className="link" href="/account">Sign in or create an account</Link> to post.</p> : me.blockedAt ? <p className="text-ash">An admin has stopped this account from posting.</p> : null)}
          {list.threads.length ? <ThreadList threads={list.threads} channels={groups.flatMap((g) => g.channels)} showChannel={!channel} /> : q ? <Empty title="No threads match">Try fewer or different words.</Empty> : page > 1 ? <Empty title="No more threads" /> : <Empty title="No threads yet">{channel ? (mayPost ? "Start the first one." : "Nothing has been posted in this channel.") : "Pick a channel and start the first one."}</Empty>}
          <Pager page={page} more={list.more} href={(p) => `${base}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
        </div>
      </div>
    </>
  );
}

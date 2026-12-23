import { MessageSquare } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Channel } from "@/config/community";
import type { ThreadRow } from "@/lib/server/community";
import { ago, stamp } from "@/lib/time";
import { Flags } from "./community";
import { Avatar, PlayerName } from "./player";

export function ThreadList({ threads, channels, showChannel }: { threads: ThreadRow[]; channels: Channel[]; showChannel?: boolean }) {
  return (
    <ul className="panel divide-y divide-line">
      {threads.map((t) => (
        <li key={t.id} className="relative flex items-center gap-3 px-3 py-2.5 hover:bg-raised/70">
          <Avatar player={t.author} size={38} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-lg leading-snug"><Flags pinned={t.pinned} locked={t.locked} /><Link prefetch={false} href={`/community/thread/${t.id}`} className="min-w-0 truncate font-semibold after:absolute after:inset-0">{t.title}</Link></p>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-ash"><PlayerName player={t.author} />{showChannel && <span>in {channels.find((c) => c.id === t.channel)?.name ?? t.channel}</span>}<time dateTime={t.lastPostAt.toISOString()} title={stamp(t.lastPostAt)}>{ago(t.lastPostAt)}</time></p>
          </div>
          <span className="num flex shrink-0 items-center gap-1.5 text-ash"><MessageSquare aria-hidden className="size-4" />{t.replies}<span className="sr-only"> replies</span></span>
        </li>
      ))}
    </ul>
  );
}
export function Pager({ page, more, href }: { page: number; more: boolean; href: (p: number) => string }) {
  if (page === 1 && !more) return null;
  return <nav aria-label="Pages" className="flex items-center justify-between gap-3">{page > 1 ? <Link className="btn" href={href(page - 1)}>Previous</Link> : <span />}<span className="num text-ash">Page {page}</span>{more ? <Link className="btn" href={href(page + 1)}>Next</Link> : <span />}</nav>;
}
/** Plain text with web links made clickable. Nothing a player types is ever treated as HTML. */
export function PlainText({ text }: { text: string }): ReactNode {
  return text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g).map((part, i) => (i % 2 ? <a key={i} className="link break-all" href={part} target="_blank" rel="noopener noreferrer nofollow ugc">{part}</a> : part));
}

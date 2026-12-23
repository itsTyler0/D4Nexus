"use client";
import { Ellipsis, Hash, Lock, MessageSquare, Pin } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useState, type ReactNode } from "react";
import { editPost, removePost, reportPost, sendReply, setThread, startThread, type Said } from "@/app/community/actions";
import { LIMITS, type Channel } from "@/config/community";
import { ClassEmblem } from "./icons";

type Act = (p: Said, f: FormData) => Promise<Said>;
function Note({ r }: { r: Said }) { return <p role={r && !r.ok ? "alert" : "status"} className={r ? (r.ok ? "text-bone" : "text-[#f0939b]") : "sr-only"}>{r?.message}</p>; }
const Hidden = (p: Record<string, string | number>) => <>{Object.entries(p).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;

export function ChannelMark({ channel, size = 22 }: { channel: Channel; size?: number }) {
  return channel.classId ? <ClassEmblem id={channel.classId} name={channel.name} size={size} /> : <span aria-hidden className="grid shrink-0 place-items-center text-dust" style={{ width: size }}><Hash className="size-4" /></span>;
}
/** A list beside the threads on wide screens, a drop-down of links on small ones. */
export function ChannelNav({ groups, current }: { groups: { title: string; channels: Channel[] }[]; current?: string }) {
  const list = (
    <div className="space-y-4">
      <Row href="/community" on={!current}><span aria-hidden className="grid w-[22px] shrink-0 place-items-center text-dust"><MessageSquare className="size-4" /></span>Latest threads</Row>
      {groups.map((g) => <section key={g.title}><h2 className="mb-1 px-2 text-lg text-ash">{g.title}</h2><ul>{g.channels.map((c) => <li key={c.id}><Row href={`/community/${c.id}`} on={current === c.id}><ChannelMark channel={c} />{c.name}</Row></li>)}</ul></section>)}
    </div>
  );
  const name = groups.flatMap((g) => g.channels).find((c) => c.id === current)?.name ?? "Latest threads";
  return (
    <nav aria-label="Channels">
      <details key={current ?? ""} className="panel p-2 lg:hidden"><summary className="cursor-pointer px-2 py-1.5"><span className="text-ash">Channel: </span>{name}</summary><div className="mt-2">{list}</div></details>
      <div className="panel p-2.5 max-lg:hidden">{list}</div>
    </nav>
  );
}
const Row = ({ href, on, children }: { href: string; on: boolean; children: ReactNode }) => <Link href={href} prefetch={false} aria-current={on ? "page" : undefined} className={`flex items-center gap-2 rounded-[2px] border-l-2 px-2 py-1.5 ${on ? "border-[#c9414c] bg-[#2a1519] text-white" : "border-transparent text-ash hover:bg-raised hover:text-bone"}`}>{children}</Link>;

export function NewThread({ channel }: { channel: Channel }) {
  const [open, setOpen] = useState(false);
  const [r, run, busy] = useActionState(startThread, null);
  // Typed text must survive a refusal, so the fields are controlled.
  const [title, setTitle] = useState(""), [body, setBody] = useState("");
  if (!open) return <button className="btn btn-main" onClick={() => setOpen(true)}>Start a thread</button>;
  return (
    <form action={run} className="panel w-full space-y-3 p-4">
      <h2 className="text-2xl">New thread in {channel.name}</h2>
      <Hidden channel={channel.id} />
      <label className="block text-sm text-ash">Title<input name="title" className="field mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={LIMITS.title} autoFocus /></label>
      <label className="block text-sm text-ash">Message<textarea name="body" className="field mt-1 min-h-36" value={body} onChange={(e) => setBody(e.target.value)} required maxLength={LIMITS.body} /></label>
      <div className="flex gap-2"><button className="btn btn-main" disabled={busy}>{busy ? "Posting" : "Post thread"}</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
      <Note r={r} />
    </form>
  );
}
export function ReplyBox({ thread }: { thread: number }) {
  const [body, setBody] = useState("");
  const [r, run, busy] = useActionState(async (p: Said, f: FormData) => { const x = await sendReply(p, f); if (!x || x.ok) setBody(""); return x; }, null);
  return (
    <form action={run} className="panel space-y-3 p-4">
      <Hidden thread={thread} />
      <label className="block text-ash">Your reply<textarea name="body" className="field mt-1 min-h-28" value={body} onChange={(e) => setBody(e.target.value)} required maxLength={LIMITS.body} /></label>
      <button className="btn btn-main" disabled={busy}>{busy ? "Posting" : "Post reply"}</button>
      <Note r={r} />
    </form>
  );
}

export interface Can { edit: boolean; remove: boolean; report: boolean; admin: boolean }
/** A post's text with its menu. The menu shows only what this reader may do; the server checks again. */
export function PostBody({ kind, id, body, can, pinned, locked, children }: { kind: "thread" | "reply"; id: number; body: string; can: Can; pinned?: boolean; locked?: boolean; children: ReactNode }) {
  const [mode, setMode] = useState<"" | "edit" | "report" | "remove">("");
  const menu = useId();
  const [open, setOpen] = useState(false);
  const pick = (m: typeof mode) => { setMode(m); setOpen(false); };
  const target = { kind, id }, close = () => setMode("");
  return (
    <>
      {(can.edit || can.remove || can.report || can.admin) && (
        <div className="absolute top-2.5 right-2.5" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
          <button type="button" className="btn !min-h-8 !px-1.5" aria-label="Post options" aria-expanded={open} aria-controls={menu} onClick={() => setOpen(!open)}><Ellipsis aria-hidden className="size-4" /></button>
          <div id={menu} hidden={!open} className="panel absolute right-0 z-20 mt-1 w-40 !bg-raised p-1 shadow-[0_12px_30px_#000c]">
            {can.edit && <Pick onClick={() => pick("edit")}>Edit</Pick>}
            {can.report && <Pick onClick={() => pick("report")}>Report</Pick>}
            {can.admin && kind === "thread" && <><Toggle done={() => setOpen(false)} id={id} field="pinned" on={!!pinned} words={["Pin", "Unpin"]} /><Toggle done={() => setOpen(false)} id={id} field="locked" on={!!locked} words={["Lock", "Unlock"]} /></>}
            {can.remove && <Pick onClick={() => pick("remove")}>Remove</Pick>}
          </div>
        </div>
      )}
      {mode === "edit" ? <Small action={editPost} target={target} button="Save" close={close}><textarea name="body" aria-label="Message" className="field min-h-32" defaultValue={body} required maxLength={LIMITS.body} autoFocus /></Small> : children}
      {mode === "report" && <Small action={reportPost} target={target} button="Send report" close={close} stay><label className="block text-sm text-ash">What&apos;s wrong with this post?<input name="reason" className="field mt-1" required maxLength={LIMITS.reason} autoFocus /></label></Small>}
      {mode === "remove" && <Small action={removePost} target={target} button={kind === "thread" ? "Remove thread" : "Remove reply"} close={close}><p className="text-ash">Remove this {kind}? {kind === "thread" && "Its replies go with it."}</p></Small>}
    </>
  );
}
const Pick = ({ onClick, children, type = "button" }: { onClick?: () => void; children: ReactNode; type?: "button" | "submit" }) => <button type={type} onClick={onClick} className="block w-full rounded-[2px] px-2.5 py-1.5 text-left hover:bg-[#2a1f25]">{children}</button>;
function Toggle({ id, field, on, words, done }: { done: () => void; id: number; field: "pinned" | "locked"; on: boolean; words: [string, string] }) {
  const [, run] = useActionState(setThread, null);
  return <form action={run} onSubmit={done}><Hidden id={id} field={field} value={on ? 0 : 1} /><Pick type="submit">{words[on ? 1 : 0]}</Pick></form>;
}
function Small({ action, target, button, close, stay, children }: { action: Act; target: Record<string, string | number>; button: string; close: () => void; stay?: boolean; children: ReactNode }) {
  const [r, run, busy] = useActionState(async (p: Said, f: FormData) => { const x = await action(p, f); if (x?.ok && !stay) close(); return x; }, null);
  if (r?.ok) return <div className="mt-3"><Note r={r} /></div>;
  // Submitting by hand keeps the typed text when the server refuses it.
  return <form action={run} className="mt-3 space-y-3 border-t border-line pt-3"><Hidden {...target} />{children}<div className="flex gap-2"><button className="btn btn-main" disabled={busy}>{busy ? "One moment" : button}</button><button type="button" className="btn" onClick={close}>Cancel</button></div><Note r={r} /></form>;
}
export const Flags = ({ pinned, locked }: { pinned: boolean; locked: boolean }) => <>{pinned && <span title="Pinned" className="text-r-unique"><Pin aria-hidden className="inline size-4" /><span className="sr-only">Pinned</span></span>}{locked && <span title="Locked" className="text-dust"><Lock aria-hidden className="inline size-4" /><span className="sr-only">Locked</span></span>}</>;

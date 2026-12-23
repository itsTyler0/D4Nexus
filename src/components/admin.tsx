"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { importBuilds, loadRecord, login, saveOverride, type Result } from "@/app/admin/actions";

type Act = (p: Result | null, f: FormData) => Promise<Result>;
function Say({ r }: { r: Result | null }) {
  return <div role="status" className={r ? "mt-2" : ""}>{r && <p className={r.ok ? "text-ok" : "text-[#f0a3a7]"}>{r.message}</p>}{r?.details?.length ? <ul className="mt-1 max-h-48 list-disc overflow-y-auto pl-5 text-sm text-ash">{r.details.map((d) => <li key={d}>{d}</li>)}</ul> : null}</div>;
}
export function ActionForm({ action, children, className }: { action: Act; children: ReactNode; className?: string }) {
  const [r, run, busy] = useActionState(action, null);
  return <form action={run} className={className} aria-busy={busy}><fieldset disabled={busy} className="contents">{children}</fieldset><Say r={r} /></form>;
}
export function ActionButton({ action, fields, children, main }: { action: Act; fields: Record<string, string>; children: ReactNode; main?: boolean }) {
  const [r, run, busy] = useActionState(action, null);
  return <form action={run}>{Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<button className={`btn ${main ? "btn-main" : ""}`} disabled={busy}>{busy ? "Working" : children}</button><Say r={r} /></form>;
}
export function AdminNav({ open, reports }: { open: number; reports: number }) {
  const p = usePathname();
  return <nav aria-label="Admin" className="flex flex-wrap gap-1.5">{[["/admin", "Sync"], ["/admin/versions", "Versions"], ["/admin/data", "Data"], ["/admin/review", `Review (${open})`], ["/admin/community", `Community (${reports})`], ["/admin/icons", "Icons"], ["/admin/news", "News"], ["/admin/sources", "Sources"]].map(([h, n]) => <Link key={h} href={h} className="chip" aria-current={(h === "/admin" ? p === h : p.startsWith(h)) ? "page" : undefined}>{n}</Link>)}</nav>;
}
export function LoginForm() {
  return <ActionForm action={login} className="mt-4 space-y-3"><label className="block text-ash">Password<input className="field mt-1" type="password" name="password" autoComplete="current-password" required autoFocus /></label><button className="btn btn-main w-full">Sign in</button></ActionForm>;
}
const TYPES = ["items", "bosses", "builds", "drops", "materials", "seasons", "patches", "classes", "changes"];
export function CorrectionEditor() {
  const [entity, setEntity] = useState("items");
  const [id, setId] = useState("");
  const [json, setJson] = useState("");
  const [near, setNear] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const load = (key: string) => start(async () => { const r = await loadRecord(entity, key.trim()); setNear(r.near); if (r.json) { setJson(r.json); setMsg("Loaded. Edit any field and save."); } else setMsg(r.near.length ? "No exact match. Did you mean one of these?" : "No record with that id."); });
  return (
    <ActionForm action={saveOverride} className="panel space-y-3 p-4">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr_auto]"><label className="text-sm text-ash">Record type<select name="entity" className="field mt-1" value={entity} onChange={(e) => { setEntity(e.target.value); setNear([]); }}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label><label className="text-sm text-ash">Record id<input name="entityId" className="field mt-1" value={id} onChange={(e) => setId(e.target.value)} placeholder={entity === "drops" ? "item-id@boss-id" : "shako"} required /></label><button type="button" className="btn self-end" disabled={busy || !id} onClick={() => load(id)}>Load</button></div>
      <p role="status" className="text-ash">{msg}</p>{near.length > 0 && <div className="flex flex-wrap gap-1.5">{near.map((n) => <button type="button" key={n} className="chip" onClick={() => { setId(n); load(n); }}>{n}</button>)}</div>}
      <label className="block text-sm text-ash">Record as JSON<textarea name="patch" className="field mt-1 h-72 font-mono text-sm" spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} /></label>
      <label className="block text-sm text-ash">Why, and the source<input name="note" className="field mt-1" /></label>
      <div className="flex flex-wrap items-center gap-3"><select name="mode" className="field !w-auto" aria-label="What to do"><option value="edit">Correct this record</option><option value="create">New record</option><option value="delete">Hide this record</option></select><button className="btn btn-main">Save and publish</button></div>
    </ActionForm>
  );
}
export function ImportForm() {
  return <ActionForm action={importBuilds} className="panel space-y-3 p-4"><p className="text-ash">Paste or upload builds in the site&apos;s JSON format. README.md has an example. Rows are validated, then published as one version you can roll back.</p><label className="block text-sm text-ash">JSON file<input type="file" name="file" accept=".json,application/json" className="field mt-1" /></label><label className="block text-sm text-ash">Or paste it<textarea name="json" className="field mt-1 h-32 font-mono text-sm" spellCheck={false} /></label><label className="block text-sm text-ash">Note<input name="note" className="field mt-1" /></label><label className="flex items-start gap-2"><input type="checkbox" name="permission" className="mt-1 size-4 accent-[#a32934]" />I have permission to publish this data, and the creator is credited in it.</label><button className="btn btn-main">Import builds</button></ActionForm>;
}

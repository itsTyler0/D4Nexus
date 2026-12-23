"use client";
import { useState } from "react";
const TOPICS = [["announcements", "Announcements"], ["patch", "Patch notes"], ["season", "Seasonal updates"], ["builds", "Major build changes"]];
export function Newsletter() {
  const [state, setState] = useState<{ ok?: boolean; msg: string; busy?: boolean }>({ msg: "" });
  return (
    <form className="panel space-y-3 p-4" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setState({ msg: "", busy: true });
      try {
        const r = await fetch("/api/newsletter/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: f.get("email"), frequency: f.get("frequency"), topics: f.getAll("topic"), website: f.get("website") }) });
        const d = await r.json();
        setState({ ok: r.ok, msg: d.message });
      } catch { setState({ ok: false, msg: "We couldn't reach the server. Try again in a moment." }); }
    }}>
      <h2 className="text-2xl">Email digest</h2><p className="text-ash">We send a confirmation link first. Every email has an unsubscribe link.</p>
      <label className="block text-sm text-ash">Email<input className="field mt-1" name="email" type="email" required autoComplete="email" /></label>
      <label className="block text-sm text-ash">How often<select className="field mt-1" name="frequency" defaultValue="weekly"><option value="instant">As it happens</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
      <fieldset><legend className="text-sm text-ash">Include</legend>{TOPICS.map(([k, n]) => <label key={k} className="flex items-center gap-2 py-0.5"><input type="checkbox" name="topic" value={k} defaultChecked className="size-4 accent-[#a32934]" />{n}</label>)}</fieldset>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
      <button className="btn btn-main w-full" disabled={state.busy}>{state.busy ? "Subscribing" : "Subscribe"}</button>
      <p role="status" className={state.ok ? "text-ok" : "text-[#e5cfa3]"}>{state.msg}</p>
    </form>
  );
}

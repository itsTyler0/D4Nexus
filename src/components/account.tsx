"use client";
import { CircleUserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { changeEmail, changePassword, choosePortrait, deleteAccount, forgot, refresh, resetPassword, signIn, signOut, signUp, uploadPicture, useAccount } from "@/lib/client/account";
import { portrait, portraitName, PORTRAITS } from "@/lib/avatar";
import { Avatar, Badge } from "./player";

export function AccountLink() {
  const { user, status } = useAccount();
  const label = user ? `Account: ${user.username}` : "Sign in";
  return <Link href="/account" prefetch={false} className="btn shrink-0 !px-2 sm:!px-3" aria-label={label}>{user ? <Avatar player={user} size={24} /> : <CircleUserRound aria-hidden className="size-4.5" />}<span className="max-w-32 truncate max-sm:hidden">{user?.username ?? (status === "expired" ? "Sign in again" : "Sign in")}</span>{user && <Badge player={user} />}</Link>;
}

function Field({ label, name, hint, ...rest }: { label: string; name: string; hint?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1 block text-sm text-ash">{label}</label><input id={id} name={name} className="field" aria-describedby={hint ? `${id}-h` : undefined} {...rest} />{hint && <p id={`${id}-h`} className="mt-1 text-sm text-dust">{hint}</p>}</div>;
}
type Go = (v: (name: string) => string) => Promise<string | null>;
function Form({ go, button, done, children, danger }: { go: Go; button: string; done?: string; children: ReactNode; danger?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  return (
    <form className="space-y-3.5" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget, data = new FormData(form);
      setBusy(true); setNote(null);
      const bad = await go((n) => String(data.get(n) ?? ""));
      setBusy(false);
      setNote(bad ? { bad: true, text: bad } : done ? { bad: false, text: done } : null);
      if (!bad) form.reset();
    }}>
      {children}
      <button className={`btn ${danger ? "" : "btn-main"}`} disabled={busy}>{busy ? "One moment" : button}</button>
      <p role={note?.bad ? "alert" : "status"} className={note ? (note.bad ? "text-[#f0939b]" : "text-bone") : "sr-only"}>{note?.text}</p>
    </form>
  );
}
const newPassword = { type: "password", autoComplete: "new-password", required: true, minLength: 8, maxLength: 200 } as const;
const nowPassword = { type: "password", autoComplete: "current-password", required: true, maxLength: 200 } as const;

export function AccountPanel() {
  const a = useAccount();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  // The page asks the server even if this browser has no record of an account.
  useEffect(() => { void refresh(); }, []);
  if (a.status === "loading") return <div className="panel max-w-md p-5 text-ash" role="status">Checking your account.</div>;
  if (a.status === "off") return <div className="panel max-w-md p-5 text-ash">Accounts aren&apos;t switched on for this site yet. Your progress is saved in this browser.</div>;
  if (a.status === "error") return <div className="panel max-w-md space-y-3 p-5 text-ash"><p>Accounts can&apos;t be reached right now. Your progress is still saved in this browser.</p><button className="btn" onClick={() => void refresh()}>Try again</button></div>;
  if (a.user) return <Signed />;
  return (
    <div className="panel max-w-md p-5">
      {mode !== "forgot" && <div className="mb-4 flex gap-2">{([["signin", "Sign in"], ["signup", "Create account"]] as const).map(([k, t]) => <button key={k} className="btn" aria-pressed={mode === k} onClick={() => setMode(k)}>{t}</button>)}</div>}
      {a.status === "expired" && mode === "signin" && <p className="mb-3 text-ash">You&apos;ve been signed out. Sign in again to keep saving to your account.</p>}
      {mode === "signin" && (
        <Form key="in" button="Sign in" go={(v) => signIn(v("login"), v("password"))}>
          <Field label="Username or email" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254} />
          <Field label="Password" name="password" {...nowPassword} />
          {a.resetByEmail && <button type="button" className="link text-sm" onClick={() => setMode("forgot")}>Forgot your password?</button>}
        </Form>
      )}
      {mode === "signup" && (
        <Form key="up" button="Create account" go={(v) => signUp(v("username"), v("password"), v("email"))}>
          <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_\-]+" title="Letters, numbers, _ or -" />
          <Field label="Password" name="password" hint="At least 8 characters." {...newPassword} />
          <Field label="Email (optional)" name="email" type="email" autoComplete="email" maxLength={254} hint={a.resetByEmail ? "Lets you sign in with it and reset a forgotten password." : "Lets you sign in with it. Password reset emails aren't available yet, so keep your password safe."} />
        </Form>
      )}
      {mode === "forgot" && (
        <><h2 className="mb-3 text-2xl">Reset your password</h2>
          <Form key="lost" button="Send reset link" done="If that email is on an account, a reset link is on its way. It works for one hour." go={(v) => forgot(v("email"))}><Field label="Email on your account" name="email" type="email" autoComplete="email" required maxLength={254} /></Form>
          <button className="link mt-3 text-sm" onClick={() => setMode("signin")}>Back to sign in</button></>
      )}
    </div>
  );
}

const SYNC = { saved: "Everything is saved to your account.", saving: "Saving your latest changes.", offline: "Not saved to your account yet. It will retry, and this browser has a copy.", full: "Your progress is too large to save to the account. Remove some old farming plans." };
function Signed() {
  const { user, sync, resetByEmail } = useAccount();
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="panel space-y-3 p-5">
        <div className="flex items-center gap-3"><Avatar player={user} size={64} /><div className="min-w-0"><h2 className="text-3xl break-all">{user.username}</h2><Badge player={user} label /></div></div>
        <p role="status" className="text-ash">{SYNC[sync]}</p>
        <p className="text-ash">Owned gear, favorites, wishlist, farming plans, keys and skill points follow you to any device you sign in on.</p>
        <div className="flex flex-wrap gap-2"><Link href="/favorites" className="btn btn-main">Your saved things</Link>
          {user.admin && <Link href="/admin" prefetch={false} className="btn">Open admin</Link>}
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); setBad(await signOut()); setBusy(false); }}>Sign out</button></div>
        <p className="text-sm text-dust">Signing out clears your progress from this browser. Your account keeps it.</p>
        {bad && <p role="alert" className="text-[#f0939b]">{bad}</p>}
      </section>
      <Picture />
      <section className="panel p-5">
        <h2 className="mb-3 text-2xl">Email</h2>
        <Form key={user.email ?? ""} button="Save email" done="Email saved." go={(v) => changeEmail(v("email"), v("current"))}>
          <Field label="Email (leave empty to remove it)" name="email" type="email" autoComplete="email" defaultValue={user.email ?? ""} maxLength={254} hint={resetByEmail ? "Used to sign in and to reset your password." : "Used to sign in. Password reset emails aren't available yet."} />
          <Field label="Current password" name="current" {...nowPassword} />
        </Form>
      </section>
      <section className="panel p-5">
        <h2 className="mb-3 text-2xl">Password</h2>
        <Form button="Change password" done="Password changed. Other devices have been signed out." go={(v) => changePassword(v("current"), v("password"))}>
          <Field label="Current password" name="current" {...nowPassword} />
          <Field label="New password" name="password" hint="At least 8 characters." {...newPassword} />
        </Form>
      </section>
      <section className="panel p-5">
        <details><summary className="cursor-pointer font-display text-2xl">Delete account</summary>
          <p className="my-3 text-ash">This removes your username, email and saved progress from the site for good. This browser keeps its copy of your progress. Anything you posted in the community stays, without your name.</p>
          <Form danger button="Delete my account" go={(v) => deleteAccount(v("current"))}><Field label="Current password" name="current" {...nowPassword} /></Form>
        </details>
      </section>
    </div>
  );
}

function Picture() {
  const { user } = useAccount();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const run = async (job: Promise<string | null>) => { setBusy(true); setNote(null); const bad = await job; setBusy(false); setNote(bad ? { bad: true, text: bad } : { bad: false, text: "Picture saved." }); };
  return (
    <section className="panel space-y-3 p-5" aria-busy={busy}>
      <h2 className="text-2xl">Profile picture</h2>
      <p className="text-ash">Shown next to your name in the community. Pick a portrait or upload your own.</p>
      <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-1">
        {PORTRAITS.map((k) => { const src = portrait(k)!.src; return <button key={k} type="button" disabled={busy} title={portraitName(k)} aria-label={portraitName(k)} aria-pressed={user?.src === src} className="rounded-full outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-r-unique" onClick={() => void run(choosePortrait(k))}><Avatar player={{ username: portraitName(k), src }} size={52} /></button>; })}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={`btn cursor-pointer focus-within:outline-2 ${busy ? "opacity-50" : ""}`}>{busy ? "One moment" : "Upload a picture"}<input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(uploadPicture(f)); }} /></label>
        {user?.src && <button className="btn" disabled={busy} onClick={() => void run(choosePortrait(null))}>Remove picture</button>}
      </div>
      <p role={note?.bad ? "alert" : "status"} className={note ? (note.bad ? "text-[#f0939b]" : "text-bone") : "sr-only"}>{note?.text}</p>
    </section>
  );
}

export function ResetPanel() {
  const [done, setDone] = useState(false);
  if (done) return <div className="panel max-w-md space-y-3 p-5"><p>Your password is changed and you&apos;re signed in.</p><Link className="btn btn-main" href="/account">Go to your account</Link></div>;
  return (
    <div className="panel max-w-md p-5">
      <Form button="Save new password" go={async (v) => { const token = location.hash.slice(1); const bad = token ? await resetPassword(token, v("password")) : "Open the link from your email again. This address is missing its code."; if (!bad) { history.replaceState(null, "", location.pathname); setDone(true); } return bad; }}>
        <Field label="New password" name="password" hint="At least 8 characters. Other devices will be signed out." {...newPassword} />
      </Form>
    </div>
  );
}

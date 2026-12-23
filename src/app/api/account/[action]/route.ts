import { after } from "next/server";
import { z } from "zod";
import { hasDatabase } from "@/db";
import { AccountError, changePassword, finishReset, removeAccount, requestReset, requireAccount, saveProgress, setEmail, setPicture, setPortrait, signIn, signOut, signUp } from "@/lib/server/accounts";
import { sanitize } from "@/lib/tracker";

const username = z.string("Enter a username.").trim().regex(/^[A-Za-z0-9_-]{3,20}$/, "Usernames are 3 to 20 letters, numbers, _ or -.");
const email = z.string("Enter a valid email address.").trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const noEmail = z.literal("").transform(() => null);
const password = z.string("Enter your password.").min(1, "Enter your password.").max(200, "Use 200 characters or fewer for the password.");
const MAX_BYTES = 600_000;

type Step = (body: unknown) => Promise<Response | void>;
const actions: Record<string, Step> = {
  async signup(b) { const v = z.object({ username, password, email: z.union([noEmail, email]).nullish() }).parse(b); await signUp(v.username, v.password, v.email ?? null); },
  async signin(b) { const v = z.object({ login: z.string("Enter your username or email.").trim().min(1, "Enter your username or email.").max(254), password }).parse(b); await signIn(v.login, v.password); },
  signout: () => signOut(),
  async email(b) { const v = z.object({ email: z.union([noEmail, email]), current: password }).parse(b); await setEmail(await requireAccount(), v.email, v.current); },
  async password(b) { const v = z.object({ current: password, password }).parse(b); await changePassword(await requireAccount(), v.current, v.password); },
  async delete(b) { const v = z.object({ current: password }).parse(b); await removeAccount(await requireAccount(), v.current); },
  async picture(b) {
    const v = z.union([z.object({ image: z.base64().max(500_000) }), z.object({ portrait: z.string().max(80).nullable() })], "That picture couldn't be read.").parse(b), a = await requireAccount();
    await ("image" in v ? setPicture(a, v.image) : setPortrait(a, v.portrait));
  },
  async forgot(b) { const send = await requestReset(z.object({ email }).parse(b).email); after(() => send().catch((e) => console.error("[account] reset email", e instanceof Error ? e.message : e))); },
  async reset(b) { const v = z.object({ token: z.string().max(100), password }).parse(b); await finishReset(v.token, v.password); },
  async progress(b) {
    const v = z.object({ data: z.record(z.string(), z.unknown()), revision: z.number().int().min(0) }).parse(b);
    const r = await saveProgress((await requireAccount()).id, sanitize(v.data), v.revision);
    return Response.json(r, { status: r.saved ? 200 : 409 });
  },
};

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const say = (message: string, status: number) => Response.json({ message }, { status });
  const { action } = await params;
  const run = Object.hasOwn(actions, action) ? actions[action] : undefined;
  if (!run) return say("Unknown action.", 404);
  if (!hasDatabase()) return say("Accounts aren't switched on for this site yet.", 503);
  // Browsers always say where a request came from. Other sites get no say in anyone's account.
  const site = req.headers.get("sec-fetch-site"), origin = req.headers.get("origin");
  if ((site && site !== "same-origin") || (origin && URL.parse(origin)?.host !== req.headers.get("host"))) return say("Open the site directly to do that.", 403);
  try {
    const text = await req.text();
    if (text.length > MAX_BYTES) return say("That's more saved progress than an account can hold.", 413);
    let body: unknown = {};
    try { body = text ? JSON.parse(text) : {}; } catch { return say("That request couldn't be read.", 400); }
    return (await run(body)) ?? Response.json({ ok: true });
  } catch (e) {
    if (e instanceof AccountError) return say(e.message, e.status);
    if (e instanceof z.ZodError) return say(firstMessage(e.issues), 400);
    console.error("[account]", action, e instanceof Error ? e.message : e);
    return say("Something went wrong on our side. Try again in a moment.", 500);
  }
}
/** Unions nest their messages one level down; the last branch is the real format. */
function firstMessage(issues: z.core.$ZodIssue[]): string {
  const i = issues[0];
  return i.code === "invalid_union" && i.errors.length ? firstMessage(i.errors[i.errors.length - 1]) : i.message;
}

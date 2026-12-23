import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { site } from "@/config/site";
import { getDb, schema as s } from "@/db";
import { mailBody, mailReady, sendMail } from "@/lib/mail";
import { PORTRAITS } from "@/lib/avatar";
import { EMPTY, sanitize, type Tracker } from "@/lib/tracker";
import { checkPassword, hashPassword, weakPassword } from "./password";

const COOKIE = "player_session";
const DAYS = 60;
const sha = (v: string) => createHash("sha256").update(v).digest("base64url");
const isEmail = (v: string) => v.includes("@");
export type Account = typeof s.accounts.$inferSelect;
/** An error whose message is meant for the player. */
export class AccountError extends Error { constructor(message: string, readonly status = 400) { super(message); } }

/** Counts one try and refuses once `max` is passed within the window. */
export async function limit(kind: string, who: string, max: number, minutes: number) {
  const db = getDb(), key = sha(`${kind}:${who}`), now = new Date(), reset = new Date(now.getTime() + minutes * 60_000);
  const [r] = await db.insert(s.authLimits).values({ key, count: 1, resetAt: reset }).onConflictDoUpdate({
    target: s.authLimits.key,
    set: { count: sql`case when ${s.authLimits.resetAt} < now() then 1 else ${s.authLimits.count} + 1 end`, resetAt: sql`case when ${s.authLimits.resetAt} < now() then excluded.reset_at else ${s.authLimits.resetAt} end` },
  }).returning({ count: s.authLimits.count });
  if (r.count > max) throw new AccountError("Too many tries. Wait a while and try again.", 429);
}
/** Names that would let a player pass for the people running the site. */
const RESERVED = /^(admin|administrator|moderator|mod|owner|dev|developer|staff|support|system|blizzard|d4nexus)[-_\d]*$/i;
const ip = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

async function startSession(accountId: string) {
  const db = getDb(), token = randomBytes(32).toString("base64url"), expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.insert(s.accountSessions).values({ tokenHash: sha(token), accountId, expiresAt });
  // Housekeeping rides along with sign-ins, which are rare.
  await Promise.all([s.accountSessions, s.accountResets].map((t) => db.delete(t).where(lt(t.expiresAt, new Date()))));
  await db.delete(s.authLimits).where(lt(s.authLimits.resetAt, new Date()));
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP_ADMIN, sameSite: "lax", path: "/", maxAge: DAYS * 86_400 });
}
const sessionHash = async () => { const t = (await cookies()).get(COOKIE)?.value; return t ? sha(t) : null; };

export async function currentAccount(): Promise<Account | null> {
  const hash = await sessionHash();
  if (!hash) return null;
  const [r] = await getDb().select({ a: s.accounts }).from(s.accountSessions).innerJoin(s.accounts, eq(s.accounts.id, s.accountSessions.accountId)).where(and(eq(s.accountSessions.tokenHash, hash), gt(s.accountSessions.expiresAt, new Date())));
  return r?.a ?? null;
}
export async function requireAccount() {
  const a = await currentAccount();
  if (!a) throw new AccountError("Sign in again to continue.", 401);
  return a;
}

async function taken(username: string | null, email: string | null, except?: string) {
  const db = getDb(), not = except ? ne(s.accounts.id, except) : undefined;
  if (username && (await db.select({ id: s.accounts.id }).from(s.accounts).where(and(eq(s.accounts.usernameKey, username.toLowerCase()), not))).length) return "That username is taken.";
  if (email && (await db.select({ id: s.accounts.id }).from(s.accounts).where(and(eq(s.accounts.email, email), not))).length) return "That email is already on an account.";
  return null;
}
export async function signUp(username: string, password: string, email: string | null) {
  await limit("signup", await ip(), 10, 60);
  if (RESERVED.test(username)) throw new AccountError("That username is reserved.", 409);
  const weak = weakPassword(password, username);
  if (weak) throw new AccountError(weak);
  const busy = await taken(username, email);
  if (busy) throw new AccountError(busy, 409);
  const [a] = await getDb().insert(s.accounts).values({ username, usernameKey: username.toLowerCase(), email, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning();
  if (!a) throw new AccountError((await taken(username, email)) ?? "That username is taken.", 409);
  await startSession(a.id);
}

let decoy: Promise<string> | undefined;
export async function signIn(login: string, password: string) {
  const who = login.trim().toLowerCase();
  await limit("signin-ip", await ip(), 30, 15);
  await limit("signin-name", who, 15, 15);
  const [a] = await getDb().select().from(s.accounts).where(eq(isEmail(who) ? s.accounts.email : s.accounts.usernameKey, who));
  // An unknown name costs the same time as a wrong password.
  const good = await checkPassword(password, a?.passwordHash ?? (await (decoy ??= hashPassword(randomBytes(12).toString("hex")))));
  if (!a || !good) throw new AccountError("That username or password isn't right.", 401);
  await getDb().delete(s.authLimits).where(eq(s.authLimits.key, sha(`signin-name:${who}`)));
  await startSession(a.id);
}
export async function signOut() {
  const hash = await sessionHash();
  if (hash) await getDb().delete(s.accountSessions).where(eq(s.accountSessions.tokenHash, hash));
  (await cookies()).delete(COOKIE);
}
async function confirmPassword(a: Account, password: string) {
  await limit("confirm", a.id, 15, 15);
  if (!(await checkPassword(password, a.passwordHash))) throw new AccountError("Your current password isn't right.", 403);
}
export async function setEmail(a: Account, email: string | null, password: string) {
  await confirmPassword(a, password);
  const busy = await taken(null, email, a.id);
  if (busy) throw new AccountError(busy, 409);
  await getDb().update(s.accounts).set({ email }).where(eq(s.accounts.id, a.id));
  // A link sent to the old address must stop working.
  await getDb().delete(s.accountResets).where(eq(s.accountResets.accountId, a.id));
}
async function storePassword(a: Account, password: string) {
  const weak = weakPassword(password, a.username);
  if (weak) throw new AccountError(weak);
  const passwordHash = await hashPassword(password);
  await getDb().transaction(async (tx) => {
    await tx.update(s.accounts).set({ passwordHash }).where(eq(s.accounts.id, a.id));
    await tx.delete(s.accountSessions).where(eq(s.accountSessions.accountId, a.id));
    await tx.delete(s.accountResets).where(eq(s.accountResets.accountId, a.id));
  });
  await startSession(a.id);
}
export async function changePassword(a: Account, current: string, next: string) {
  await confirmPassword(a, current);
  await storePassword(a, next);
}
export async function removeAccount(a: Account, password: string) {
  await confirmPassword(a, password);
  await getDb().delete(s.accounts).where(eq(s.accounts.id, a.id));
  (await cookies()).delete(COOKIE);
}

/** Returns the sending step, to run after the response so timing doesn't reveal whether the address is known. */
export async function requestReset(email: string) {
  if (!mailReady()) throw new AccountError("Password reset emails aren't switched on for this site yet.", 503);
  await limit("reset-ip", await ip(), 10, 60);
  await limit("reset-email", email, 3, 60);
  return async () => {
    const [a] = await getDb().select().from(s.accounts).where(eq(s.accounts.email, email));
    if (!a) return;
    const token = randomBytes(32).toString("base64url");
    await getDb().insert(s.accountResets).values({ tokenHash: sha(token), accountId: a.id, expiresAt: new Date(Date.now() + 3_600_000) });
    // The token sits after the #, so it never reaches a server log.
    await sendMail(email, `Reset your ${site.name} password`, mailBody(`<h1 style="font-size:22px">Reset your password</h1><p>Someone asked to reset the password for ${a.username}. <a style="color:#e0b860" href="${site.url}/account/reset#${token}">Choose a new password</a> within an hour. If this wasn't you, ignore this message.</p>`));
  };
}
export async function finishReset(token: string, password: string) {
  await limit("reset-use", await ip(), 20, 60);
  const [r] = await getDb().select({ a: s.accounts }).from(s.accountResets).innerJoin(s.accounts, eq(s.accounts.id, s.accountResets.accountId)).where(and(eq(s.accountResets.tokenHash, sha(token)), gt(s.accountResets.expiresAt, new Date())));
  if (!r) throw new AccountError("That link has expired or was already used. Ask for a new one.", 410);
  await storePassword(r.a, password);
}

/** Picks an official portrait, or none. */
export async function setPortrait(a: Account, key: string | null) {
  if (key && !PORTRAITS.includes(key)) throw new AccountError("That portrait isn't available.");
  await getDb().update(s.accounts).set({ avatar: key && `art:${key}` }).where(eq(s.accounts.id, a.id));
  await getDb().delete(s.accountPictures).where(eq(s.accountPictures.accountId, a.id));
}
/** Redraws the upload as a small WebP, which drops location data and anything else hidden in the file. */
export async function setPicture(a: Account, base64: string) {
  if (a.blockedAt) throw new AccountError("This account can't upload pictures.", 403);
  await limit("picture", a.id, 20, 60);
  const { default: sharp } = await import("sharp");
  const webp = await sharp(Buffer.from(base64, "base64"), { limitInputPixels: 16_000_000 }).rotate().resize(256, 256, { fit: "cover" }).webp({ quality: 82 }).toBuffer().catch(() => { throw new AccountError("That file isn't a picture we can read. Try a JPG, PNG or WebP."); });
  const hash = createHash("sha256").update(webp).digest("hex").slice(0, 12), row = { hash, webp: webp.toString("base64") };
  await getDb().insert(s.accountPictures).values({ accountId: a.id, ...row }).onConflictDoUpdate({ target: s.accountPictures.accountId, set: row });
  await getDb().update(s.accounts).set({ avatar: `up:${hash}` }).where(eq(s.accounts.id, a.id));
}

export interface Progress { data: Tracker; revision: number }
export async function loadProgress(id: string): Promise<Progress> {
  const [p] = await getDb().select().from(s.accountProgress).where(eq(s.accountProgress.accountId, id));
  return p ? { data: sanitize(p.data), revision: p.revision } : { data: EMPTY, revision: 0 };
}
/** Saves only on top of the revision the device last saw. Otherwise returns the newer copy to merge. */
export async function saveProgress(id: string, data: Tracker, revision: number): Promise<{ saved: true; revision: number } | ({ saved: false } & Progress)> {
  const db = getDb(), t = s.accountProgress;
  const rows = revision === 0
    ? await db.insert(t).values({ accountId: id, data }).onConflictDoNothing().returning({ revision: t.revision })
    : await db.update(t).set({ data, revision: revision + 1, updatedAt: new Date() }).where(and(eq(t.accountId, id), eq(t.revision, revision))).returning({ revision: t.revision });
  return rows[0] ? { saved: true, revision: rows[0].revision } : { saved: false, ...(await loadProgress(id)) };
}

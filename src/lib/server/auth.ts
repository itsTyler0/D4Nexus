import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/db";
import { currentAccount } from "./accounts";

const COOKIE = "admin_session";
const HOURS = 12;
const secret = () => process.env.ADMIN_SESSION_SECRET ?? "";
export const adminReady = () => (process.env.ADMIN_PASSWORD ?? "").length >= 12 && secret().length >= 32;

const mac = (v: string) => createHmac("sha256", secret()).update(v).digest();
/** Compares through a MAC so length and content leak nothing. */
export const safeEqual = (a: string, b: string) => {
  const k = secret() || "unset";
  const h = (v: string) => createHmac("sha256", k).update(v).digest();
  return timingSafeEqual(h(a), h(b));
};

const tries = new Map<string, { n: number; until: number }>();
/** Best effort per instance; put the site behind a WAF rule for more. */
export async function tooManyTries() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const now = Date.now();
  const t = tries.get(ip);
  if (!t || t.until < now) { tries.set(ip, { n: 1, until: now + 15 * 60_000 }); return false; }
  return ++t.n > 8;
}

export async function signIn(password: string) {
  if (!adminReady() || !safeEqual(password, process.env.ADMIN_PASSWORD!)) return false;
  const exp = String(Date.now() + HOURS * 3_600_000);
  (await cookies()).set(COOKIE, `${exp}.${mac(exp).toString("base64url")}`, { httpOnly: true, secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP_ADMIN, sameSite: "strict", path: "/", maxAge: HOURS * 3600 });
  return true;
}
export const signOut = async () => { (await cookies()).delete(COOKIE); };

async function hasPasswordSession() {
  if (!adminReady()) return false;
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig, "base64url");
  const b = mac(exp);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** The signed-in player account, if it has been given admin access. */
export async function adminAccount() {
  if (!hasDatabase()) return null;
  try { const a = await currentAccount(); return a?.admin ? a : null; } catch { return null; }
}
/** Either the admin password or a player account that was given access. */
export const isAdmin = async () => (await hasPasswordSession()) || !!(await adminAccount());
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Cron routes accept only the shared secret, in the header Vercel Cron and our workflow send. */
export function cronAllowed(req: Request) {
  const want = process.env.CRON_SECRET ?? "";
  return want.length >= 16 && safeEqual(req.headers.get("authorization") ?? "", `Bearer ${want}`);
}

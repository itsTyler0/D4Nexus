import { hasDatabase } from "@/db";
import { unsubscribe } from "@/lib/news/digest";
import { site } from "@/config/site";

const run = async (req: Request) => { const t = new URL(req.url).searchParams.get("token") ?? ""; return hasDatabase() && t.length > 20 && (await unsubscribe(t).catch(() => false)); };
/** Mail clients send this for one-click unsubscribe. */
export async function POST(req: Request) {
  const ok = await run(req);
  if ((req.headers.get("content-type") ?? "").includes("form") && req.headers.get("sec-fetch-mode") === "navigate") return Response.redirect(`${site.url}/newsletter?state=${ok ? "removed" : "invalid"}`, 303);
  return new Response(ok ? "Unsubscribed" : "Unknown link", { status: ok ? 200 : 404 });
}
/** The link in the email asks first, so mail scanners that open links don't unsubscribe people. */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("token") ?? "";
  return Response.redirect(`${site.url}/newsletter?state=ask&token=${encodeURIComponent(t)}`, 303);
}

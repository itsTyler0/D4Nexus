import { hasDatabase } from "@/db";
import { confirm } from "@/lib/news/digest";
import { site } from "@/config/site";
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("token") ?? "";
  const ok = hasDatabase() && t.length > 20 && (await confirm(t).catch(() => false));
  return Response.redirect(`${site.url}/newsletter?state=${ok ? "confirmed" : "invalid"}`, 303);
}

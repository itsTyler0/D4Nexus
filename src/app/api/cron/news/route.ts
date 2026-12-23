import { revalidatePath } from "next/cache";
import { hasDatabase } from "@/db";
import { sendDigests } from "@/lib/news/digest";
import { syncNews } from "@/lib/news/sync";
import { cronAllowed } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: Request) {
  if (!cronAllowed(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasDatabase()) return Response.json({ error: "DATABASE_URL is not set" }, { status: 503 });
  const news = await syncNews("schedule");
  if (news.status === "success") revalidatePath("/", "layout");
  const digest = await sendDigests();
  return Response.json({ news, digest }, { status: news.status === "failed" ? 502 : 200 });
}

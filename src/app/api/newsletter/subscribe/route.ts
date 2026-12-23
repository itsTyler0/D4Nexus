import { z } from "zod";
import { hasDatabase } from "@/db";
import { mailReady, subscribe, TOPICS } from "@/lib/news/digest";

const Body = z.object({ email: z.email().max(254).transform((v) => v.trim().toLowerCase()), frequency: z.enum(["instant", "daily", "weekly"]), topics: z.array(z.enum(TOPICS)).min(1), website: z.string().optional() });
const hits = new Map<string, { n: number; until: number }>();
const say = (message: string, status = 200) => Response.json({ message }, { status });

export async function POST(req: Request) {
  if (!hasDatabase() || !mailReady()) return say("Email digests aren't switched on for this site yet.", 503);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const h = hits.get(ip);
  if (h && h.until > Date.now() && ++h.n > 5) return say("Too many tries. Wait a few minutes.", 429);
  if (!h || h.until <= Date.now()) hits.set(ip, { n: 1, until: Date.now() + 600_000 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return say(body.error.issues.some((i) => i.path[0] === "topics") ? "Pick at least one topic." : "Enter a valid email address.", 400);
  // Same answer whether or not the address is known, so nobody can probe the list.
  const done = "Check your inbox for a link to confirm.";
  if (body.data.website) return say(done);
  try { await subscribe(body.data.email, body.data.frequency, body.data.topics); } catch (e) { console.error("[newsletter]", e instanceof Error ? e.message : e); return say("The confirmation email didn't send. Try again later.", 502); }
  return say(done);
}

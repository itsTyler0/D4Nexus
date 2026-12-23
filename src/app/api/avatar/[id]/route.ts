import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase, schema as s } from "@/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const none = new Response(null, { status: 404 });
  if (!id.success || !hasDatabase()) return none;
  const [p] = await getDb().select({ webp: s.accountPictures.webp }).from(s.accountPictures).where(eq(s.accountPictures.accountId, id.data));
  // An hour at most, so a picture an admin takes down doesn't linger.
  return p ? new Response(new Uint8Array(Buffer.from(p.webp, "base64")), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" } }) : none;
}

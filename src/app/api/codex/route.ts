import { toCodex } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";

export const dynamic = "force-static";
export const revalidate = 300;

export async function GET() {
  return Response.json(toCodex(await getDataset()), { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=86400" } });
}

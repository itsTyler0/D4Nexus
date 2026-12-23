import { getDataset, getTrees } from "@/lib/server/dataset";

export const revalidate = 300;
export async function generateStaticParams() { return (await getDataset()).data.classes.map((c) => ({ classId: c.id })); }
export async function GET(_: Request, { params }: { params: Promise<{ classId: string }> }) {
  const t = await getTrees((await params).classId);
  if (!t) return Response.json({ error: "Unknown class" }, { status: 404 });
  return Response.json(t, { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=86400" } });
}

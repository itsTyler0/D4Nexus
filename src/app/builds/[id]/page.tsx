import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuildView, type Lite } from "@/components/build-view";
import { SeasonGate } from "@/components/season-gate";
import { ACQUISITION, acquisitionOf } from "@/lib/acquisition";
import { needsOf } from "@/lib/codex";
import { affectedBy, beginner, byline } from "@/lib/server/cards";
import { getDataset, getMercenaries, getWarPlans } from "@/lib/server/dataset";
import { sourceName } from "@/lib/sources";

export const revalidate = 300;
export async function generateStaticParams() { return (await getDataset()).data.builds.map(({ id }) => ({ id })); }
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const { data } = await getDataset();
  const b = data.builds.find((x) => x.id === id);
  if (!b) return { title: "Build not found" };
  const cls = data.classes.find((c) => c.id === b.classId)!.name;
  return { title: `${b.name} (${cls}): gear and farming`, description: `${b.name}, a Season ${b.season} ${cls} ${b.phase} build by ${byline(b)}. Gear, skills and the bosses that drop what you're missing.`, alternates: { canonical: `/builds/${b.id}` } };
}

export default async function Page({ params }: P) {
  const { id } = await params;
  const l = await getDataset();
  const build = l.data.builds.find((x) => x.id === id);
  if (!build) notFound();
  const cls = l.data.classes.find((c) => c.id === build.classId)!;

  // Note references name things; resolve them once here so the page links by id.
  const byName = new Map<string, string>([...l.data.items.map((i) => [`item:${i.name}`, i.id] as const), ...l.data.skills.filter((s) => s.classId === build.classId).map((s) => [`skill:${s.name}`, s.id] as const)]);
  const link = (body: string) => body.replace(/\[\[(item|skill):([^\]|]+)\]\]/g, (_, kind: string, name: string) => { const hit = byName.get(`${kind}:${name}`); return hit ? `[[${kind}:${hit}|${name}]]` : name; });
  const resolved = { ...build, creator: byline(build), variants: build.variants.map((v) => ({ ...v, notes: v.notes.map((n) => ({ ...n, body: link(n.body) })) })) };

  const used = new Set(resolved.variants.flatMap((v) => [...v.gear.flatMap((g) => [g.itemId, g.aspectId, ...g.alternatives, ...g.sockets]), ...v.runes.flat(), ...v.sets.map((x) => x.id), ...v.notes.flatMap((n) => [...n.body.matchAll(/\[\[item:([^|]+)\|/g)].map((m) => m[1]))]));
  const items: Record<string, Lite> = {};
  const acq: Record<string, string> = {};
  for (const x of used) {
    const i = x ? l.ix.item.get(x) : undefined;
    if (!i) continue;
    items[i.id] = { id: i.id, name: i.name, rarity: i.rarity, kind: i.kind, slot: i.slot, type: i.type };
    acq[i.id] = ACQUISITION[acquisitionOf(l.ix, i)].label;
  }
  const skills = Object.fromEntries(resolved.variants.flatMap((v) => v.skills).map((s) => [s, l.skill.get(s)?.name ?? s]));
  const season = l.data.seasons.find((s) => s.id === build.season);
  const changes = affectedBy(l, build).map((c) => ({ ...c, name: l.ix.item.get(c.entityId)?.name ?? l.skill.get(c.entityId)?.name ?? c.entityId }));
  return (
    <SeasonGate current={l.data.meta.season} seasons={l.data.seasons}>
      <BuildView build={resolved} cls={cls} items={items} acq={acq} skills={skills} sourceName={sourceName(build.sourceId)} mercs={getMercenaries()} warPlans={getWarPlans()} changes={changes}
        needs={Object.fromEntries(resolved.variants.map((v) => [v.id, needsOf(v, (x) => l.ix.item.get(x)?.kind)]))} season={season ? `Season ${season.id}, ${season.name}` : `Season ${build.season}`} beginner={!!beginner(build)?.value} />
    </SeasonGate>
  );
}

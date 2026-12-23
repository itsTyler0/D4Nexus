import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuildRow } from "@/components/build-card";
import { ClassCrest } from "@/components/icons";
import { SeasonGate } from "@/components/season-gate";
import { GameText } from "@/components/text";
import { Entity } from "@/components/tooltip";
import { ChangeBadge, fmtDate, Section } from "@/components/ui";
import type { BuildCard } from "@/lib/codex";
import { buildCards } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";

export const revalidate = 300;
export async function generateStaticParams() { return (await getDataset()).data.classes.map(({ id }) => ({ id })); }
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const c = (await getDataset()).data.classes.find((x) => x.id === id);
  return c ? { title: `${c.name} builds, Uniques and skills`, description: `${c.name} meta, leveling, boss and speed builds for the current Diablo IV season, plus class-only Uniques and balance changes.`, alternates: { canonical: `/classes/${c.id}` } } : { title: "Class not found" };
}
const GROUPS: [string, string, (b: BuildCard) => boolean, string][] = [
  ["Meta builds", "S and A tier endgame", (b) => b.phase === "endgame" && (b.tier === "S" || b.tier === "A"), "/builds?class="],
  ["Leveling", "", (b) => b.phase === "leveling", "/leveling?class="],
  ["All endgame", "", (b) => b.phase === "endgame", "/builds?class="],
  ["Speed farming", "", (b) => b.activities.includes("speed"), "/builds?for=speed&class="],
  ["Boss killing", "", (b) => b.activities.includes("boss"), "/builds?for=boss&class="],
  ["Pushing", "", (b) => b.activities.includes("push"), "/builds?for=push&class="],
  ["Beginner friendly", "Our own rule: low gear needs, or a leveling build rated S or A", (b) => !!b.beginner?.value, "/builds?phase=all&beginner=yes&class="],
];
export default async function Page({ params }: P) {
  const { id } = await params;
  const l = await getDataset();
  const { data } = l;
  const c = data.classes.find((x) => x.id === id);
  if (!c) notFound();
  const cards = buildCards(l).filter((b) => b.classId === id);
  const items = data.items.filter((i) => ["unique", "mythic"].includes(i.kind) && i.classes.length === 1 && i.classes[0] === id);
  const skills = data.skills.filter((s) => s.classId === id);
  const mine = new Set([...skills.map((s) => `skill:${s.id}`), ...items.map((i) => `item:${i.id}`), `class:${id}`]);
  const changes = data.changes.filter((x) => mine.has(`${x.entity}:${x.entityId}`));
  const season = data.seasons.find((s) => s.current)!;
  const cats = [...new Set(skills.map((s) => s.category))];
  return (
    <>
      <header className="panel relative mb-6 overflow-hidden p-5 sm:p-7"><div aria-hidden className="absolute -top-10 right-4 opacity-20 max-sm:-right-10"><ClassCrest id={c.id} color={c.color} size={300} /></div><div className="relative max-w-2xl"><div className="flex items-center gap-4"><ClassCrest id={c.id} color={c.color} size={60} /><h1 className="text-5xl">{c.name}</h1></div><p className="mt-3 text-lg text-ash">{c.blurb}</p><p className="mt-1 text-ash">{c.resource && `Resource: ${c.resource}. `}Class mechanic: {c.mechanic}.{c.expansion && ` Requires ${c.expansion}.`}</p><p className="mt-3 text-ash">Season {season.id}, {season.name}, began {fmtDate(season.startsAt)}. Patch {data.meta.patch}.</p></div></header>
      <SeasonGate current={data.meta.season} seasons={data.seasons}><div className="space-y-8">
        {GROUPS.map(([title, sub, f, href]) => { const list = cards.filter(f); return <Section key={title} title={title} aside={list.length > 4 && <Link className="link" href={`${href}${id}`}>See all {list.length}</Link>}>{sub && <p className="-mt-2 mb-3 text-sm text-dust">{sub}</p>}{list.length ? <ul className="space-y-2">{list.slice(0, 4).map((b) => <BuildRow key={b.id} b={b} cls={c} />)}</ul> : <p className="panel p-4 text-ash">None listed by our sources yet.</p>}</Section>; })}
        <div className="grid gap-8 lg:grid-cols-2">
          <Section title="Class-only Uniques"><ul className="panel grid gap-x-3 gap-y-1.5 p-4 sm:grid-cols-2">{items.map((i) => <li key={i.id}><Entity type="item" id={i.id} name={i.name} rarity={i.rarity} slot={i.slot} icon /></li>)}</ul></Section>
          <Section title="Recent balance changes">{changes.length ? <ul className="panel divide-y divide-line">{changes.map((x, i) => <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">{x.entity !== "class" && <Entity type={x.entity} id={x.entityId} name={l.ix.item.get(x.entityId)?.name ?? l.skill.get(x.entityId)?.name} rarity="unique" />}<ChangeBadge {...x} /><span className="text-sm text-ash">{x.detail}</span></li>)}</ul> : <p className="panel p-4 text-ash">No tracked changes this season.</p>}</Section>
        </div>
        <Section title="Skills">{cats.map((cat) => <div key={cat} className="mb-4"><h3 className="mb-2 font-sans text-base font-medium text-ash">{cat}</h3><ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{skills.filter((s) => s.category === cat).map((s) => <li key={s.id} id={s.id} className="panel p-3 target:!border-[#c9414c]"><Entity type="skill" id={s.id} name={s.name} icon size={38} className="text-lg font-medium" /><p className="mt-1.5 text-sm text-ash"><GameText text={s.description} /></p></li>)}</ul></div>)}</Section>
      </div></SeasonGate>
    </>
  );
}

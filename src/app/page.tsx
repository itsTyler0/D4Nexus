import Link from "next/link";
import { BuildRow } from "@/components/build-card";
import { ClassCrest } from "@/components/icons";
import { NewsMeta } from "@/components/news-list";
import { QuickPlanner } from "@/components/quick-planner";
import { SeasonGate } from "@/components/season-gate";
import { Entity } from "@/components/tooltip";
import { fmtDate, Section } from "@/components/ui";
import { site } from "@/config/site";
import { poolSize } from "@/lib/farming";
import { buildCards } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";
import { getNews } from "@/lib/server/news";

export const revalidate = 300;

export default async function Home() {
  const l = await getDataset();
  const { data, ix } = l;
  const cards = buildCards(l);
  const season = data.seasons.find((s) => s.current)!;
  const { articles } = await getNews();
  const [lead, ...rest] = [...articles.filter((a) => a.major).slice(0, 1), ...articles.filter((a) => a !== articles.find((x) => x.major))];
  const cls = new Map(data.classes.map((c) => [c.id, c]));
  const top = cards.filter((b) => b.phase === "endgame" && b.detail === "guide" && b.tier === "S").slice(0, 5);
  const bosses = data.bosses.filter((b) => poolSize(ix, b.id) > 0).sort((a, b) => poolSize(ix, b.id) - poolSize(ix, a.id)).slice(0, 8);
  const ld = { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.url, description: site.description };
  return (
    <div className="space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="grid items-start gap-x-10 gap-y-8 lg:grid-rows-[auto_1fr] pt-2 lg:grid-cols-[minmax(0,1fr)_30rem] lg:pt-6">
        <div className="lg:pb-2"><h1 className="max-w-xl text-5xl sm:text-6xl">Pick a build. Know which boss to farm.</h1><p className="mt-4 max-w-xl text-lg text-ash">Choose your build, tick what you own, and get the bosses to run in order, with the keys to bring and the Torment that suits you.</p>
          <div className="mt-6 flex flex-wrap gap-2"><Link className="btn btn-main" href="/planner">Open the farming planner</Link><Link className="btn" href="/loot">Boss loot table</Link></div>
          <p className="mt-6 text-ash">Season {season.id}, {season.name}. Patch {data.meta.patch}, game data from {fmtDate(data.meta.gameDataDate)}.</p>
        </div>
        <div className="lg:row-span-2"><QuickPlanner classes={data.classes.map(({ id, name, color }) => ({ id, name, color }))} builds={cards.filter((b) => b.detail === "guide").map(({ id, name, classId, tier }) => ({ id, name, classId, tier }))} /></div>
        <Section title="Classes"><ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">{data.classes.map((c) => <li key={c.id}><Link href={`/classes/${c.id}`} className="panel flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:border-steel"><ClassCrest id={c.id} color={c.color} size={30} /><span className="min-w-0"><span className="block font-medium">{c.name}</span><span className="num block text-sm text-dust">{cards.filter((b) => b.classId === c.id).length} builds</span></span></Link></li>)}</ul></Section>
      </section>
      <SeasonGate current={data.meta.season} seasons={data.seasons}><div className="grid gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title="S tier builds" aside={<Link className="link" href="/builds">All meta builds</Link>}><ul className="space-y-2">{top.map((b) => <BuildRow key={b.id} b={b} cls={cls.get(b.classId)} />)}</ul></Section>
        <Section title="Bosses with the most Uniques" aside={<Link className="link" href="/bosses">All bosses</Link>}><ul className="panel divide-y divide-line">{bosses.map((b) => <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2"><Entity type="boss" id={b.id} name={b.name} icon size={32} className="font-medium" /><span className="num text-sm text-ash">{poolSize(ix, b.id)} Uniques</span></li>)}</ul></Section>
      </div></SeasonGate>
      {lead && <Section title="Latest news" aside={<Link className="link" href="/news">All news and updates</Link>}>
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
          <article className="panel flex flex-col p-5"><NewsMeta a={lead} /><h3 className="mt-2 text-3xl"><Link className="hover:underline" href={`/news#${lead.id}`}>{lead.title}</Link></h3><p className="mt-2 text-ash">{lead.summary}</p>{lead.keyPoints.length > 0 && <ul className="mt-2 list-disc pl-5 text-ash">{lead.keyPoints.slice(0, 3).map((k) => <li key={k}>{k}</li>)}</ul>}</article>
          <ul className="panel divide-y divide-line">{rest.slice(0, 4).map((a) => <li key={a.id} className="p-4"><NewsMeta a={a} /><h3 className="mt-1 font-sans text-base font-semibold"><Link className="hover:underline" href={`/news#${a.id}`}>{a.title}</Link></h3></li>)}</ul>
        </div>
      </Section>}
    </div>
  );
}

import Link from "next/link";
import { BuildRow } from "@/components/build-card";
import { ClassCard } from "@/components/class-card";
import { PageArt } from "@/components/background";
import { NewsMeta, NewsThumb } from "@/components/news-list";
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
  const bosses = data.bosses.filter((b) => poolSize(ix, b.id) > 0).sort((a, b) => poolSize(ix, b.id) - poolSize(ix, a.id)).slice(0, 10);
  const ld = { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.url, description: site.description };
  return (
    <div className="space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <PageArt page="home" />
      <section className="py-4 lg:pt-14 lg:pb-8">
        <div className="relative grid items-center gap-x-10 gap-y-7 lg:grid-cols-[minmax(0,1fr)_29rem]">
          <div className="on-art"><h1 className="max-w-lg text-4xl sm:text-5xl">Pick a build. Know which boss to farm.</h1><p className="mt-3 max-w-md text-lg text-[#cfc5bc]">Tick what you own and get the bosses to run, in order, with the keys to bring.</p>
            <div className="mt-5 flex flex-wrap gap-2"><Link className="btn btn-main" href="/planner">Open the farming planner</Link><Link className="btn" href="/loot">Boss loot table</Link></div>
            <p className="mt-5 text-sm text-[#cfc5bc]">Season {season.id}, {season.name}. Patch {data.meta.patch}, game data from {fmtDate(data.meta.gameDataDate)}.</p>
          </div>
          <QuickPlanner classes={data.classes.map(({ id, name, color }) => ({ id, name, color }))} builds={cards.filter((b) => b.detail === "guide").map(({ id, name, classId, tier }) => ({ id, name, classId, tier }))} />
        </div>
      </section>
      <section aria-label="Classes"><ul className="grid grid-cols-4 gap-1.5 sm:gap-2 lg:grid-cols-8">{data.classes.map((c) => <li key={c.id}><ClassCard c={c} builds={cards.filter((b) => b.classId === c.id).length} /></li>)}</ul></section>
      <SeasonGate current={data.meta.season} seasons={data.seasons}><div className="grid gap-x-8 gap-y-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <Section title="S tier builds" aside={<Link className="link" href="/builds">All meta builds</Link>}><ul className="space-y-2">{top.map((b) => <BuildRow key={b.id} b={b} cls={cls.get(b.classId)} />)}</ul></Section>
        <Section title="Bosses with the most Uniques" aside={<Link className="link" href="/bosses">All bosses</Link>}><ul className="ruled">{bosses.map((b) => <li key={b.id} className="flex items-center gap-3 py-2"><Entity type="boss" id={b.id} name={b.name} icon size={52} className="flex-1 font-display text-xl" /><span className="text-right text-sm text-ash"><span className="num text-bone">{poolSize(ix, b.id)}</span> Uniques<br /><span className="text-dust">{b.materials.map((m) => `${m.qty} ${ix.material.get(m.materialId)?.name}`).join(" + ")}</span></span></li>)}</ul></Section>
      </div></SeasonGate>
      {lead && <Section title="Latest news" aside={<Link className="link" href="/news">All news and updates</Link>}>
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
          <article className="panel overflow-hidden"><NewsThumb a={lead} wide /><div className="p-4"><NewsMeta a={lead} /><h3 className="mt-2 text-2xl"><Link className="hover:underline" href={`/news#${lead.id}`}>{lead.title}</Link></h3><p className="mt-2 text-ash">{lead.summary}</p>{lead.keyPoints.length > 0 && <ul className="mt-2 list-disc pl-5 text-ash">{lead.keyPoints.slice(0, 3).map((k) => <li key={k}>{k}</li>)}</ul>}</div></article>
          <ul className="ruled">{rest.slice(0, 5).map((a) => <li key={a.id} className="flex items-center gap-4 py-2.5"><NewsThumb a={a} /><div className="min-w-0"><NewsMeta a={a} /><h3 className="mt-1 font-sans text-base font-semibold"><Link className="hover:underline" href={`/news#${a.id}`}>{a.title}</Link></h3></div></li>)}</ul>
        </div>
      </Section>}
    </div>
  );
}

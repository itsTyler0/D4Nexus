import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/actions";
import { BossLoot } from "@/components/boss-loot";
import { BossArt } from "@/components/background";
import { BossIcon, MaterialIcon } from "@/components/icons";
import { Entity } from "@/components/tooltip";
import { fmtDate, Out, Section } from "@/components/ui";
import { artOf } from "@/lib/art";
import { keyEase, placeOf } from "@/lib/farming";
import { getDataset } from "@/lib/server/dataset";
import { newsFor } from "@/lib/server/news";

export const revalidate = 300;
export async function generateStaticParams() { return (await getDataset()).data.bosses.map(({ id }) => ({ id })); }
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { ix } = await getDataset();
  const b = ix.boss.get((await params).id);
  if (!b) return { title: "Boss not found" };
  return { title: `${b.name}: loot table, keys and location`, description: `${b.name} in ${b.location}. Loot pool, key cost and farming advice for Diablo IV.`, alternates: { canonical: `/bosses/${b.id}` } };
}
const EASE = ["", "Very scarce", "Scarce", "Moderate", "Common", "Plentiful"];

export default async function Page({ params }: P) {
  const { data, ix } = await getDataset();
  const b = ix.boss.get((await params).id);
  if (!b) notFound();
  const cat = data.bossCategories.find((c) => c.id === b.categoryId)!;
  const drops = ix.byBoss.get(b.id) ?? [];
  const news = await newsFor("boss", b.id);
  const levels = data.torments.filter((t) => t.id >= b.minTorment);
  const wanted = new Map<string, number>();
  for (const x of data.builds) for (const id of new Set(x.variants[0].gear.map((g) => g.itemId))) if (id) wanted.set(id, (wanted.get(id) ?? 0) + 1);
  const confirmed = drops.filter((d) => d.confidence === "confirmed").length;
  return (
    <>
      <BossArt id={b.id} /><header className="on-art mb-6 border-b border-steel pt-28 pb-6 sm:pt-56"><div className="relative flex flex-wrap items-end gap-4">{!artOf("boss", b.id, "wide") && <BossIcon id={b.id} name={b.name} size={112} />}<div className="min-w-0 flex-1 basis-72"><h1 className="text-5xl sm:text-6xl">{b.name}</h1>{b.title && <p className="text-ash">{b.title}</p>}<p className="text-ash">{cat.name}. {placeOf(b)}.</p></div><FavoriteButton kind="bosses" id={b.id} name={b.name} /><Link className="btn btn-main" href="/planner/torment">Find my best Torment</Link></div></header>
      <div className="grid gap-x-8 gap-y-7 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-7">
          <Section title="Loot pool" aside={<span className="num text-ash">{confirmed} confirmed{drops.length > confirmed ? `, ${drops.length - confirmed} reported` : ""}</span>}>{drops.length ? <BossLoot rows={drops.map((d) => { const i = ix.item.get(d.itemId)!; return { id: i.id, name: i.name, rarity: i.rarity, type: i.type, classes: i.classes, reported: d.confidence === "reported", builds: wanted.get(i.id) ?? 0 }; }).sort((x, y) => +x.reported - +y.reported || x.name.localeCompare(y.name))} classes={data.classes.map(({ id, name }) => ({ id, name }))} /> : <p className="panel p-4 text-ash">No source publishes a Unique list for this boss, so we don&apos;t show one.</p>}</Section>
          <Section title="Fight"><ul className="panel list-disc space-y-1.5 py-4 pr-4 pl-8 text-ash">{b.mechanics.map((m) => <li key={m}>{m}</li>)}</ul></Section>
        </div>
        <aside className="space-y-7">
          <Section title="Cost per run">{b.materials.map((m) => { const x = ix.material.get(m.materialId)!; return <div key={m.materialId} className="panel mb-2 p-4"><p className="flex items-center gap-3 text-lg font-medium"><MaterialIcon id={x.id} itemId={x.itemId} name={x.name} size={52} /><span className="num">{m.qty}</span> {x.itemId ? <Entity type="item" id={x.itemId} name={x.name} /> : x.name}</p>{m.note && <p className="text-ash">{m.note}</p>}<p className="mt-2 text-sm text-dust">{EASE[x.ease]}. Get it from:</p><ul className="list-disc pl-5 text-ash">{x.sources.map((s) => <li key={s}>{s}</li>)}</ul></div>; })}{b.requires && <p className="text-ash">Requires {b.requires}</p>}</Section>
          <Section title="Farming it"><div className="panel space-y-2 p-4 text-ash"><p>{keyEase(ix, b) >= 4 ? "Keys are easy to restock, so this suits long sessions." : keyEase(ix, b) >= 2.5 ? "Keys take some effort. Mix in key farming between runs." : "Keys are scarce. Save them for when several items you need are in this pool."}</p><p>{b.mythicNote}</p>{b.notes.map((n) => <p key={n}>{n}</p>)}</div></Section>
          <Section title="Difficulties"><p className="panel p-4 text-ash">{levels.length ? <>{levels[0].name} to {levels[levels.length - 1].name}. Monster Life grows about <span className="num">{Math.round(levels[levels.length - 1].hpScalar / levels[0].hpScalar).toLocaleString("en-US")}×</span> across that range.</> : "All difficulties."}</p></Section>
          <Section title="Sources"><ul className="panel space-y-1 p-4">{b.citations.map((c) => { const x = data.citations.find((y) => y.id === c); return x && <li key={c}><Out href={x.url}>{x.name}</Out></li>; })}{news.map((n) => <li key={n.id}><Link className="link" href={`/news#${n.id}`}>{n.title}</Link> <span className="text-dust">{fmtDate(n.publishedAt)}</span></li>)}</ul></Section>
        </aside>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton, OwnedButton, WishButton } from "@/components/actions";
import { BuildRow } from "@/components/build-card";
import { FarmPanel } from "@/components/farm-panel";
import { PageArt } from "@/components/background";
import { ItemIcon } from "@/components/icons";
import { GameText, plain } from "@/components/text";
import { Entity } from "@/components/tooltip";
import { ChangeBadge, fmtDate, Out, RARITY_LABEL, rarityText, Section } from "@/components/ui";
import { ACQUISITION, acquisitionOf } from "@/lib/acquisition";
import { recommend } from "@/lib/farming";
import { toCard } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";
import { newsFor } from "@/lib/server/news";

export const revalidate = 300;
export async function generateStaticParams() { return (await getDataset()).data.items.filter((i) => ["unique", "mythic"].includes(i.kind)).map(({ id }) => ({ id })); }
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { ix } = await getDataset();
  const i = ix.item.get((await params).id);
  if (!i) return { title: "Item not found" };
  return { title: `${i.name}: drop location and stats`, description: `${i.name}, ${RARITY_LABEL[i.rarity]} ${i.type}. ${plain(i.power ?? i.affixes[0]?.text ?? "")}`.slice(0, 155), alternates: { canonical: `/items/${i.id}` } };
}
export default async function Page({ params }: P) {
  const l = await getDataset();
  const { ix, data } = l;
  const item = ix.item.get((await params).id);
  if (!item) notFound();
  const kind = acquisitionOf(ix, item);
  const gear = ["unique", "mythic", "charm", "seal"].includes(item.kind);
  const plan = recommend(ix, item.id);
  const drops = [...(ix.byItem.get(item.id) ?? [])].sort((a, b) => a.confidence.localeCompare(b.confidence));
  const builds = l.buildsByItem.get(item.id) ?? [];
  const changes = l.changes.get(`item:${item.id}`) ?? [];
  const news = await newsFor("item", item.id);
  const cls = new Map(data.classes.map((c) => [c.id, c]));
  const cite = new Map(data.citations.map((c) => [c.id, c]));
  const usedBy = data.bosses.filter((b) => b.materials.some((m) => ix.material.get(m.materialId)?.itemId === item.id));
  const material = data.materials.find((m) => m.itemId === item.id);
  return (
    <><PageArt page="items" /><div className="grid gap-x-8 gap-y-7 pt-16 sm:pt-24 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <article className="panel self-start p-4 lg:sticky lg:top-32">
        <div className="flex gap-3"><ItemIcon item={item} size={88} /><div className="min-w-0"><h1 className={`text-3xl ${rarityText(item.rarity)}`}>{item.name}</h1><p className="text-ash">{RARITY_LABEL[item.rarity]} {item.type}</p><p className="text-dust">{item.classes.length ? item.classes.map((c) => cls.get(c)?.name).join(", ") : "All classes"}</p></div></div>
        {item.affixes.length > 0 && <ul className="mt-4 space-y-1 border-t border-line pt-3 text-ash">{item.affixes.map((a, i) => <li key={i} className={a.implicit ? "text-dust" : ""}><GameText text={a.text} /></li>)}</ul>}
        {item.power && <p className={`mt-3 border-t border-line pt-3 ${gear || item.kind === "aspect" ? "text-[#e7c892]" : "text-ash"}`}><GameText text={item.power} /></p>}
        {item.tiers?.map((t) => <div key={t.need} className="mt-3 border-t border-line pt-3"><p className="text-r-set">{t.need} pieces</p><p className="text-ash"><GameText text={t.text} /></p></div>)}
        {item.flavor && <p className="mt-3 border-t border-line pt-3 text-dust italic">{item.flavor}</p>}
        <div className="mt-4 flex flex-wrap gap-2">{gear || item.kind === "aspect" || item.kind === "rune" ? <OwnedButton id={item.id} name={item.name} /> : null}{gear && <WishButton id={item.id} />}<FavoriteButton kind="items" id={item.id} name={item.name} /></div>
        <p className="mt-3 text-sm text-dust">Stats from game build {data.meta.gameBuild}, {fmtDate(data.meta.gameDataDate)}.</p>
      </article>
      <div className="min-w-0 space-y-7">
        <Section title="How to get it"><div className="panel p-4"><p className="font-medium">{ACQUISITION[kind].label}</p><p className="text-ash">{ACQUISITION[kind].blurb}</p>{(material?.sources ?? item.acquisition).length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-ash">{(material?.sources ?? item.acquisition).map((a) => <li key={a}>{a}</li>)}</ul>}</div></Section>
        {gear && <Section title="Where to farm it"><FarmPanel item={item} plan={plan} /></Section>}
        {drops.length > 0 && <Section title="Drop sources"><ul className="panel divide-y divide-line">{drops.map((d) => <li key={d.bossId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5"><Entity type="boss" id={d.bossId} icon size={30} /><span className={d.confidence === "confirmed" ? "text-ok" : "text-[#e5cfa3]"}>{d.confidence === "confirmed" ? "Confirmed" : "Reported, unconfirmed"}</span><span className="flex flex-wrap gap-x-3 text-sm sm:ml-auto">{d.citations.map((c) => cite.get(c) && <Out key={c} href={cite.get(c)!.url}>{cite.get(c)!.name}</Out>)}</span></li>)}</ul></Section>}
        {usedBy.length > 0 && <Section title="Opens"><ul className="panel divide-y divide-line">{usedBy.map((b) => <li key={b.id} className="px-4 py-2.5"><Entity type="boss" id={b.id} name={b.name} icon /></li>)}</ul></Section>}
        {(changes.length > 0 || news.length > 0) && <Section title="Patch history"><ul className="panel divide-y divide-line">{changes.map((c, i) => <li key={i} className="flex flex-wrap items-center gap-3 px-4 py-2.5"><ChangeBadge {...c} /><span className="text-ash">{c.detail}</span></li>)}{news.map((n) => <li key={n.id} className="px-4 py-2.5"><Link className="link" href={`/news#${n.id}`}>{n.title}</Link> <span className="text-dust">{fmtDate(n.publishedAt)}</span></li>)}</ul></Section>}
        <Section title="Builds that use it">{builds.length ? <ul className="space-y-2">{builds.map((b) => <BuildRow key={b.id} b={toCard(l, b)} cls={cls.get(b.classId)} />)}</ul> : <p className="panel p-4 text-ash">No imported build lists this item yet.</p>}</Section>
      </div>
    </div></>
  );
}

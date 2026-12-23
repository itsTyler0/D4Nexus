import type { Metadata } from "next";
import { FavoriteButton } from "@/components/actions";
import { SeasonGate } from "@/components/season-gate";
import { Entity } from "@/components/tooltip";
import { PageHead, Section } from "@/components/ui";
import { placeOf } from "@/lib/farming";
import { getDataset } from "@/lib/server/dataset";

export const metadata: Metadata = { title: "Boss Database", description: "Every farmable Diablo IV boss this season: where it is, the keys it takes, its loot pool and how to farm it.", alternates: { canonical: "/bosses" } };
export const revalidate = 300;

export default async function Page() {
  const { data, ix } = await getDataset();
  return (
    <>
      <PageHead title="Boss database">Grouped by this season&apos;s boss system. Keys are used to open the reward hoard after the kill.</PageHead>
      <SeasonGate current={data.meta.season} seasons={data.seasons}><div className="space-y-8">{[...data.bossCategories].sort((a, b) => a.order - b.order).map((c) => {
        const list = data.bosses.filter((b) => b.categoryId === c.id);
        return list.length > 0 && <Section key={c.id} title={c.name}><p className="-mt-2 mb-3 max-w-3xl text-ash">{c.blurb}</p><ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{list.map((b) => {
          const n = (ix.byBoss.get(b.id) ?? []).filter((d) => d.confidence === "confirmed").length;
          return <li key={b.id} className="panel flex flex-col gap-2 p-3"><div className="flex items-start justify-between gap-2"><Entity type="boss" id={b.id} name={b.name} icon size={44} className="font-display text-xl" /><FavoriteButton kind="bosses" id={b.id} name={b.name} compact /></div><p className="text-ash">{placeOf(b)}</p><p className="mt-auto text-sm"><span className="text-dust">Key: </span>{b.materials.map((m) => `${m.qty} ${ix.material.get(m.materialId)?.name}`).join(" + ")}<br /><span className="text-dust">Loot: </span>{n ? `${n} confirmed Uniques` : "No published Unique list"}</p></li>;
        })}</ul></Section>;
      })}</div></SeasonGate>
    </>
  );
}

import type { Metadata } from "next";
import { PageArt } from "@/components/background";
import { SeasonGate } from "@/components/season-gate";
import { BossCard } from "@/components/boss-card";
import { PageHead, Section } from "@/components/ui";
import { getDataset } from "@/lib/server/dataset";

export const metadata: Metadata = { title: "Boss Database", description: "Every farmable Diablo IV boss this season: where it is, the keys it takes, its loot pool and how to farm it.", alternates: { canonical: "/bosses" } };
export const revalidate = 300;

export default async function Page() {
  const { data, ix } = await getDataset();
  return (
    <>
      <PageHead tall art={<PageArt page="bosses" />} title="Boss database">Grouped by this season&apos;s boss system. Keys are used to open the reward hoard after the kill.</PageHead>
      <SeasonGate current={data.meta.season} seasons={data.seasons}><div className="space-y-8">{[...data.bossCategories].sort((a, b) => a.order - b.order).map((c) => {
        const list = data.bosses.filter((b) => b.categoryId === c.id);
        return list.length > 0 && <Section key={c.id} title={c.name}><p className="-mt-2 mb-3 max-w-3xl text-ash">{c.blurb}</p><ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map((b) => <li key={b.id}><BossCard b={b} ix={ix} torments={data.torments} /></li>)}</ul></Section>;
      })}</div></SeasonGate>
    </>
  );
}

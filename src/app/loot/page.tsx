import type { Metadata } from "next";
import Link from "next/link";
import { PageArt } from "@/components/background";
import { LootTable } from "@/components/loot-table";
import { SeasonGate } from "@/components/season-gate";
import { PageHead } from "@/components/ui";
import { getDataset } from "@/lib/server/dataset";
import { lootRows } from "@/lib/server/loot";

export const metadata: Metadata = { title: "Boss Loot Table", description: "Every Diablo IV Unique and Mythic Unique, the bosses that drop it, the key you need and where to farm it first.", alternates: { canonical: "/loot" } };
export const revalidate = 300;

export default async function Page() {
  const l = await getDataset();
  return (
    <>
      <PageHead art={<PageArt page="loot" />} title="Boss loot table">Every Unique and Mythic Unique with each confirmed boss source. Recommendations are estimates, because Blizzard doesn&apos;t publish drop rates. <Link className="link" href="/about">How they work</Link></PageHead>
      <SeasonGate current={l.data.meta.season} seasons={l.data.seasons}><LootTable rows={lootRows(l)} classes={l.data.classes.map(({ id, name }) => ({ id, name }))} bosses={l.data.bosses.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))} /></SeasonGate>
    </>
  );
}

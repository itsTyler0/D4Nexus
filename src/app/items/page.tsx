import type { Metadata } from "next";
import { PageArt } from "@/components/background";
import { ItemsBrowser } from "@/components/items-browser";
import { SeasonGate } from "@/components/season-gate";
import { PageHead } from "@/components/ui";
import { acquisitionOf } from "@/lib/acquisition";
import { getDataset } from "@/lib/server/dataset";

export const metadata: Metadata = { title: "Item Database", description: "Search Diablo IV Uniques, Mythics, aspects, runes, gems, set talismans, boss keys and crafting materials, with how to get each one.", alternates: { canonical: "/items" } };
export const revalidate = 300;

export default async function Page() {
  const l = await getDataset();
  const rows = l.data.items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, rarity: i.rarity, slot: i.slot, type: i.type, classes: i.classes, acq: acquisitionOf(l.ix, i), seasonal: /(^|_)S1[4-9](_|$)/.test(i.gameId ?? "") || i.kind === "set" })).sort((a, b) => a.name.localeCompare(b.name));
  return <><PageHead art={<PageArt page="items" />} title="Item database">{rows.length.toLocaleString("en-US")} items read from the game&apos;s own data, each labelled with how you get it.</PageHead><SeasonGate current={l.data.meta.season} seasons={l.data.seasons}><ItemsBrowser rows={rows} classes={l.data.classes.map(({ id, name }) => ({ id, name }))} /></SeasonGate></>;
}

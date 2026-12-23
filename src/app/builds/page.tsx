import type { Metadata } from "next";
import { BuildsArt } from "@/components/background";
import { BuildsBrowser } from "@/components/builds-browser";
import { SeasonGate } from "@/components/season-gate";
import { PageHead } from "@/components/ui";
import { buildCards } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";

export const metadata: Metadata = { title: "Meta Builds", description: "Endgame builds ranked by their source, with the Uniques each one needs. Open one to see the gear and what to farm.", alternates: { canonical: "/builds" } };
export const revalidate = 300;

export default async function Page() {
  const l = await getDataset();
  return (
    <>
      <PageHead tall art={<BuildsArt page="builds" />} title="Meta builds">Endgame builds ranked by their source, with the Uniques each one needs. Open one to see the gear and what to farm.</PageHead>
      <SeasonGate current={l.data.meta.season} seasons={l.data.seasons}><BuildsBrowser phase="endgame" builds={buildCards(l)} classes={l.data.classes.map(({ id, name, color }) => ({ id, name, color }))} /></SeasonGate>
    </>
  );
}

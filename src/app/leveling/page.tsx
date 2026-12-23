import type { Metadata } from "next";
import { BuildsArt } from "@/components/background";
import { BuildsBrowser } from "@/components/builds-browser";
import { SeasonGate } from "@/components/season-gate";
import { PageHead } from "@/components/ui";
import { buildCards } from "@/lib/server/cards";
import { getDataset } from "@/lib/server/dataset";

export const metadata: Metadata = { title: "Leveling Builds", description: "Builds for the road to 70, with the skills they run and the source guide for each.", alternates: { canonical: "/leveling" } };
export const revalidate = 300;

export default async function Page() {
  const l = await getDataset();
  return (
    <>
      <PageHead art={<BuildsArt page="leveling" />} title="Leveling builds">Builds for the road to 70, with the skills they run and the source guide for each.</PageHead>
      <SeasonGate current={l.data.meta.season} seasons={l.data.seasons}><BuildsBrowser phase="leveling" builds={buildCards(l)} classes={l.data.classes.map(({ id, name, color }) => ({ id, name, color }))} /></SeasonGate>
    </>
  );
}

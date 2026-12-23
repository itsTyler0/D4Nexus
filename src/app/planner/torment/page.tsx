import type { Metadata } from "next";
import { PageArt } from "@/components/background";
import { Optimizer } from "@/components/optimizer";
import { PageHead } from "@/components/ui";
import { getDataset } from "@/lib/server/dataset";
export const metadata: Metadata = { title: "Torment Farming Optimizer", description: "Enter your kill times and keys to find the Diablo IV Torment tier that gives you the most for your session.", alternates: { canonical: "/planner/torment" } };
export const revalidate = 300;
export default async function Page() { const { data } = await getDataset(); return <><PageHead art={<PageArt page="torment" />} title="Torment optimizer">A faster kill on a lower Torment often beats the highest one you can clear. Enter your times to see which wins.</PageHead><Optimizer torments={data.torments} /></>; }

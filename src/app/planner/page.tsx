import type { Metadata } from "next";
import { PageArt } from "@/components/background";
import { Planner } from "@/components/planner";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Build-to-Farm Planner", description: "Pick a Diablo IV build, tick what you own, and get an ordered boss route with keys, Torment advice and bosses that drop several items you need.", alternates: { canonical: "/planner" } };
export default function Page() { return <><PageHead art={<PageArt page="planner" />} title="Build-to-farm planner">Pick a build and tick what you own. You get the bosses to run, in order, and the keys to bring.</PageHead><Planner /></>; }

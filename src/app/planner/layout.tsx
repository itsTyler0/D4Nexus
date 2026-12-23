import type { ReactNode } from "react";
import { PlannerTabs } from "@/components/planner-tabs";
import { SeasonGate } from "@/components/season-gate";
import { getDataset } from "@/lib/server/dataset";

export default async function Layout({ children }: { children: ReactNode }) {
  const { data } = await getDataset();
  return <><PlannerTabs /><SeasonGate current={data.meta.season} seasons={data.seasons}>{children}</SeasonGate></>;
}

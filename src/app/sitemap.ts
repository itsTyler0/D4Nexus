import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { getDataset } from "@/lib/server/dataset";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data } = await getDataset();
  const p = ["", "/builds", "/leveling", "/loot", "/items", "/bosses", "/planner", "/planner/torment", "/news", "/community", "/about", ...data.classes.map((c) => `/classes/${c.id}`), ...data.bosses.map((b) => `/bosses/${b.id}`), ...data.builds.map((b) => `/builds/${b.id}`), ...data.items.map((i) => `/items/${i.id}`)];
  return p.map((x) => ({ url: `${site.url}${x}`, lastModified: data.meta.gameDataDate }));
}

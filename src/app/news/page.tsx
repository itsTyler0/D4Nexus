import type { Metadata } from "next";
import { SeasonArt } from "@/components/background";
import { NewsList } from "@/components/news-list";
import { Newsletter } from "@/components/newsletter";
import { Out, PageHead } from "@/components/ui";
import { mailReady } from "@/lib/news/digest";
import { getDataset } from "@/lib/server/dataset";
import { getNews } from "@/lib/server/news";

export const metadata: Metadata = { title: "News & Updates", description: "Official Diablo IV patch notes, season announcements and developer updates, summarised and linked to the items, builds and bosses they mention.", alternates: { canonical: "/news" } };
export const revalidate = 300;

export default async function Page() {
  const [n, { data }] = await Promise.all([getNews(), getDataset()]);
  const mail = mailReady();
  const names = Object.fromEntries([...data.items.map((i) => [`item:${i.id}`, i.name]), ...data.skills.map((s) => [`skill:${s.id}`, s.name]), ...data.bosses.map((b) => [`boss:${b.id}`, b.name])].filter(([k]) => n.articles.some((a) => a.links.some((l) => `${l.entity}:${l.entityId}` === k))));
  const checked = n.checkedAt && new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(n.checkedAt));
  return (
    <>
      <PageHead art={<SeasonArt current={data.meta.season} />} title="News and updates">Announcements by Blizzard Entertainment, each with a short summary. <Out href="https://news.blizzard.com/en-us/diablo4">Official news site</Out></PageHead>
      <p className="mb-4 text-sm text-dust">{checked ? `Last checked for new articles ${checked} UTC.` : "Automatic checks haven't run yet, so these articles were entered by hand."}</p>
      <div className={mail ? "grid gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}><NewsList articles={n.articles} names={names} />{mail && <aside><Newsletter /></aside>}</div>
    </>
  );
}

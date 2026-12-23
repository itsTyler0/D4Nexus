import type { Metadata } from "next";
import Link from "next/link";
import manifest from "@data/curated/art.json";
import { PageArt } from "@/components/background";
import { fmtDate, Out, PageHead, Section } from "@/components/ui";
import { site } from "@/config/site";
import { getDataset } from "@/lib/server/dataset";
import { SOURCES } from "@/lib/sources";

export const metadata: Metadata = { title: "Sources and method", description: "Where the data comes from, what is confirmed, and how farming recommendations are worked out.", alternates: { canonical: "/about" } };
export const revalidate = 300;
const kits = Map.groupBy((manifest as { source?: string; title: string }[]).filter((a) => a.source), (a) => a.source!);
const credits = [...new Map((manifest as { article?: string; title: string }[]).flatMap((a) => (a.article ? [[a.article, a.title] as const] : [])))].sort((a, b) => Number(b[0]) - Number(a[0]));
export default async function Page() {
  const { data } = await getDataset();
  const c = data.drops.filter((d) => d.confidence === "confirmed").length;
  return (
    <div className="max-w-4xl space-y-8">
      <PageHead art={<PageArt page="about" />} title="Sources and method">What this site knows, where it came from, and where it is guessing.</PageHead>
      <Section title="Data sources"><ul className="panel divide-y divide-line">{SOURCES.map((s) => <li key={s.id} className="p-4"><p className="flex flex-wrap items-center gap-2"><Out href={s.url}>{s.name}</Out><span className="tag">{{ automatic: "Automatic", manual: "Entered by hand", link: "Links only" }[s.mode]}</span></p><p className="mt-1 text-ash">{s.permission}</p></li>)}</ul></Section>
      <Section title="Drop sources"><div className="space-y-2 text-ash"><p><span className="text-bone">Confirmed</span> means current-season guides agree, or the official pool does. There are {c} confirmed and {data.drops.length - c} reported links. <span className="text-bone">Reported</span> means only one guide lists it, or guides disagree. Reported links never outrank confirmed ones.</p><ul className="list-disc pl-5">{data.citations.map((x) => <li key={x.id}><Out href={x.url}>{x.name}</Out>{x.note && `. ${x.note}`}</li>)}</ul></div></Section>
      <Section title="Farming recommendations"><div className="space-y-2 text-ash"><p>Blizzard publishes no drop rates, so every recommendation is an estimate. For each boss we weigh how many Uniques share its pool, how many keys a run costs, how easy those keys are to get, and how guides describe its Mythic odds. Build plans put bosses first when they cover several missing items.</p><p>The Torment optimizer uses your kill times. Blank ones are scaled from monster Life in the game data. Its quality weights come from an unlabelled table in the game client, so they only compare one Torment with another.</p></div></Section>
      <Section title="What we leave out"><ul className="list-disc space-y-1 pl-5 text-ash"><li>Skill point, Paragon and War Plans allocations from guides, because no source lets us import them. You can plan your own in the viewers.</li><li>Hardcore ratings, because our sources don&apos;t give any.</li><li>Values the game data doesn&apos;t resolve. They show as a dash.</li><li>Article text from Blizzard. We show short summaries and link to the original.</li><li>Icons we can&apos;t match with confidence. Those show a tile with the initials instead. Aspects show the icon of their Codex of Power type.</li></ul></Section>
      <Section title="Artwork"><div className="space-y-3 text-ash"><p>All Diablo IV artwork here © Blizzard Entertainment, Inc. The backgrounds and larger pictures come from Blizzard&apos;s official Press Center and the news articles below, cropped and resized to fit. The battle scene on the Meta Builds page and the pictures of Urivar, Lord Zir and Harbinger of Hatred were supplied by the site owner. Diablo is a trademark or registered trademark of Blizzard Entertainment, Inc. This site is free, noncommercial and not affiliated with Blizzard.</p><p>Skill, item, class and mercenary icons are Blizzard&apos;s own game icons. Blizzard has not licensed them to this site. We found them through <Out href="https://d4builds.gg/">D4Builds</Out> and the <Out href="https://github.com/Howard-Starfield/diablo4icons">diablo4icons</Out> project, and will remove any on request from Blizzard.</p><ul className="list-disc pl-5">{[...kits].map(([url, files]) => <li key={url}><Out href={url}>Blizzard Press Center: {url.split("/").pop()!.replace(/-+/g, " ")}</Out> ({files.map((f) => f.title).join(", ")})</li>)}{credits.map(([id, title]) => <li key={id}><Out href={`https://news.blizzard.com/en-us/article/${id}`}>{title}</Out></li>)}</ul></div></Section>
      <Section title="Accounts and your data"><p className="text-ash">An account is optional. It stores your username, a scrambled copy of your password that can&apos;t be read back, your email if you add one, and your saved progress. One cookie keeps you signed in, and there is no advertising or tracking. You can delete the account and everything in it from the <Link className="link" href="/account">account page</Link>.</p></Section>
      <p className="text-dust">Game build {data.meta.gameBuild}, {fmtDate(data.meta.gameDataDate)}. {site.disclaimer}</p>
    </div>
  );
}

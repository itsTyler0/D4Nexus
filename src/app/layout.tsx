import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, Grenze } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { CodexProvider } from "@/components/codex";
import { Header } from "@/components/header";
import { NewsBanner } from "@/components/news-banner";
import { TooltipProvider } from "@/components/tooltip";
import { fmtDate } from "@/components/ui";
import { site } from "@/config/site";
import { getDataset } from "@/lib/server/dataset";
import { bannerArticle } from "@/lib/server/news";
import "./globals.css";

const grenze = Grenze({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-grenze" });
const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-barlow" });
const cond = Barlow_Condensed({ subsets: ["latin"], weight: ["500"], variable: "--font-barlow-condensed" });

export const revalidate = 300;
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, type: "website" },
};
export const viewport: Viewport = { themeColor: "#0c0a0c" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [l, banner] = await Promise.all([getDataset(), bannerArticle()]);
  const { meta, seasons } = l.data;
  return (
    <html lang="en" className={`${grenze.variable} ${barlow.variable} ${cond.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn btn-main fixed top-2 left-2 z-[100] -translate-y-20 focus:translate-y-0">Skip to content</a>
        <CodexProvider>
          <TooltipProvider>
            <Header seasons={seasons.map(({ id, name }) => ({ id, name }))} current={meta.season} />
            {banner && <NewsBanner article={banner} />}
            <main id="main" className="mx-auto w-full max-w-[92rem] flex-1 px-3 py-6 sm:px-5">{children}</main>
          </TooltipProvider>
        </CodexProvider>
        <footer className="mt-8 border-t border-line bg-[#0a080a] text-sm text-ash">
          <div className="mx-auto grid max-w-[92rem] gap-4 px-3 py-6 sm:px-5 md:grid-cols-[1fr_auto]">
            <p className="max-w-3xl">{site.disclaimer}</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1"><li><Link className="link" href="/about">Sources and method</Link></li><li><Link className="link" href="/planner/torment">Torment optimizer</Link></li><li><Link className="link" href="/admin">Admin</Link></li></ul>
            <p className="num text-dust md:col-span-2">Season {meta.season}. Patch {meta.patch}. Game data from {fmtDate(meta.gameDataDate)}. {l.publishedAt ? `Last successful update ${fmtDate(l.publishedAt)}.` : "Showing the bundled dataset."}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

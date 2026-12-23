import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Empty } from "@/components/ui";
import { hasDatabase } from "@/db";
export const metadata: Metadata = { title: "Community", description: "Talk Diablo IV with other players: trading, groups, events, class chats and player-made builds.", alternates: { canonical: "/community" } };
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: ReactNode }) {
  return hasDatabase() ? children : <Empty title="The community isn't open yet">It needs the site&apos;s database, which isn&apos;t connected.</Empty>;
}

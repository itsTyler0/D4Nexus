import type { Metadata } from "next";
import { eq, isNull } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin";
import { Notice } from "@/components/ui";
import { getDb, hasDatabase, schema as s } from "@/db";
import { adminAccount, requireAdmin } from "@/lib/server/auth";
import { logout } from "../actions";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: ReactNode }) {
  await requireAdmin();
  if (!hasDatabase()) return <Notice>Set DATABASE_URL to use the admin dashboard. The public site is running on its bundled data.</Notice>;
  const player = await adminAccount();
  const [open, reports] = await Promise.all([getDb().$count(s.conflicts, eq(s.conflicts.status, "open")), getDb().$count(s.reports, isNull(s.reports.resolvedAt))]);
  return <div className="space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><AdminNav open={open} reports={reports} />{player ? <Link className="btn" href="/account">Signed in as {player.username}</Link> : <form action={logout}><button className="btn">Sign out</button></form>}</div>{children}</div>;
}

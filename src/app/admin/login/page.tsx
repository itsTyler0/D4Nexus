import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin";
import { adminReady, isAdmin } from "@/lib/server/auth";
export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Page() {
  if (await isAdmin()) redirect("/admin");
  return <div className="panel mx-auto max-w-sm p-5"><h1 className="text-3xl">Admin</h1>{adminReady() ? <><LoginForm /><p className="mt-3 text-sm text-dust">If your player account has admin access, <Link className="link" href="/account">sign in there</Link> instead.</p></> : <p className="mt-2 text-ash">Admin is off. Set ADMIN_PASSWORD (12 or more characters) and ADMIN_SESSION_SECRET (32 or more) to turn it on.</p>}</div>;
}

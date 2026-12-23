import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findChannel } from "@/lib/server/community";
import { ChannelView, type Search } from "../view";
type P = { params: Promise<{ channel: string }>; searchParams: Search };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await findChannel((await params).channel);
  return c ? { title: `${c.name}, Community`, description: c.about, alternates: { canonical: `/community/${c.id}` } } : {};
}
export default async function Page({ params, searchParams }: P) {
  const c = await findChannel((await params).channel);
  if (!c) notFound();
  return <ChannelView channel={c} search={searchParams} />;
}

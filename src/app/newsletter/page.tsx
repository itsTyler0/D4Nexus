import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/ui";
export const metadata: Metadata = { title: "Email digest", robots: { index: false } };
const TEXT: Record<string, [string, string]> = { confirmed: ["You're subscribed", "Your first digest arrives when there is news to send."], removed: ["You're unsubscribed", "You won't get any more emails from us."], invalid: ["This link doesn't work", "It may have been replaced by a newer one. Subscribe again to get a fresh link."] };
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string; token?: string }> }) {
  const { state, token } = await searchParams;
  if (state === "ask" && token) return <Empty title="Stop the email digest?"><form method="post" action={`/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`}><button className="btn btn-main mt-3">Unsubscribe</button></form></Empty>;
  const [t, b] = TEXT[state ?? ""] ?? TEXT.invalid;
  return <Empty title={t}><p>{b}</p><Link className="btn mt-4" href="/news">Go to the news page</Link></Empty>;
}

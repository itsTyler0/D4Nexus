import type { Metadata } from "next";
import Link from "next/link";
import { PageArt } from "@/components/background";
import { Favorites } from "@/components/favorites";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Favorites", description: "Your saved builds, items, bosses and farming plans.", robots: { index: false } };
export default function Page() { return <><PageHead art={<PageArt page="favorites" />} title="Favorites">Your saved builds, items, bosses, wishlist and farming plans. They stay in this browser, or on every device with an <Link className="link" href="/account">account</Link>.</PageHead><Favorites /></>; }

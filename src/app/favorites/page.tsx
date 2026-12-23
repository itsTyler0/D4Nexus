import type { Metadata } from "next";
import { Favorites } from "@/components/favorites";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Favorites", description: "Your saved builds, items, bosses and farming plans.", robots: { index: false } };
export default function Page() { return <><PageHead title="Favorites">Your saved builds, items, bosses, wishlist and farming plans. No account needed.</PageHead><Favorites /></>; }

import type { Metadata } from "next";
import { ResetPanel } from "@/components/account";
import { PageArt } from "@/components/background";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export default function Page() { return <><PageHead art={<PageArt page="favorites" />} title="Choose a new password" /><ResetPanel /></>; }

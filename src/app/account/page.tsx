import type { Metadata } from "next";
import { AccountPanel } from "@/components/account";
import { PageArt } from "@/components/background";
import { PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Account", description: "Sign in to keep your progress on every device.", robots: { index: false } };
export default function Page() { return <><PageHead art={<PageArt page="favorites" />} title="Account">Optional. Everything on the site works without one, and an account carries your progress between devices.</PageHead><AccountPanel /></>; }

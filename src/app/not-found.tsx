import Link from "next/link";
import { Empty } from "@/components/ui";
export default function NotFound() { return <Empty title="We don't have that page"><p>It may have been renamed or removed in a game update. Try the search above.</p><p className="mt-4 flex justify-center gap-2"><Link className="btn btn-main" href="/">Go home</Link><Link className="btn" href="/items">Search items</Link></p></Empty>; }

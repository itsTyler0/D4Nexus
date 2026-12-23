import { ChannelView, type Search } from "./view";
export default function Page({ searchParams }: { searchParams: Search }) { return <ChannelView search={searchParams} />; }

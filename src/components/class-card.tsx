import Link from "next/link";
import { Backdrop, ClassEmblem } from "./icons";

/** A character-select panel: portrait, emblem and name, edged in the class colour. */
export function ClassCard({ c, builds }: { c: { id: string; name: string; color: string }; builds: number }) {
  return (
    <Link href={`/classes/${c.id}`} className="class-card group" style={{ "--cc": c.color } as React.CSSProperties}>
      <Backdrop type="class" id={c.id} variant="card" />
      <span className="relative mt-auto flex flex-col items-center px-1 pb-2.5 text-center"><ClassEmblem id={c.id} name={c.name} size={42} /><span className="mt-1.5 font-display text-base leading-none sm:text-xl">{c.name}</span><span className="num mt-1 text-xs text-[#cfc5bc] sm:text-sm">{builds} builds</span></span>
    </Link>
  );
}

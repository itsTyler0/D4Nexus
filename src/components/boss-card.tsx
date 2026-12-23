import Link from "next/link";
import { artOf } from "@/lib/art";
import { placeOf, type FarmIndex } from "@/lib/farming";
import type { Boss, Torment } from "@/lib/types";
import { FavoriteButton } from "./actions";
import { Backdrop, BossIcon, MaterialIcon } from "./icons";
import { Entity } from "./tooltip";

export function BossCard({ b, ix, torments }: { b: Boss; ix: FarmIndex; torments: Torment[] }) {
  const pool = (ix.byBoss.get(b.id) ?? []).filter((d) => d.confidence === "confirmed").map((d) => ix.item.get(d.itemId)!);
  const shown = [...pool].sort((x, y) => Number(!!artOf("item", y.id, "icon")) - Number(!!artOf("item", x.id, "icon"))).slice(0, 6);
  const from = torments.find((t) => t.id >= b.minTorment);
  return (
    <article className="panel flex h-full flex-col overflow-hidden transition-colors hover:border-steel">
      <div className="relative flex h-44 items-end overflow-hidden border-b border-line bg-[#0f0c0f]">
        <Backdrop type="boss" id={b.id} variant="card" />
        {!artOf("boss", b.id, "card") && <span className="absolute top-3 left-3"><BossIcon id={b.id} name={b.name} size={72} /></span>}
        <span aria-hidden className="shade bg-[linear-gradient(#0000_30%,#0e0b0ef2)]" />
        <div className="absolute top-2 right-2"><FavoriteButton kind="bosses" id={b.id} name={b.name} compact /></div>
        <div className="relative px-3.5 pb-2.5"><h3 className="text-3xl leading-none"><Link href={`/bosses/${b.id}`} className="hover:underline">{b.name}</Link></h3><p className="mt-1 text-sm text-[#cfc5bc]">{placeOf(b)}</p></div>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">{b.materials.map((m) => { const x = ix.material.get(m.materialId)!; return <span key={m.materialId} className="flex items-center gap-2"><MaterialIcon id={x.id} itemId={x.itemId} name={x.name} size={34} /><span><span className="num">{m.qty}</span> {x.name}</span></span>; })}</div>
        <p className="text-sm text-ash">{from ? `From ${from.name}. ` : ""}{b.mythicNote}</p>
        <div className="mt-auto flex items-center gap-1.5 border-t border-line pt-2.5">{shown.length ? <>{shown.map((i) => <Entity key={i.id} type="item" id={i.id} name={i.name} rarity={i.rarity} iconOnly size={36} />)}{pool.length > shown.length && <span className="num ml-1 text-sm text-ash">+{pool.length - shown.length} more Uniques</span>}</> : <span className="text-sm text-dust">No published Unique list</span>}</div>
      </div>
    </article>
  );
}

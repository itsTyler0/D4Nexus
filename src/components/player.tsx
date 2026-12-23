"use client";
import { Crown, Shield } from "lucide-react";
import { useState } from "react";
import { monogram } from "@/lib/art";

/** What other people see of an account. */
export interface Player { username: string; src: string | null; owner?: boolean; admin?: boolean }

export function Avatar({ player, size = 40 }: { player: Pick<Player, "username" | "src"> | null; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  const src = player?.src;
  return (
    <span aria-hidden className={`tile tile-round ${src && broken !== src ? "" : "tile-blank"}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && broken !== src ? <img src={src} alt="" loading="lazy" decoding="async" className="object-top" onError={() => setBroken(src)} /> : player ? monogram(player.username) : "?"}
    </span>
  );
}
/** `label` spells the role out next to the symbol. */
export function Badge({ player, label }: { player: Pick<Player, "owner" | "admin">; label?: boolean }) {
  if (!player.owner && !player.admin) return null;
  const [Icon, text, long] = player.owner ? [Crown, "Owner / Dev", "Owner and developer of this site"] as const : [Shield, "Admin", "Site admin"] as const;
  return <span title={long} className={`inline-flex shrink-0 items-center gap-1 align-middle ${player.owner ? "text-r-unique" : "text-r-magic"} ${label ? "tag border-current" : ""}`}><Icon aria-hidden className={label ? "size-3.5" : "size-[1.05em]"} fill={player.owner ? "currentColor" : "none"} fillOpacity={0.35} /><span className={label ? "" : "sr-only"}>{text}</span></span>;
}
export function PlayerName({ player, label }: { player: Player | null; label?: boolean }) {
  if (!player) return <span className="text-dust">Deleted account</span>;
  return <span className="inline-flex min-w-0 max-w-full items-center gap-1.5"><span className={`truncate font-semibold ${player.owner ? "text-r-unique" : ""}`}>{player.username}</span><Badge player={player} label={label} /></span>;
}

"use client";
import { useState, type CSSProperties } from "react";
import { artOf, iconOf, monogram, type Art, type ArtType, type ArtVariant } from "@/lib/art";
import type { Item } from "@/lib/types";

const RARITY = new Set(["normal", "magic", "rare", "legendary", "unique", "mythic", "set"]);

/** Local official artwork. Lazy by default; hides itself if the file cannot load. */
export function ArtImage({ art, className, eager, style }: { art: Art; className?: string; eager?: boolean; style?: CSSProperties }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  // Files are already sized and compressed by scripts/build-art.ts, so the image optimizer has nothing to add.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={art.src} width={art.width} height={art.height} alt="" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={className} style={style} onError={() => setBroken(true)} />;
}

/** A framed square: the entity's own picture, or a lettered tile when there is none. */
function Tile({ art, name, size, rarity, round }: { art: Art | null; name: string; size: number; rarity?: string; round?: boolean }) {
  const [broken, setBroken] = useState(false);
  const show = art && !broken;
  return (
    <span aria-hidden className={`tile ${round ? "tile-round" : ""} ${show ? (art.icon ? "tile-icon" : "") : "tile-blank"}`} data-rarity={rarity && RARITY.has(rarity) ? rarity : undefined} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {show ? <img src={art.src} width={art.width} height={art.height} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : monogram(name)}
    </span>
  );
}

export function ItemIcon({ item, id, name, rarity, size = 40 }: { item?: Pick<Item, "id" | "name" | "rarity">; id?: string; name?: string; rarity?: string; size?: number }) {
  const key = item?.id ?? id;
  return <Tile art={key ? (iconOf("item", key) ?? artOf("item", key, "icon") ?? artOf("material", key, "icon")) : null} name={item?.name ?? name ?? key ?? "?"} rarity={item?.rarity ?? rarity ?? "normal"} size={size} />;
}
export const MaterialIcon = ({ id, itemId, name, size = 32 }: { id: string; itemId?: string; name: string; size?: number }) => <Tile art={(itemId ? iconOf("item", itemId) : null) ?? artOf("material", id, "icon") ?? (itemId ? artOf("item", itemId, "icon") : null)} name={name} size={size} />;
export const SkillIcon = ({ id, name, size = 40 }: { id: string; name: string; size?: number }) => <Tile art={iconOf("skill", id)} name={name} size={size} />;
export const MercenarySkillIcon = ({ id, name, size = 30 }: { id: string; name: string; size?: number }) => <Tile art={iconOf("mercskill", id)} name={name} size={size} />;
export const BossIcon = ({ id, name, size = 40 }: { id: string; name: string; size?: number }) => <Tile art={artOf("boss", id, "thumb") ?? iconOf("boss", id)} name={name} size={size} />;
export const MercenaryIcon = ({ id, name, size = 60 }: { id: string; name: string; size?: number }) => <Tile art={artOf("mercenary", id, "thumb")} name={name} size={size} />;
export const ClassEmblem = ({ id, name, size = 30 }: { id: string; name?: string; size?: number }) => <Tile art={iconOf("class", id) ?? artOf("class", id, "emblem")} name={name ?? id} size={size} round />;

/** Large artwork that fades into the panel behind it. Renders nothing when no official image exists. */
export function Backdrop({ type, id, variant = "hero", side, eager, className = "" }: { type: ArtType; id: string; variant?: ArtVariant; side?: boolean; eager?: boolean; className?: string }) {
  const art = artOf(type, id, variant);
  if (!art) return null;
  return <span aria-hidden className={`backdrop ${side ? "backdrop-side" : ""} ${className}`}><ArtImage art={art} eager={eager} /></span>;
}

import index from "@data/generated/art.json";
import { artOf, type Art, type ArtType } from "./art";

/** Official portraits a player can pick, in the order shown. */
export const PORTRAITS: readonly string[] = (["class", "mercenary", "boss"] as const).flatMap((t) => Object.keys(index).filter((k) => k.startsWith(`${t}:`)).filter((k) => portrait(k)));
export function portrait(key: string): Art | null {
  const [type, id] = key.split(":") as [ArtType, string];
  return artOf(type, id, "thumb");
}
export const portraitName = (key: string) => key.split(":")[1].split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** Where an account's picture is served from, or null for the lettered tile. */
export function avatarSrc(id: string, avatar: string | null): string | null {
  if (avatar?.startsWith("up:")) return `/api/avatar/${id}?v=${avatar.slice(3)}`;
  return avatar?.startsWith("art:") ? (portrait(avatar.slice(4))?.src ?? null) : null;
}

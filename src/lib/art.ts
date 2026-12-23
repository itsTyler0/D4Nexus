import index from "@data/generated/art.json";
import type { ArtIndex } from "./art-manifest";

export type ArtType = "boss" | "class" | "mercenary" | "item" | "material" | "scene" | "season" | "skill";
export type ArtVariant = "icon" | "emblem" | "thumb" | "card" | "hero" | "wide" | "wide-sm";
export interface Art { src: string; width: number; height: number }

/**
 * The one place that maps a game entity to its picture. Only official images listed in
 * data/curated/art.json are here; anything missing gets a neutral placeholder, never a stand-in.
 */
export function artOf(type: ArtType, id: string, variant: ArtVariant): Art | null {
  const hit = (index as unknown as ArtIndex)[`${type}:${id}`]?.[variant];
  return hit ? { src: `/art/${hit[0]}`, width: hit[1], height: hit[2] } : null;
}

const SKIP = new Set(["of", "the", "and", "a", "an", "to", "in", "aspect"]);
/** One or two letters for the placeholder tile: initials, or the start of a one-word name. */
export function monogram(name: string): string {
  const words = name.replace(/[’']s?\b/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SKIP.has(w.toLowerCase()));
  if (!words.length) return name.slice(0, 1).toUpperCase();
  return words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : words[0][0].toUpperCase() + words[0].slice(1, 2).toLowerCase();
}

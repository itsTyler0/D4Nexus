/**
 * Which artwork sits behind each page. Values are ids in data/curated/art.json, so swapping a
 * background means editing the manifest entry (or pointing a page at another id) and running `npm run art:build`.
 */
export type BackgroundId = `${"scene" | "season" | "class" | "boss"}:${string}`;

/** `focus` is the CSS object-position that keeps the subject in frame when the screen crops the image. */
export const PAGE_BACKGROUND = {
  home: { art: "scene:home", focus: "50% 30%" },
  builds: { art: "scene:builds", focus: "50% 20%" },
  leveling: { art: "scene:leveling", focus: "58% 45%" },
  loot: { art: "scene:loot", focus: "50% 15%" },
  items: { art: "scene:items", focus: "50% 15%" },
  bosses: { art: "scene:bosses", focus: "50% 20%" },
  planner: { art: "scene:planner", focus: "40% 25%" },
  torment: { art: "scene:torment", focus: "50% 30%" },
  favorites: { art: "scene:favorites", focus: "60% 40%" },
  about: { art: "scene:about", focus: "55% 30%" },
} as const satisfies Record<string, { art: BackgroundId; focus: string }>;
export type PageName = keyof typeof PAGE_BACKGROUND;

export const CLASS_FOCUS: Record<string, string> = { barbarian: "50% 20%", druid: "30% 20%", necromancer: "60% 15%", rogue: "50% 20%", sorcerer: "50% 5%", spiritborn: "50% 15%", paladin: "55% 12%", warlock: "50% 10%" };
/** Shown when Blizzard has published no picture of a boss that is large enough. */
export const BOSS_FALLBACK: BackgroundId = "scene:lair";

/**
 * Which artwork sits behind each page. Values are ids in data/curated/art.json, so swapping a
 * background means editing the manifest entry (or pointing a page at another id) and running `npm run art:build`.
 */
export type BackgroundId = `${"scene" | "season" | "class" | "boss"}:${string}`;

/** `focus` is the CSS object-position that keeps the subject in frame when the screen crops the image. */
export const PAGE_BACKGROUND = {
  home: { art: "scene:home", focus: "35% 0%" },
  builds: { art: "scene:builds", focus: "50% 20%" },
  leveling: { art: "scene:leveling", focus: "60% 35%" },
  loot: { art: "scene:loot", focus: "40% 30%" },
  items: { art: "scene:items", focus: "50% 0%" },
  bosses: { art: "scene:bosses", focus: "50% 5%" },
  planner: { art: "scene:planner", focus: "70% 20%" },
  torment: { art: "scene:torment", focus: "50% 30%" },
  favorites: { art: "scene:favorites", focus: "70% 40%" },
  account: { art: "scene:account", "scene:community", focus: "60% 30%" },
  community: { art: "scene:community", focus: "50% 30%" },
  about: { art: "scene:about", focus: "55% 30%" },
} as const satisfies Record<string, { art: BackgroundId; focus: string }>;
/** Pale artwork needs a stronger shade behind the text. */
export const PALE: ReadonlySet<string> = new Set(["scene:leveling", "scene:items", "scene:account", "season:16", "class:paladin"]);
export type PageName = keyof typeof PAGE_BACKGROUND;

export const CLASS_FOCUS: Record<string, string> = { barbarian: "42% 0%", druid: "42% 0%", necromancer: "38% 0%", rogue: "42% 0%", sorcerer: "42% 0%", spiritborn: "50% 5%", paladin: "45% 60%", warlock: "50% 25%" };
/** Shown when Blizzard has published no picture of a boss that is large enough. */
export const BOSS_FALLBACK: BackgroundId = "scene:lair";

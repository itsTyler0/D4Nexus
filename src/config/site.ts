/** Rename the site here. The name, tagline and logo are used everywhere from this file. */
export const site = {
  name: "D4Nexus",
  tagline: "Builds, boss loot and farming plans for Diablo IV",
  description:
    "Pick a build, mark what you own, and see which boss to farm next. An unofficial Diablo IV companion with builds, boss loot tables, an item database and a farming planner.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** Path data for the 24×24 logo mark. */
  logoPath: "M12 1.5 20.5 7v10L12 22.5 3.5 17V7L12 1.5Zm0 4.2L7.4 12l4.6 6.3L16.6 12 12 5.7Zm0 3.6 1.9 2.7L12 14.7 10.1 12 12 9.3Z",
  disclaimer:
    "An unofficial fan resource. Not affiliated with, endorsed by or sponsored by Blizzard Entertainment. Diablo and Blizzard Entertainment are trademarks or registered trademarks of Blizzard Entertainment, Inc. Game artwork © Blizzard Entertainment, Inc.",
} as const;

/** Every outside source the site knows, and what we are allowed to do with it. */
export interface SourceDef {
  id: string;
  name: string;
  url: string;
  mode: "automatic" | "manual" | "link";
  enabled: boolean;
  permission: string;
  intervalMinutes?: number;
}
export const SOURCES: SourceDef[] = [
  { id: "d4data", name: "DiabloTools/d4data (game client data)", url: "https://github.com/DiabloTools/d4data", mode: "automatic", enabled: true, intervalMinutes: 360, permission: "Public GitHub repository, MIT-licensed tooling. The game facts themselves belong to Blizzard." },
  { id: "blizzard-news", name: "Blizzard: Diablo IV news", url: "https://news.blizzard.com/en-us/diablo4", mode: "automatic", enabled: true, intervalMinutes: 30, permission: "Titles, dates, short original summaries and links only. No article text or images are republished." },
  { id: "curated", name: "Hand-checked loot, bosses and builds", url: "https://www.icy-veins.com/d4/", mode: "manual", enabled: true, permission: "Facts entered by hand with a citation for each. No guide text is copied." },
  { id: "game-icons", name: "Game icons (D4Builds and diablo4icons)", url: "https://github.com/Howard-Starfield/diablo4icons", mode: "automatic", enabled: true, intervalMinutes: 360, permission: "Icons from the game files. They belong to Blizzard, which has not licensed them to this site. Neither source states terms for reuse." },
  { id: "d4builds", name: "D4Builds guides", url: "https://d4builds.gg/", mode: "link", enabled: false, permission: "No public API or import permission. Builds link to the original guide until one is granted." },
];
export const sourceName = (id: string) => ({ "icy-veins": "Icy Veins", d4builds: "D4Builds" })[id] ?? SOURCES.find((s) => s.id === id)?.name ?? id;

/**
 * Contract for a licensed build feed. Implement `fetchBuilds`, register it here and set the
 * source to automatic. Imported rows go through the same validation as everything else.
 */
export interface BuildFeedAdapter {
  sourceId: string;
  fetchBuilds(opts: { apiKey: string; signal: AbortSignal }): Promise<unknown[]>;
}
export const BUILD_FEEDS: BuildFeedAdapter[] = [];

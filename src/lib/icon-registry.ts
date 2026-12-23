/** Shapes shared by scripts/sync-icons.ts, which writes the icon registry, and the pages that read it. */
export interface IconEntry { name: string; gameId: string; source: string; sha256: string; file: string; width: number; height: number }
export interface MissingIcon { name: string; gameId: string; reason: string }
export interface IconRegistry {
  /** Game version the sources were last searched for. Misses are only looked up again when it changes. */
  gameBuild: string;
  icons: Record<string, IconEntry>;
  missing: Record<string, MissingIcon>;
}
/** What the browser needs: `type:id` to file, width and height. */
export type IconIndex = Record<string, [file: string, width: number, height: number]>;

export interface IconRules {
  /** Exact source for an entity: a web address, or a file in art-src/icons for an icon supplied by hand. */
  use: Record<string, string>;
  /** Never give these an icon, with the reason shown in the coverage report. */
  skip: Record<string, string>;
  /** Entities that really do share one picture in the game. Any other repeated picture is rejected. */
  shared: string[][];
}

const slug = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/ /g, "_");
const D4B = "https://sunderarmor.com/DIABLO4/";
export interface IconSubject { key: string; name: string; gameId: string; kind: string; parent?: string; parentKey?: string; /** The game's icon handle, when the game data has one. */ handle?: number; aspectType?: string }

/** Addresses to try, in order. An empty list means no source has this kind of icon. */
export function candidates(s: IconSubject): string[] {
  const f = (path: string) => D4B + path.split("/").map(encodeURIComponent).join("/");
  const n = slug(s.name);
  switch (s.kind) {
    case "class": return [f(`Classes/2/${n}.png`)];
    case "skill": return [f(`Skills/VoH2/${n}.png`), ...(n.startsWith("command_") ? [f(`Skills/VoH2/${n.replace("command_", "summon_")}.png`)] : [])];
    case "upgrade": return [f(`Skills/VoH2/${slug(s.parent!)}_${n}.png`)];
    case "mercskill": return [f(`Skills/VoH2/${n}.png`)];
    case "unique": case "mythic": return [f(`Uniques/2/${n}.png`)];
    case "boss": return [f(`Bosses/1/boss_${n.replace(/_/g, "-")}.png`)];
    case "boss_key": case "material": return [f(`Bosses/${n}.png`)];
    case "gem": return [f(`Gems/${n.replace(/_/g, "-")}.png`)];
    case "set": return [f(`Charms/1/${n}.png`)];
    case "seal": return [f(`Charms/1/seal_${n}.png`)];
    case "charm": return [f(`Charms/1/${n}.png`)];
    case "aspect": return s.aspectType ? [f(`Codex/1/${s.aspectType}.png`)] : [];
    case "equipment": { const t = n.replace("two-handed_", "2h_"); return [f(`Uniques/d4_${t}.png`)]; }
    default: return [];
  }
}

/** Kinds where two entries with one picture means at least one of them is wrong. */
const OWN_PICTURE = new Set(["class", "skill", "mercskill", "unique", "mythic", "boss", "set", "seal", "charm", "boss_key", "material"]);
/** Finds pictures used by more than one entity, apart from the ones known to share. */
export function wronglyShared(entries: { key: string; kind: string; sha256: string }[], shared: string[][]): Set<string> {
  const group = new Map(shared.flatMap((keys, i) => keys.map((k) => [k, i] as const)));
  const bad = new Set<string>();
  const byFile = Map.groupBy(entries.filter((e) => OWN_PICTURE.has(e.kind)), (e) => e.sha256);
  for (const same of byFile.values()) {
    if (same.length < 2) continue;
    const groups = new Set(same.map((e) => group.get(e.key) ?? e.key));
    if (groups.size > 1) for (const e of same) bad.add(e.key);
  }
  return bad;
}

/**
 * Skill upgrades share about 230 stat icons, and the game data says which one each uses. For every handle, the
 * picture most upgrades agree on is the right one: it replaces odd ones out and fills in names no source has.
 */
export function byHandle<T extends { sha256: string }>(rows: { key: string; handle: number }[], found: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  const best = [...Map.groupBy(rows, (r) => r.handle)].map(([handle, group]) => {
    const votes = [...Map.groupBy(group.flatMap((r) => (found[r.key] ? [found[r.key]] : [])), (i) => i.sha256).values()].sort((a, b) => b.length - a.length);
    return { handle, group, icon: votes[0]?.[0], count: votes[0]?.length ?? 0, tie: votes.length > 1 && votes[0].length === votes[1].length };
  });
  // One picture can only belong to one handle: the one with the most votes for it.
  const owner = new Map<string, number>();
  for (const b of best.toSorted((x, y) => y.count - x.count)) if (b.icon && !b.tie && !owner.has(b.icon.sha256)) owner.set(b.icon.sha256, b.handle);
  for (const b of best) if (b.icon && owner.get(b.icon.sha256) === b.handle) for (const r of b.group) out[r.key] = b.icon;
  return out;
}

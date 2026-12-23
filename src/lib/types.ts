import { z } from "zod";

/* ---------- shared ---------- */
export const Rarity = z.enum(["normal", "magic", "rare", "legendary", "unique", "mythic", "set"]);
export type Rarity = z.infer<typeof Rarity>;

export const ItemKind = z.enum([
  "unique", "mythic", "aspect", "rune", "gem", "material", "boss_key", "set", "charm", "seal", "equipment",
]);
export type ItemKind = z.infer<typeof ItemKind>;

export const Acquisition = z.enum(["boss_targeted", "boss_general", "world", "crafted", "activity", "unverified"]);
export type Acquisition = z.infer<typeof Acquisition>;

export const Affix = z.object({ text: z.string(), implicit: z.boolean().optional() });

/* ---------- game facts ---------- */
export const ClassDef = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  resource: z.string().optional(),
  blurb: z.string(),
  mechanic: z.string(),
  weaponSlots: z.array(z.object({ id: z.string(), label: z.string() })),
  expansion: z.string().optional(),
});
export type ClassDef = z.infer<typeof ClassDef>;

export const Item = z.object({
  id: z.string(),
  name: z.string().min(1),
  kind: ItemKind,
  rarity: Rarity,
  slot: z.string(),
  type: z.string(),
  /** Empty means every class. */
  classes: z.array(z.string()),
  power: z.string().optional(),
  affixes: z.array(Affix).default([]),
  flavor: z.string().optional(),
  gameId: z.string().optional(),
  acquisition: z.array(z.string()).default([]),
  /** `general`: any lair boss can drop it. `world`: random drop. `iconic`: iconic Mythic. */
  pools: z.array(z.enum(["general", "world", "iconic"])).default([]),
  tiers: z.array(z.object({ need: z.number(), text: z.string() })).optional(),
});
export type Item = z.infer<typeof Item>;
/** An item before defaults are applied, as adapters produce it. */
export type RawItem = z.input<typeof Item>;

export const Skill = z.object({
  id: z.string(),
  classId: z.string(),
  name: z.string().min(1),
  category: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  gameId: z.string(),
});
export type Skill = z.infer<typeof Skill>;

export const TreeNode = z.object({
  id: z.number(),
  x: z.number(),
  y: z.number(),
  kind: z.enum(["active", "upgrade", "modifier", "passive", "hub"]),
  name: z.string(),
  description: z.string(),
  skillId: z.string().optional(),
  maxRanks: z.number(),
  level: z.number(),
  exclusive: z.number().optional(),
  /** The game's handle for an upgrade's own icon. Left out when it shows its skill's icon. */
  icon: z.number().optional(),
});
export type TreeNode = z.infer<typeof TreeNode>;
export const Tree = z.object({ nodes: z.array(TreeNode), edges: z.array(z.tuple([z.number(), z.number()])) });
export type Tree = z.infer<typeof Tree>;

export const ParagonNode = z.object({
  id: z.string(),
  type: z.enum(["normal", "magic", "rare", "legendary", "gate", "socket", "start"]),
  name: z.string(),
  stats: z.array(z.string()),
  bonus: z.string().optional(),
});
export type ParagonNode = z.infer<typeof ParagonNode>;
export const ParagonBoard = z.object({
  id: z.string(),
  name: z.string(),
  width: z.number(),
  starter: z.boolean(),
  cells: z.array(z.string().nullable()),
});
export type ParagonBoard = z.infer<typeof ParagonBoard>;
export const Glyph = z.object({ id: z.string(), name: z.string(), effects: z.array(z.string()), threshold: z.string().optional() });
export type Glyph = z.infer<typeof Glyph>;
export const ClassTrees = z.object({
  classId: z.string(),
  skillTree: Tree,
  boards: z.array(ParagonBoard),
  nodes: z.record(z.string(), ParagonNode),
  glyphs: z.array(Glyph),
});
export type ClassTrees = z.infer<typeof ClassTrees>;

export const Mercenary = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string(),
  skills: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), passive: z.boolean() })),
});
export type Mercenary = z.infer<typeof Mercenary>;

export const WarPlan = z.object({ id: z.string(), name: z.string(), tree: Tree });
export type WarPlan = z.infer<typeof WarPlan>;

export const Torment = z.object({
  id: z.number(),
  name: z.string(),
  pitTier: z.number(),
  hpScalar: z.number(),
  xpBonus: z.number(),
  /**
   * Relative item-quality weights read from the client's difficulty table. The
   * table does not label them, so they are only ever used to compare Torments
   * with each other, never shown as a drop chance.
   */
  ancestral: z.number(),
  mythic: z.number(),
});
export type Torment = z.infer<typeof Torment>;

/* ---------- curated, cited facts ---------- */
export const Citation = z.object({ id: z.string(), name: z.string(), url: z.string(), season: z.number().optional(), note: z.string().optional() });
export type Citation = z.infer<typeof Citation>;

export const Material = z.object({
  id: z.string(),
  name: z.string(),
  itemId: z.string().optional(),
  tier: z.number(),
  ease: z.number().min(1).max(5),
  sources: z.array(z.string()),
  convertsFrom: z.array(z.string()).default([]),
});
export type Material = z.infer<typeof Material>;

export const Boss = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string().optional(),
  categoryId: z.string(),
  location: z.string(),
  region: z.string(),
  materials: z.array(z.object({ materialId: z.string(), qty: z.number(), note: z.string().optional() })),
  minTorment: z.number(),
  requires: z.string().optional(),
  mechanics: z.array(z.string()),
  mythicNote: z.string(),
  mythicWeight: z.number(),
  dedicatedPool: z.boolean(),
  notes: z.array(z.string()).default([]),
  citations: z.array(z.string()),
});
export type Boss = z.infer<typeof Boss>;

export const Confidence = z.enum(["confirmed", "reported"]);
export const DropSource = z.object({
  itemId: z.string(),
  bossId: z.string(),
  scope: z.enum(["targeted", "legacy", "general"]),
  confidence: Confidence,
  citations: z.array(z.string()),
  observedRate: z.number().optional(),
});
export type DropSource = z.infer<typeof DropSource>;

/* ---------- builds ---------- */
const Priority = z.enum(["mandatory", "high", "optional"]);
export const GearAffix = z.object({
  text: z.string(),
  greater: z.boolean().optional(),
  priority: Priority.optional(),
  source: z.enum(["affix", "temper", "horadric", "transfigure"]).optional(),
});
export type GearAffix = z.infer<typeof GearAffix>;
export const GearSlot = z.object({
  slot: z.string(),
  itemId: z.string().optional(),
  aspectId: z.string().optional(),
  label: z.string().optional(),
  baseType: z.string().optional(),
  requirement: z.enum(["required", "recommended", "optional"]).default("recommended"),
  alternatives: z.array(z.string()).default([]),
  affixes: z.array(GearAffix).default([]),
  sockets: z.array(z.string()).default([]),
  note: z.string().optional(),
});
export type GearSlot = z.infer<typeof GearSlot>;
export const Note = z.object({
  section: z.string(),
  body: z.string(),
  scope: z.enum(["shared", "variant"]).default("shared"),
});
export type Note = z.infer<typeof Note>;
export const Variant = z.object({
  id: z.string(),
  name: z.string(),
  imported: z.boolean().default(true),
  skills: z.array(z.string()).default([]),
  gear: z.array(GearSlot).default([]),
  runes: z.array(z.array(z.string())).default([]),
  sets: z.array(z.object({ id: z.string(), pieces: z.number() })).default([]),
  specialization: z.string().optional(),
  skillAllocation: z.record(z.string(), z.number()).optional(),
  skillOrder: z.array(z.number()).optional(),
  paragon: z
    .array(z.object({ boardId: z.string(), rotation: z.number(), glyphId: z.string().optional(), glyphLevel: z.number().optional(), nodes: z.array(z.number()) }))
    .optional(),
  mercenaries: z
    .object({
      primary: z.object({ id: z.string(), skills: z.array(z.string()), why: z.string().optional() }).optional(),
      reinforcement: z.object({ id: z.string(), skill: z.string().optional(), trigger: z.string().optional() }).optional(),
      alternatives: z.array(z.string()).default([]),
    })
    .optional(),
  warPlans: z.object({ activities: z.array(z.string()), nodes: z.array(z.string()), notes: z.string().optional() }).optional(),
  notes: z.array(Note).default([]),
});
export type Variant = z.infer<typeof Variant>;

export const Build = z.object({
  id: z.string(),
  name: z.string(),
  classId: z.string(),
  season: z.number(),
  phase: z.enum(["endgame", "leveling"]),
  tier: z.enum(["S", "A", "B", "C"]).nullable(),
  speedTier: z.enum(["S", "A", "B", "C"]).nullable().default(null),
  activities: z.array(z.enum(["speed", "boss", "push", "leveling", "general"])),
  beginner: z.boolean().nullable().default(null),
  hardcore: z.boolean().nullable().default(null),
  gearNeed: z.enum(["low", "medium", "high"]).nullable().default(null),
  creator: z.string(),
  sourceId: z.string(),
  sourceUrl: z.string().regex(/^https?:\/\//, "must start with http:// or https://"),
  updatedAt: z.string().nullable(),
  /** `guide` has gear facts, `metadata` only a listing. */
  detail: z.enum(["guide", "metadata"]),
  variants: z.array(Variant).min(1),
  pros: z.array(z.string()).default([]),
  cons: z.array(z.string()).default([]),
});
export type Build = z.infer<typeof Build>;

/* ---------- seasons, patches, changes, news ---------- */
export const Season = z.object({ id: z.number(), name: z.string(), startsAt: z.string().nullable(), current: z.boolean(), hasData: z.boolean(), summary: z.string() });
export type Season = z.infer<typeof Season>;
export const Patch = z.object({ id: z.string(), build: z.string(), releasedAt: z.string(), season: z.number(), url: z.string() });
export type Patch = z.infer<typeof Patch>;
export const BalanceChange = z.object({
  entity: z.enum(["item", "skill", "boss", "class"]),
  entityId: z.string(),
  patchId: z.string(),
  change: z.enum(["buff", "nerf", "rework", "fix"]),
  detail: z.string(),
  verified: z.boolean(),
});
export type BalanceChange = z.infer<typeof BalanceChange>;

export const NewsCategory = z.enum(["patch", "season", "developer", "campfire", "event", "expansion", "maintenance", "ptr", "general"]);
export type NewsCategory = z.infer<typeof NewsCategory>;
export const NewsArticle = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  category: NewsCategory,
  publishedAt: z.string().nullable(),
  summary: z.string(),
  keyPoints: z.array(z.string()).default([]),
  major: z.boolean().default(false),
  imageUrl: z.string().nullable().default(null),
});
export type NewsArticle = z.infer<typeof NewsArticle>;

export const Dataset = z.object({
  meta: z.object({ season: z.number(), patch: z.string(), gameBuild: z.string(), gameDataDate: z.string(), curatedAt: z.string(), generatedAt: z.string() }),
  seasons: z.array(Season),
  patches: z.array(Patch),
  classes: z.array(ClassDef),
  skills: z.array(Skill),
  items: z.array(Item),
  torments: z.array(Torment),
  bossCategories: z.array(z.object({ id: z.string(), name: z.string(), order: z.number(), blurb: z.string() })),
  bosses: z.array(Boss),
  materials: z.array(Material),
  drops: z.array(DropSource),
  citations: z.array(Citation),
  builds: z.array(Build),
  changes: z.array(BalanceChange),
});
export type Dataset = z.infer<typeof Dataset>;

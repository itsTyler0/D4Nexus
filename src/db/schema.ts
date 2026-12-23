import { boolean, index, integer, jsonb, pgTable, primaryKey, real, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { BalanceChange, Boss, Build, ClassTrees, Dataset, Item, Mercenary, Variant, WarPlan } from "@/lib/types";
import type { Tracker } from "@/lib/tracker";

const now = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const when = () => timestamp({ withTimezone: true });

/* ---------- versions: the canonical, immutable copy of every dataset ---------- */
export interface VersionTrees {
  classes: ClassTrees[];
  mercenaries: Mercenary[];
  warPlans: WarPlan[];
}
export const datasetVersions = pgTable(
  "dataset_versions",
  {
    id: serial().primaryKey(),
    label: text().notNull(),
    status: text({ enum: ["draft", "published", "archived"] }).notNull().default("draft"),
    source: text().notNull(),
    checksum: text().notNull(),
    payload: jsonb().$type<Dataset>().notNull(),
    /** The same dataset before manual corrections, so a correction can be undone. */
    base: jsonb().$type<Dataset>(),
    trees: jsonb().$type<VersionTrees>().notNull(),
    summary: jsonb().$type<Record<string, { added: number; changed: number; removed: number }>>().notNull(),
    warnings: jsonb().$type<string[]>().notNull().default([]),
    createdAt: now(),
    publishedAt: when(),
  },
  (t) => [index("versions_status_idx").on(t.status), index("versions_checksum_idx").on(t.checksum)],
);
export const changeLog = pgTable(
  "change_log",
  {
    id: serial().primaryKey(),
    versionId: integer().notNull().references(() => datasetVersions.id, { onDelete: "cascade" }),
    entity: text().notNull(),
    entityId: text().notNull(),
    kind: text({ enum: ["added", "changed", "removed"] }).notNull(),
    fields: jsonb().$type<string[]>().notNull().default([]),
  },
  (t) => [index("change_log_version_idx").on(t.versionId), index("change_log_entity_idx").on(t.entity, t.entityId)],
);

/* ---------- normalized tables: rebuilt from the published version in one transaction ---------- */
export const seasons = pgTable("seasons", { id: integer().primaryKey(), name: text().notNull(), startsAt: when(), current: boolean().notNull(), hasData: boolean().notNull(), summary: text().notNull() });
export const patches = pgTable("patches", { id: text().primaryKey(), build: text().notNull(), releasedAt: text().notNull(), seasonId: integer().notNull().references(() => seasons.id), url: text().notNull() });
export const classes = pgTable("classes", { id: text().primaryKey(), name: text().notNull(), color: text().notNull(), resource: text(), mechanic: text().notNull() });
export const skills = pgTable(
  "skills",
  { id: text().primaryKey(), classId: text().notNull().references(() => classes.id), name: text().notNull(), category: text().notNull(), description: text().notNull() },
  (t) => [index("skills_class_idx").on(t.classId)],
);
export const items = pgTable(
  "items",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    searchName: text().notNull(),
    kind: text().notNull(),
    rarity: text().notNull(),
    slot: text().notNull(),
    type: text().notNull(),
    power: text(),
    data: jsonb().$type<Item>().notNull(),
  },
  (t) => [index("items_kind_slot_idx").on(t.kind, t.slot), index("items_rarity_idx").on(t.rarity), index("items_search_idx").on(t.searchName.op("text_pattern_ops"))],
);
export const itemClasses = pgTable(
  "item_classes",
  { itemId: text().notNull().references(() => items.id), classId: text().notNull().references(() => classes.id) },
  (t) => [primaryKey({ columns: [t.itemId, t.classId] }), index("item_classes_class_idx").on(t.classId)],
);
export const bossCategories = pgTable("boss_categories", { id: text().primaryKey(), name: text().notNull(), sort: integer().notNull(), blurb: text().notNull() });
export const bosses = pgTable("bosses", {
  id: text().primaryKey(),
  name: text().notNull(),
  categoryId: text().notNull().references(() => bossCategories.id),
  location: text().notNull(),
  minTorment: integer().notNull(),
  data: jsonb().$type<Boss>().notNull(),
});
export const materials = pgTable("materials", { id: text().primaryKey(), name: text().notNull(), tier: integer().notNull(), ease: integer().notNull(), sources: jsonb().$type<string[]>().notNull() });
export const bossMaterials = pgTable(
  "boss_materials",
  { bossId: text().notNull().references(() => bosses.id), materialId: text().notNull().references(() => materials.id), qty: integer().notNull(), note: text() },
  (t) => [primaryKey({ columns: [t.bossId, t.materialId] })],
);
export const citations = pgTable("citations", { id: text().primaryKey(), name: text().notNull(), url: text().notNull(), season: integer() });
export const dropSources = pgTable(
  "drop_sources",
  {
    itemId: text().notNull().references(() => items.id),
    bossId: text().notNull().references(() => bosses.id),
    scope: text().notNull(),
    confidence: text().notNull(),
    citationIds: jsonb().$type<string[]>().notNull(),
    observedRate: real(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.bossId] }), index("drop_sources_boss_idx").on(t.bossId)],
);
export const builds = pgTable(
  "builds",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    classId: text().notNull().references(() => classes.id),
    seasonId: integer().notNull().references(() => seasons.id),
    phase: text().notNull(),
    tier: text(),
    creator: text().notNull(),
    sourceUrl: text().notNull(),
    sourceUpdatedAt: text(),
    detail: text().notNull(),
    needsReview: boolean().notNull().default(false),
    data: jsonb().$type<Omit<Build, "variants">>().notNull(),
  },
  (t) => [index("builds_class_phase_idx").on(t.classId, t.phase), index("builds_season_idx").on(t.seasonId)],
);
export const buildVariants = pgTable(
  "build_variants",
  { buildId: text().notNull().references(() => builds.id), variantId: text().notNull(), name: text().notNull(), sort: integer().notNull(), data: jsonb().$type<Variant>().notNull() },
  (t) => [primaryKey({ columns: [t.buildId, t.variantId] })],
);
export const buildItems = pgTable(
  "build_items",
  { id: serial().primaryKey(), buildId: text().notNull().references(() => builds.id), variantId: text().notNull(), itemId: text().notNull().references(() => items.id), slot: text().notNull(), requirement: text().notNull() },
  (t) => [index("build_items_item_idx").on(t.itemId), index("build_items_build_idx").on(t.buildId)],
);
export const buildSkills = pgTable(
  "build_skills",
  { buildId: text().notNull().references(() => builds.id), variantId: text().notNull(), skillId: text().notNull().references(() => skills.id), position: integer().notNull() },
  (t) => [primaryKey({ columns: [t.buildId, t.variantId, t.skillId] }), index("build_skills_skill_idx").on(t.skillId)],
);
export const balanceChanges = pgTable(
  "balance_changes",
  {
    id: serial().primaryKey(),
    entity: text().$type<BalanceChange["entity"]>().notNull(),
    entityId: text().notNull(),
    patchId: text().notNull().references(() => patches.id),
    change: text().notNull(),
    detail: text().notNull(),
    verified: boolean().notNull(),
  },
  (t) => [index("balance_entity_idx").on(t.entity, t.entityId)],
);
export const farmingRecommendations = pgTable(
  "farming_recommendations",
  {
    itemId: text().notNull().references(() => items.id),
    role: text().notNull(),
    bossId: text().notNull().references(() => bosses.id),
    score: real().notNull(),
    reason: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.role] }), index("farming_boss_idx").on(t.bossId)],
);

/* ---------- editorial layer: survives every sync ---------- */
export const overrides = pgTable(
  "overrides",
  {
    id: serial().primaryKey(),
    entity: text({ enum: ["items", "bosses", "builds", "drops", "materials", "seasons", "patches", "classes", "changes"] }).notNull(),
    entityId: text().notNull(),
    patch: jsonb().$type<Record<string, unknown>>().notNull(),
    note: text().notNull().default(""),
    active: boolean().notNull().default(true),
    createdAt: now(),
  },
  (t) => [index("overrides_entity_idx").on(t.entity, t.entityId)],
);
export interface Claim { bossId: string; citations: string[]; drop?: boolean }
export const conflicts = pgTable("conflicts", {
  id: text().primaryKey(),
  itemId: text().notNull(),
  question: text().notNull(),
  claims: jsonb().$type<Claim[]>().notNull(),
  status: text({ enum: ["open", "resolved", "dismissed"] }).notNull().default("open"),
  resolution: text(),
  resolvedAt: when(),
  createdAt: now(),
});
export const verifiedChanges = pgTable("verified_changes", { key: text().primaryKey(), createdAt: now() });

/* ---------- sources and sync ---------- */
export const dataSources = pgTable("data_sources", {
  id: text().primaryKey(),
  name: text().notNull(),
  url: text().notNull(),
  mode: text({ enum: ["automatic", "manual", "link"] }).notNull(),
  enabled: boolean().notNull().default(true),
  feedUrl: text(),
  permission: text().notNull(),
  intervalMinutes: integer(),
  cursor: text(),
  lastCheckedAt: when(),
  lastSuccessAt: when(),
});
export const syncRuns = pgTable(
  "sync_runs",
  {
    id: serial().primaryKey(),
    sourceId: text().notNull(),
    trigger: text({ enum: ["schedule", "manual", "deploy"] }).notNull(),
    status: text({ enum: ["running", "success", "unchanged", "rejected", "failed"] }).notNull().default("running"),
    attempts: integer().notNull().default(1),
    message: text(),
    versionId: integer().references(() => datasetVersions.id, { onDelete: "set null" }),
    startedAt: now(),
    finishedAt: when(),
  },
  (t) => [index("sync_runs_source_idx").on(t.sourceId, t.startedAt)],
);

/* ---------- news ---------- */
export const newsArticles = pgTable(
  "news_articles",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    url: text().notNull(),
    category: text().notNull(),
    publishedAt: when(),
    summary: text().notNull(),
    keyPoints: jsonb().$type<string[]>().notNull().default([]),
    major: boolean().notNull().default(false),
    imageUrl: text(),
    contentHash: text().notNull(),
    /** Hash of the last article body scanned for names. The body itself is never stored. */
    bodyHash: text(),
    reviewed: boolean().notNull().default(false),
    firstSeenAt: now(),
    updatedAt: now(),
  },
  (t) => [uniqueIndex("news_url_idx").on(t.url), index("news_category_idx").on(t.category, t.publishedAt)],
);
export const newsLinks = pgTable(
  "news_links",
  {
    newsId: text().notNull().references(() => newsArticles.id, { onDelete: "cascade" }),
    entity: text().notNull(),
    entityId: text().notNull(),
    verified: boolean().notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.newsId, t.entity, t.entityId] }), index("news_links_entity_idx").on(t.entity, t.entityId)],
);

/* ---------- email digest ---------- */
export const subscribers = pgTable("subscribers", {
  id: serial().primaryKey(),
  email: text().notNull().unique(),
  frequency: text({ enum: ["instant", "daily", "weekly"] }).notNull(),
  topics: jsonb().$type<string[]>().notNull(),
  token: text().notNull().unique(),
  confirmedAt: when(),
  unsubscribedAt: when(),
  lastSentAt: when(),
  createdAt: now(),
});

/* ---------- optional player accounts ---------- */
export const accounts = pgTable("accounts", {
  id: uuid().primaryKey().defaultRandom(),
  username: text().notNull(),
  /** Lower-case username, so names differing only in case cannot coexist. */
  usernameKey: text().notNull().unique(),
  email: text().unique(),
  passwordHash: text().notNull(),
  /** Opens the admin dashboard. Granted from the dashboard itself, never at sign-up. */
  admin: boolean().notNull().default(false),
  /** Shows the owner symbol. Held by the first account given admin access. */
  owner: boolean().notNull().default(false),
  /** `art:<type>:<id>` for an official portrait, or `up:<hash>` for an uploaded picture. */
  avatar: text(),
  /** Set when an admin stops the account from posting. Its saved progress still works. */
  blockedAt: timestamp({ withTimezone: true }),
  createdAt: now(),
});
const accountId = () => uuid().notNull().references(() => accounts.id, { onDelete: "cascade" });
/** Only hashes of session and reset tokens are stored. */
export const accountSessions = pgTable("account_sessions", { tokenHash: text().primaryKey(), accountId: accountId(), expiresAt: timestamp({ withTimezone: true }).notNull() }, (t) => [index("account_sessions_account_idx").on(t.accountId)]);
export const accountResets = pgTable("account_resets", { tokenHash: text().primaryKey(), accountId: accountId(), expiresAt: timestamp({ withTimezone: true }).notNull() }, (t) => [index("account_resets_account_idx").on(t.accountId)]);
export const accountProgress = pgTable("account_progress", { accountId: accountId().primaryKey(), data: jsonb().$type<Tracker>().notNull(), revision: integer().notNull().default(1), updatedAt: now() });
/** Shared counters, so sign-in limits hold across server instances. Keys are hashed. */
export const authLimits = pgTable("auth_limits", { key: text().primaryKey(), count: integer().notNull(), resetAt: timestamp({ withTimezone: true }).notNull() });
export const accountPictures = pgTable("account_pictures", { accountId: accountId().primaryKey(), hash: text().notNull(), webp: text().notNull() });

/* ---------- community ---------- */
/** Posts outlive a deleted account, without its name. `removedAt` is set by an admin and can be undone. */
const post = () => ({ authorId: uuid().references(() => accounts.id, { onDelete: "set null" }), body: text().notNull(), createdAt: now(), editedAt: timestamp({ withTimezone: true }), removedAt: timestamp({ withTimezone: true }) });
export const threads = pgTable("threads", { id: serial().primaryKey(), channel: text().notNull(), title: text().notNull(), ...post(), pinned: boolean().notNull().default(false), locked: boolean().notNull().default(false), lastPostAt: now() }, (t) => [index("threads_channel_idx").on(t.channel, t.lastPostAt), index("threads_author_idx").on(t.authorId)]);
export const replies = pgTable("replies", { id: serial().primaryKey(), threadId: integer().notNull().references(() => threads.id, { onDelete: "cascade" }), ...post() }, (t) => [index("replies_thread_idx").on(t.threadId, t.id), index("replies_author_idx").on(t.authorId)]);
export const reports = pgTable("reports", { id: serial().primaryKey(), threadId: integer().references(() => threads.id, { onDelete: "cascade" }), replyId: integer().references(() => replies.id, { onDelete: "cascade" }), reporterId: accountId(), reason: text().notNull(), createdAt: now(), resolvedAt: timestamp({ withTimezone: true }) }, (t) => [index("reports_open_idx").on(t.resolvedAt), index("reports_reporter_idx").on(t.reporterId)]);

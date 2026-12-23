import type { Boss, Dataset, DropSource, Item, Material, Torment } from "./types";

/**
 * Farming logic. Pure functions, used on the server, in the planner and in tests.
 *
 * Blizzard publishes no drop rates, so every score here is an estimate built from
 * pool size, key cost and the reported Mythic weighting. Nothing returns a drop chance.
 */
export type FarmData = Pick<Dataset, "items" | "bosses" | "materials" | "drops">;

export interface FarmIndex {
  item: Map<string, Item>;
  boss: Map<string, Boss>;
  material: Map<string, Material>;
  byItem: Map<string, DropSource[]>;
  byBoss: Map<string, DropSource[]>;
}
export function indexFarm(d: FarmData): FarmIndex {
  const group = (k: "itemId" | "bossId") => {
    const m = new Map<string, DropSource[]>();
    for (const x of d.drops) m.set(x[k], [...(m.get(x[k]) ?? []), x]);
    return m;
  };
  return {
    item: new Map(d.items.map((i) => [i.id, i])),
    boss: new Map(d.bosses.map((b) => [b.id, b])),
    material: new Map(d.materials.map((m) => [m.id, m])),
    byItem: group("itemId"),
    byBoss: group("bossId"),
  };
}

/** "Lair, Region", without the filler region of roaming bosses. */
export const placeOf = (b: Boss) => (!b.region || b.region === "Any" ? b.location : `${b.location}, ${b.region}`);

const usable = (i: Item | undefined, classId?: string) => !!i && (!classId || !i.classes.length || i.classes.includes(classId));
const LAIR = new Set(["initiate", "greater"]);

/** Confirmed Uniques in a boss pool that a class can use. */
export function poolSize(ix: FarmIndex, bossId: string, classId?: string) {
  return (ix.byBoss.get(bossId) ?? []).filter((d) => d.confidence === "confirmed" && usable(ix.item.get(d.itemId), classId)).length;
}
/** 1 (rare key) to 5 (plentiful). The scarcest requirement decides. */
export function keyEase(ix: FarmIndex, boss: Boss) {
  return Math.min(...boss.materials.map((m) => (ix.material.get(m.materialId)?.ease ?? 1) / Math.max(1, m.qty > 10 ? 1 : m.qty)));
}

export type Role = "overall" | "budget" | "sustained" | "alternative" | "highest";
export const ROLE_LABEL: Record<Role, string> = {
  overall: "Best overall",
  budget: "Best on a budget",
  sustained: "Best for long sessions",
  alternative: "Alternative",
  highest: "Highest potential",
};
export interface Recommendation {
  role: Role;
  bossId: string;
  score: number;
  reason: string;
  basis: "estimated" | "reported";
}
export type FarmKind = "targeted" | "reported" | "general" | "iconic" | "none";
export interface FarmPlan {
  kind: FarmKind;
  recommendations: Recommendation[];
  note: string;
}

interface Candidate { boss: Boss; share: number; ease: number; via: "pool" | "choice" | "any"; confidence: "confirmed" | "reported" }

/** Where to farm one item, with a reason for each pick. */
export function recommend(ix: FarmIndex, itemId: string, classId?: string): FarmPlan {
  const item = ix.item.get(itemId);
  if (!item) return { kind: "none", recommendations: [], note: "Unknown item." };
  if (!["unique", "mythic", "charm", "seal"].includes(item.kind)) return { kind: "none", recommendations: [], note: item.acquisition[0] ?? "Not dropped by bosses." };

  const sources = ix.byItem.get(itemId) ?? [];
  const confirmed = sources.filter((s) => s.confidence === "confirmed");
  const used = confirmed.length ? confirmed : sources;
  const list: Candidate[] = used.map((s) => {
    const boss = ix.boss.get(s.bossId)!;
    return { boss, share: 1 / Math.max(1, poolSize(ix, boss.id, classId) + (s.confidence === "reported" ? 1 : 0)), ease: keyEase(ix, boss), via: "pool", confidence: s.confidence };
  });
  let kind: FarmKind = confirmed.length ? "targeted" : list.length ? "reported" : "none";
  let note = "";

  if (item.kind === "mythic") {
    kind = "iconic";
    note = "Iconic Mythics can come from any lair boss, so key cost and the reported Mythic rate decide where to go.";
    for (const boss of ix.boss.values()) if (LAIR.has(boss.categoryId) || boss.categoryId === "superior") list.push({ boss, share: 0.05 * boss.mythicWeight, ease: keyEase(ix, boss), via: "any", confidence: "confirmed" });
  } else if (!list.length && item.pools.includes("general")) {
    kind = "general";
    note = "In the shared pool that every lair boss can drop from. No single boss targets it, so farm the cheapest.";
    for (const boss of ix.boss.values()) if (LAIR.has(boss.categoryId)) list.push({ boss, share: 0.5 / Math.max(1, poolSize(ix, boss.id, classId)), ease: keyEase(ix, boss), via: "any", confidence: "confirmed" });
  } else if (kind === "targeted") {
    // Belial's hoard lets you choose a lair boss's pool.
    const lair = list.filter((c) => LAIR.has(c.boss.categoryId));
    const belial = ix.boss.get("belial");
    if (lair.length && belial) list.push({ boss: belial, share: Math.max(...lair.map((c) => c.share)), ease: keyEase(ix, belial), via: "choice", confidence: "confirmed" });
  }
  if (!list.length) {
    return {
      kind: "none",
      recommendations: [],
      note: item.pools.includes("world") ? "A random world drop. No boss targets it." : "No verified drop source yet, so we don't recommend a boss.",
    };
  }

  const keys = (b: Boss) => b.materials.map((m) => `${m.qty} ${ix.material.get(m.materialId)?.name ?? m.materialId}`).join(" + ");
  const nSources = (b: Boss) => Math.min(...b.materials.map((m) => ix.material.get(m.materialId)?.sources.length ?? 0));
  const why = (c: Candidate): string => {
    if (c.via === "choice") return `Choose ${ix.boss.get(list.find((x) => x.via === "pool")!.boss.id)!.name}'s pool before opening the hoard. It guarantees an Ancestral Unique for ${keys(c.boss)}.`;
    if (c.via === "any") return item.kind === "mythic" ? `${c.boss.mythicNote} Costs ${keys(c.boss)}.` : `Costs ${keys(c.boss)} and shares the general pool with every other lair.`;
    const n = poolSize(ix, c.boss.id, classId);
    return `${c.confidence === "reported" ? "Reported by guides but not confirmed. " : ""}${n ? `One of ${n} Uniques in the pool${classId ? " your class can use" : ""}. ` : ""}Costs ${keys(c.boss)}.`;
  };
  const rec = (role: Role, c: Candidate, score: number, extra = ""): Recommendation => ({ role, bossId: c.boss.id, score: Math.round(score * 1000) / 1000, reason: why(c) + extra, basis: c.confidence === "reported" ? "reported" : "estimated" });
  const best = (f: (c: Candidate) => number) => [...list].sort((a, b) => f(b) - f(a) || a.boss.name.localeCompare(b.boss.name))[0];

  const overall = (c: Candidate) => c.share * Math.sqrt(c.ease);
  const budget = (c: Candidate) => c.ease * 10 + c.share;
  const sustained = (c: Candidate) => c.share * c.ease * (1 + nSources(c.boss) / 6);
  const highest = (c: Candidate) => c.share * c.boss.mythicWeight;

  const recommendations = [
    rec("overall", best(overall), overall(best(overall))),
    rec("budget", best(budget), budget(best(budget))),
    rec("sustained", best(sustained), sustained(best(sustained)), ` Its key has ${nSources(best(sustained).boss)} repeatable source${nSources(best(sustained).boss) === 1 ? "" : "s"}.`),
    rec("highest", best(highest), highest(best(highest))),
  ];
  const taken = new Set(recommendations.map((r) => r.bossId));
  const alt = [...list].sort((a, b) => overall(b) - overall(a)).find((c) => !taken.has(c.boss.id));
  if (alt) recommendations.push(rec("alternative", alt, overall(alt)));
  if (!note) note = kind === "reported" ? "Guides disagree or only one reports this source, so treat it as unconfirmed." : "";
  return { kind, recommendations, note };
}

export const bestBoss = (plan: FarmPlan) => plan.recommendations.find((r) => r.role === "overall")?.bossId;

export function tormentAdvice(item: Item): { label: string; why: string } {
  if (item.rarity === "mythic") return { label: "VI+", why: "Quality weights rise sharply from Torment VI. Go as high as you can while kills stay quick." };
  if (["unique", "charm", "seal"].includes(item.kind)) return { label: "I+, fastest", why: "The first Unique in a hoard comes from the boss's pool at every Torment, so speed matters more than difficulty. Climb only when you want an Ancestral copy." };
  return { label: "Any", why: "Not tied to a Torment tier." };
}

/* ---------- planner ---------- */
export interface PlanInput { itemId: string; requirement: "required" | "recommended" | "optional" }
export interface PlanStop {
  bossId: string;
  itemIds: string[];
  /** Items a player could also pick up here, but which another stop already covers. */
  also: string[];
  materials: { materialId: string; name: string; qty: number }[];
  score: number;
  reason: string;
}
export interface FarmingPlan { stops: PlanStop[]; unfarmable: { itemId: string; note: string }[]; anyLair: string[] }

const WEIGHT = { required: 3, recommended: 1.5, optional: 0.75 };

/**
 * Greedy set cover: each step takes the boss that covers the most weighted missing
 * items for its key cost, so bosses with several wanted items come first.
 */
export function buildPlan(ix: FarmIndex, wanted: PlanInput[], owned: Set<string>, classId?: string): FarmingPlan {
  const missing = new Map<string, PlanInput>();
  for (const w of wanted) {
    const prev = missing.get(w.itemId);
    if (!owned.has(w.itemId) && (!prev || WEIGHT[w.requirement] > WEIGHT[prev.requirement])) missing.set(w.itemId, w);
  }
  const unfarmable: FarmingPlan["unfarmable"] = [];
  const anyLair: string[] = [];
  const at = new Map<string, Set<string>>();
  for (const id of missing.keys()) {
    const plan = recommend(ix, id, classId);
    if (plan.kind === "none") unfarmable.push({ itemId: id, note: plan.note });
    else if (plan.kind === "general" || plan.kind === "iconic") anyLair.push(id);
    else for (const s of ix.byItem.get(id) ?? []) if (plan.kind === "reported" || s.confidence === "confirmed") at.set(s.bossId, (at.get(s.bossId) ?? new Set()).add(id));
  }
  const stops: PlanStop[] = [];
  const left = new Set([...at.values()].flatMap((s) => [...s]));
  const value = (bossId: string, ids: string[]) => {
    const boss = ix.boss.get(bossId)!;
    const total = ids.reduce((n, id) => n + WEIGHT[missing.get(id)!.requirement], 0);
    return (total / Math.sqrt(Math.max(1, poolSize(ix, bossId, classId)))) * Math.sqrt(keyEase(ix, boss)) * (ids.length > 1 ? 1 + 0.25 * (ids.length - 1) : 1);
  };
  while (left.size) {
    const ranked = [...at].map(([bossId, ids]) => ({ bossId, ids: [...ids].filter((i) => left.has(i)) })).filter((x) => x.ids.length).map((x) => ({ ...x, score: value(x.bossId, x.ids) })).sort((a, b) => b.score - a.score || a.bossId.localeCompare(b.bossId));
    const top = ranked[0];
    const boss = ix.boss.get(top.bossId)!;
    const also = [...at.get(top.bossId)!].filter((i) => !left.has(i));
    for (const i of top.ids) left.delete(i);
    const n = top.ids.length;
    stops.push({
      bossId: top.bossId,
      itemIds: top.ids.sort((a, b) => WEIGHT[missing.get(b)!.requirement] - WEIGHT[missing.get(a)!.requirement]),
      also,
      materials: boss.materials.map((m) => ({ materialId: m.materialId, name: ix.material.get(m.materialId)?.name ?? m.materialId, qty: m.qty })),
      score: top.score,
      reason: n > 1 ? `${n} missing items share this pool, so every key works toward all of them.` : `The only missing item here. ${poolSize(ix, top.bossId, classId) || "No"} Uniques in the pool are usable by your class.`,
    });
  }
  return { stops, unfarmable, anyLair };
}

/* ---------- Torment optimizer ---------- */
export type Goal = "any" | "ancestral" | "mythic";
export interface OptimizerInput {
  torments: { id: number; killSeconds: number | null }[];
  betweenSeconds: number;
  /** null = not limited by keys */
  keys: number | null;
  keysPerRun: number;
  hours: number;
  goal: Goal;
}
export interface OptimizerRow {
  tormentId: number;
  killSeconds: number;
  estimated: boolean;
  runsPerHour: number;
  keysPerHour: number;
  runs: number;
  minutes: number;
  /** Hoards opened. */
  opportunities: number;
  /** Quality weight relative to Torment I, never a drop chance. */
  quality: number;
  score: number;
  efficiency: number;
}
export interface OptimizerResult { rows: OptimizerRow[]; best: OptimizerRow | null; limitedBy: "time" | "keys"; reasoning: string[] }

const MIN_KILL = 5;

export function optimize(torments: Torment[], input: OptimizerInput): OptimizerResult {
  const known = input.torments.filter((t) => t.killSeconds && t.killSeconds > 0).map((t) => ({ t: torments.find((x) => x.id === t.id)!, s: t.killSeconds! })).filter((x) => x.t);
  if (!known.length) return { rows: [], best: null, limitedBy: "time", reasoning: ["Enter at least one kill time to get a recommendation."] };
  const base = torments[0];
  const weight = (t: Torment) => (input.goal === "any" ? 1 : input.goal === "ancestral" ? t.ancestral / base.ancestral : t.mythic / base.mythic);

  // Between two known times, follow monster Life on a log scale. Outside them, scale with Life directly.
  const pts = known.map((k) => ({ hp: k.t.hpScalar, s: k.s })).sort((a, b) => a.hp - b.hp);
  const estimate = (hp: number) => {
    const hi = pts.find((k) => k.hp >= hp);
    const lo = pts.filter((k) => k.hp <= hp).at(-1);
    if (!hi) return lo!.s * (hp / lo!.hp);
    if (!lo) return hi.s * (hp / hi.hp);
    return hi.hp === lo.hp ? lo.s : lo.s * (hi.s / lo.s) ** (Math.log(hp / lo.hp) / Math.log(hi.hp / lo.hp));
  };

  const rows = input.torments.flatMap((r): OptimizerRow[] => {
    const t = torments.find((x) => x.id === r.id);
    if (!t) return [];
    let kill = r.killSeconds;
    const estimated = !kill || kill <= 0;
    if (estimated) {
      kill = Math.max(MIN_KILL, estimate(t.hpScalar));
    }
    const cycle = kill! + input.betweenSeconds;
    const runsPerHour = 3600 / cycle;
    const byTime = Math.floor(runsPerHour * input.hours);
    const byKeys = input.keys === null ? Infinity : Math.floor(input.keys / Math.max(1, input.keysPerRun));
    const runs = Math.min(byTime, byKeys);
    const quality = weight(t);
    return [{ tormentId: t.id, killSeconds: Math.round(kill!), estimated, runsPerHour, keysPerHour: runsPerHour * input.keysPerRun, runs, minutes: (runs * cycle) / 60, opportunities: runs, quality, score: runs * quality, efficiency: 0 }];
  });
  const top = Math.max(...rows.map((r) => r.score), 0);
  for (const r of rows) r.efficiency = top ? r.score / top : 0;
  const best = top ? [...rows].sort((a, b) => b.score - a.score || a.minutes - b.minutes || a.tormentId - b.tormentId)[0] : null;
  const limitedBy = best && input.keys !== null && best.runs === Math.floor(input.keys / Math.max(1, input.keysPerRun)) && best.minutes < input.hours * 60 * 0.98 ? "keys" : "time";
  const reasoning: string[] = [];
  if (best) {
    const name = (id: number) => torments.find((t) => t.id === id)!.name;
    const hardest = rows[rows.length - 1];
    if (limitedBy === "keys") reasoning.push(`Your keys run out after ${best.runs} runs (about ${Math.round(best.minutes)} minutes), so the value of each key matters more than speed.`);
    else reasoning.push(`Time is the limit: ${name(best.tormentId)} fits ${best.runs} runs into your session.`);
    if (hardest.tormentId !== best.tormentId) {
      const ratio = hardest.runsPerHour ? best.runsPerHour / hardest.runsPerHour : 0;
      reasoning.push(`${name(hardest.tormentId)} gives ${ratio >= 1.05 ? `${ratio.toFixed(1)}× fewer runs per hour` : "about the same pace"}${input.goal === "any" ? ", and higher Torments don't add to the guaranteed Unique" : `, and its ${(hardest.quality / best.quality).toFixed(1)}× better quality weight doesn't make up for it`}.`);
    }
    if (input.goal !== "any") reasoning.push("Quality weights come from the game client's difficulty table. The table doesn't label them, so use this to compare Torments, not as a drop chance.");
    if (rows.some((r) => r.estimated)) reasoning.push("Kill times you left blank are estimated from monster Life at each Torment. Enter your own for a better answer.");
  } else reasoning.push("You don't have enough keys or time for a single run.");
  return { rows, best, limitedBy, reasoning };
}

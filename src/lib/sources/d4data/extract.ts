import fs from "node:fs";
import path from "node:path";
import type { ClassTrees, Mercenary, ParagonNode, RawItem, Skill, Torment, Tree, TreeNode, WarPlan } from "@/lib/types";
import { evaluate, gameHash, looseKey, renderGameText, slugify, type Resolve } from "./text";

/* eslint-disable @typescript-eslint/no-explicit-any -- the upstream JSON is untyped */
const CLASS_ORDER = ["sorcerer", "druid", "barbarian", "rogue", "necromancer", "spiritborn", "paladin", "warlock"];
const BOARD_PREFIX: Record<string, string> = {
  sorcerer: "Sorc", druid: "Druid", barbarian: "Barb", rogue: "Rogue", necromancer: "Necro", spiritborn: "Spirit", paladin: "Paladin", warlock: "Warlock",
};
const TREE_FILE: Record<string, string> = { paladin: "Paladin_NEW" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const round = (n: number | undefined) => Math.round((n ?? 0) * 1e5) / 1e5;

export interface GameExtract {
  items: RawItem[];
  skills: Skill[];
  torments: Torment[];
  trees: ClassTrees[];
  mercenaries: Mercenary[];
  warPlans: WarPlan[];
}

/** Reads a checkout of DiabloTools/d4data (`json/` directory). Pure: no network. */
export class D4DataReader {
  private dirs = new Map<string, Map<string, string>>();
  private formulas = new Map<string, any>();
  private attribs = new Map<number, { name: string; param: number }>();
  private attribText: Record<string, string>;
  private powerCache = new Map<string, any>();

  constructor(private root: string) {
    for (const e of this.meta("GameBalance", "AttributeFormulas").ptData[0].tEntries) this.formulas.set(e.tHeader.szName, e);
    const raw = JSON.parse(fs.readFileSync(path.join(root, "..", "attributes.json"), "utf8"));
    for (const a of Object.values<any>(raw)) this.attribs.set(a.eAttrib, { name: a.name, param: a.eParameterType });
    this.attribText = this.strings("AttributeDescriptions");
  }

  private dir(rel: string) {
    let m = this.dirs.get(rel);
    if (!m) {
      m = new Map(fs.readdirSync(path.join(this.root, rel)).map((f) => [f.toLowerCase(), f]));
      this.dirs.set(rel, m);
    }
    return m;
  }
  private read(rel: string, file: string): any | null {
    const f = this.dir(rel).get(file.toLowerCase());
    return f ? JSON.parse(fs.readFileSync(path.join(this.root, rel, f), "utf8")) : null;
  }
  private static EXT: Record<string, string> = {
    GameBalance: "gam", Item: "itm", Affix: "aff", Aspect: "asp", SkillKit: "skl", Power: "pow", ParagonBoard: "pbd", ParagonNode: "pgn",
    ParagonGlyph: "gph", ParagonGlyphAffix: "gaf", ParagonThreshold: "pth", SetItemBonus: "set",
  };
  meta(group: string, name: string): any | null {
    return this.read(`base/meta/${group}`, `${name}.${D4DataReader.EXT[group]}.json`);
  }
  list(group: string): string[] {
    const ext = `.${D4DataReader.EXT[group]}.json`;
    return [...this.dir(`base/meta/${group}`).values()].filter((f) => f.endsWith(ext) && !f.startsWith("Axe Bad")).map((f) => f.slice(0, -ext.length)).sort();
  }
  strings(name: string): Record<string, string> {
    const d = this.read("enUS_Text/meta/StringList", `${name}.stl.json`);
    return Object.fromEntries((d?.arStrings ?? []).map((s: any) => [s.szLabel, s.szText]));
  }
  private clean = (s: string | undefined) => renderGameText(s ?? "", () => null).replace(/<\/?[nk]>/g, "").replace(/\s+/g, " ").trim();
  private classes(f: number[] | undefined): string[] {
    const on = CLASS_ORDER.filter((_c, i) => f?.[i]);
    return on.length === CLASS_ORDER.length ? [] : on;
  }

  /* ---- numbers ---- */
  private formulaSource(attr: any): string | null {
    const named = attr.gbidFormula?.name;
    if (named) {
      const ranges = this.formulas.get(named)?.arRanges;
      return ranges?.length ? ranges[ranges.length - 1].tFormula.value : null;
    }
    return attr.szAttributeFormula?.value ?? null;
  }
  /** A number, or "lo–hi" for a rolled range, or null when not resolvable. */
  private attrValue(attr: any, statics: number[] = [], maxRank = 1, scale = 1): number | string | null {
    const src = this.formulaSource(attr);
    if (!src) return null;
    const run = (hi: boolean) =>
      evaluate(src.replace(/PowerTag\.([\w]+)\."Script Formula (\d+)"/g, "PT.$1.$2"), (name, args) => {
        const fn = name.toLowerCase();
        if (args) {
          if (fn === "currentlegendaryrank") return hi ? maxRank : 1;
          if (fn === "sharedrandomfloat") return 0;
          if (fn.startsWith("floatrandomrangewithinterval")) return args[hi ? 2 : 1] ?? NaN;
          if (fn.startsWith("floatrangewithinterval")) return args[hi ? 3 : 2] ?? NaN;
          if (fn.startsWith("randomint") || fn === "floatrandomrange" || fn.startsWith("randomfloat")) return args[hi ? 1 : 0] ?? NaN;
          return NaN;
        }
        const sv = /^(?:Static_Value_|StaticValue)(\d+)$/i.exec(name);
        if (sv) return statics[+sv[1]] ?? NaN;
        const pt = /^PT\.(\w+)\.(\d+)$/.exec(name);
        if (pt) return pt[1].startsWith("S10ChaosTuning") ? 0 : this.scriptFormula(pt[1], +pt[2]);
        return NaN;
      });
    const lo = run(false) * scale;
    const hi = run(true) * scale;
    if (Number.isNaN(lo) || Number.isNaN(hi)) return null;
    const r = (n: number) => String(Math.round(n * 10000) / 10000);
    return lo === hi ? lo : `${r(lo)}–${r(hi)}`;
  }
  private power(name: string) {
    if (!this.powerCache.has(name)) this.powerCache.set(name, this.meta("Power", name));
    return this.powerCache.get(name);
  }
  /** Script formula at skill rank 1 with no modifiers active. */
  private scriptFormula(power: string, n: number, depth = 0): number {
    const src = this.power(power)?.ptScriptFormulas?.[n]?.tFormula?.value;
    if (!src || depth > 12) return NaN;
    return this.evalPower(power, src, depth + 1);
  }
  private evalPower(power: string, src: string, depth = 0): number {
    return evaluate(src, (name, args) => {
      if (args) {
        if (name === "Table") return 1; // rank 1 scalar
        return /^(is|has)|enabled$/i.test(name) ? 0 : NaN;
      }
      const sf = /^SF_(\d+)$/.exec(name);
      if (sf) return this.scriptFormula(power, +sf[1], depth);
      if (/^Mod\./.test(name)) return 0;
      if (name === "sLevel") return 1;
      // Character attributes: nothing equipped, so every bonus is zero.
      return /_/.test(name) && !/Weapon|Hitpoints|Level/i.test(name) ? 0 : NaN;
    });
  }
  private powerResolver(power: string): Resolve {
    return (token) => {
      const p = this.power(power);
      if (!p) return null;
      const t = token.trim();
      const num = (n: number) => (Number.isFinite(n) && n !== 0 ? n : null);
      let m;
      if ((m = /^SF_(\d+)$/.exec(t))) return num(this.scriptFormula(power, +m[1]));
      if ((m = /^(payload|dot|buffduration):(\w+)$/i.exec(t))) {
        const kind = m[1].toLowerCase();
        const hash = gameHash(m[2]);
        const entry = (kind === "payload" ? p.arPayloads : p.arBuffs)?.find((x: any) => x.dwID === hash);
        if (!entry) return null;
        if (kind === "buffduration") return num(this.evalPower(power, entry.tDuration?.value ?? ""));
        const v = this.evalPower(power, (kind === "payload" ? entry.tDamage : entry.tDOT?.tDamage)?.tHitpointScalar?.value ?? "");
        return v > 0 ? `${Math.round(v * 100)}% weapon` : null;
      }
      if (/^Resource Cost$/i.test(t)) return num(this.evalPower(power, p.arResourceCosts?.[0]?.tInitialCost?.value ?? ""));
      if (/^(Cooldown Time|cooldown)$/i.test(t)) return num(this.evalPower(power, p.tCooldownTime?.value ?? ""));
      if (/^Recharge Time$/i.test(t)) return num(this.evalPower(power, p.tRechargeTime?.value ?? ""));
      if (/^Max Charges$/i.test(t)) return num(this.evalPower(power, p.tMaxCharges?.value ?? ""));
      if (/^Combat Effect Chance$/i.test(t)) {
        const v = this.evalPower(power, p.tCombatEffectChance?.value ?? "");
        return v > 0 ? Math.round(v) : null;
      }
      return null;
    };
  }

  /** Text for one stat line, e.g. "+7.5% Critical Strike Chance". */
  private statText(attr: any, statics?: number[]): string | null {
    const id = attr.eAttribute;
    const def = this.attribs.get(id);
    if (!def) return null;
    const param = attr.nParam;
    let text = this.attribText[def.name];
    let paramName = "";
    if (param !== undefined && param !== -1 && param !== 0) paramName = this.paramNames().get(param) ?? "";
    for (const key of [`${def.name}#${paramName}`, def.name]) if (this.attribText[key]) { text = this.attribText[key]; break; }
    if (!text) return null;
    const needsParam = /VALUE1/.test(text) && /VALUE2/.test(text);
    if (needsParam && !paramName) return null;
    const v = this.attrValue(attr, statics);
    const label = this.paramLabel(paramName);
    if (needsParam && !label) return null;
    const out = renderGameText(text, (tok) => {
      const k = tok.replace("%", "").trim();
      if (k === "VALUE" || k === "VALUE2") return v;
      if (k === "VALUE1") return needsParam ? label : v;
      return null;
    });
    return out || null;
  }
  private params?: Map<number, string>;
  private paramNames() {
    if (!this.params) {
      this.params = new Map();
      for (const p of this.list("SkillKit").filter((s) => !/Warplans|Mercenary/.test(s)))
        for (const e of this.meta("SkillKit", p).arActiveSkillEntries ?? []) {
          const name = e.snoPower?.name;
          const pw = name && this.power(name);
          if (pw) this.params.set(pw.__snoID__, name);
        }
    }
    return this.params;
  }
  private paramLabel(name: string) {
    return name ? this.clean(this.strings(`Power_${name}`).name) : "";
  }

  /* ---- items ---- */
  private affixInfo(name: string) {
    const meta = this.meta("Affix", name);
    const text = this.strings(`Affix_${name}`);
    return { meta, text };
  }
  private affixText(name: string, raw: string | undefined, slotScale = 1): string | undefined {
    const { meta } = this.affixInfo(name);
    // Blizzard's own placeholder text ("(PH) I need a new design!") is not a power.
    if (!raw || !meta || /\(PH\)|\[PH\]/i.test(raw)) return undefined;
    const statics: number[] = meta.arStaticValues ?? [];
    const maxRank = Math.max(1, ...(meta.arMaxLegendaryRanks ?? []));
    const attrs = meta.ptItemAffixAttributes ?? [];
    const passive = meta.snoPassivePower?.name;
    const viaPower = passive ? this.powerResolver(passive) : () => null;
    return renderGameText(raw.replace(/"Static Value (\d+)"/g, "Static_Value_$1"), (tok) => {
      const t = tok.trim().replace(/^Affix\./, "");
      let m;
      if ((m = /^"?Affix[_ ]Value[_ ](\d+)"?$/i.exec(t))) {
        const a = attrs[+m[1] - 1];
        return a ? this.attrValue(a.tAttribute, statics, maxRank, a.bIgnoreLegendaryScaling ? 1 : slotScale) : null;
      }
      if ((m = /^"?Static[_ ]Value[_ ](\d+)"?$/i.exec(t))) return statics[+m[1]] ?? null;
      return viaPower(t);
    });
  }

  private static JUNK = /\[PH\]|\(PH\)|\[ph_|\(DNS\)|Boost|Template|\bTest\b|Bucrani|Wilted Potential|Snake Glaive|Placeholder|DO NOT|Debug|_TEST|REDESIGN/i;
  private static SLOT: Record<string, [string, string]> = {
    Helm: ["Helm", "Helm"], ChestArmor: ["Chest", "Chest Armor"], Gloves: ["Gloves", "Gloves"], Legs: ["Pants", "Pants"], Boots: ["Boots", "Boots"],
    Amulet: ["Amulet", "Amulet"], Ring: ["Ring", "Ring"], Shield: ["Off-hand", "Shield"], Focus: ["Off-hand", "Focus"], FocusBookOffHand: ["Off-hand", "Focus"],
    OffHandTotem: ["Off-hand", "Totem"], Axe: ["Weapon", "Axe"], Axe2H: ["Weapon", "Two-Handed Axe"], Sword: ["Weapon", "Sword"], Sword2H: ["Weapon", "Two-Handed Sword"],
    Mace: ["Weapon", "Mace"], Mace2H: ["Weapon", "Two-Handed Mace"], Mace2HDruid: ["Weapon", "Two-Handed Mace"], Dagger: ["Weapon", "Dagger"], Wand: ["Weapon", "Wand"],
    Staff: ["Weapon", "Staff"], StaffDruid: ["Weapon", "Staff"], StaffSorcerer: ["Weapon", "Staff"], Scythe: ["Weapon", "Scythe"], Scythe2H: ["Weapon", "Two-Handed Scythe"],
    Polearm: ["Weapon", "Polearm"], Quarterstaff: ["Weapon", "Quarterstaff"], Glaive: ["Weapon", "Glaive"], Flail: ["Weapon", "Flail"], Bow: ["Ranged", "Bow"],
    Crossbow2H: ["Ranged", "Crossbow"], Crossbow: ["Ranged", "Hand Crossbow"], Charm: ["Charm", "Charm"], HoradricSeal: ["Seal", "Horadric Seal"],
  };

  /** The game multiplies legendary effects on amulets and two-handed weapons, unless the affix opts out. */
  static slotScale = (type: string) =>
    type === "Amulet" ? 1.5 : /^Two-Handed|^(Staff|Polearm|Quarterstaff|Glaive|Bow|Crossbow)$/.test(type) ? 2 : 1;

  uniques(liveNames: Set<string> | null): RawItem[] {
    const out = new Map<string, RawItem>();
    for (const id of this.list("Item")) {
      if (/^(S10_|S12_|S14_|PTR_|TEST|QST_|Runeword)/i.test(id)) continue;
      const m = this.meta("Item", id);
      if (![2, 4].includes(m.eMagicType)) continue;
      const slot = D4DataReader.SLOT[m.snoItemType?.name];
      if (!slot) continue;
      const text = this.strings(`Item_${id}`);
      const name = this.clean(text.Name);
      if (!name || D4DataReader.JUNK.test(name) || D4DataReader.JUNK.test(id)) continue;
      const slug = slugify(name);
      if (liveNames && !liveNames.has(looseKey(name))) continue;
      const forced = (m.arForcedAffixes ?? []).filter(Boolean).map((a: any) => a.name);
      const powerAffix = forced.find((f: string) => this.strings(`Affix_${f}`).Desc);
      const item: RawItem = {
        id: slug,
        name,
        kind: slot[0] === "Charm" ? "charm" : slot[0] === "Seal" ? "seal" : m.eMagicType === 4 ? "mythic" : "unique",
        rarity: m.eMagicType === 4 ? "mythic" : "unique",
        slot: slot[0],
        type: slot[1],
        classes: this.classes(m.fUsableByClass),
        power: powerAffix && this.affixText(powerAffix, this.strings(`Affix_${powerAffix}`).Desc, D4DataReader.slotScale(slot[1])),
        affixes: [
          ...(m.arInherentAffixes ?? []).map((a: any) => ({ a: a?.name, implicit: true })),
          ...forced.filter((f: string) => f !== powerAffix).map((a: string) => ({ a, implicit: false })),
        ].flatMap(({ a, implicit }) => {
          const af = a && this.meta("Affix", a);
          const lines = (af?.ptItemAffixAttributes ?? []).map((x: any) => this.statText(x.tAttribute, af.arStaticValues)).filter(Boolean) as string[];
          return lines.filter((t) => !t.includes("—")).map((t) => (implicit ? { text: t, implicit } : { text: t }));
        }),
        flavor: this.clean(text.Flavor) || undefined,
        gameId: id,
        acquisition: [],
      };
      const prev = out.get(slug);
      // Same name twice: prefer the entry with a resolved power, then the original id.
      if (!prev || (!prev.power && item.power)) out.set(slug, item);
    }
    return [...out.values()];
  }

  aspects(): RawItem[] {
    const out = new Map<string, RawItem>();
    for (const id of this.list("Aspect")) {
      const affix = this.meta("Aspect", id)?.snoAffix?.name;
      if (!affix) continue;
      const { meta, text } = this.affixInfo(affix);
      const raw = this.clean(text.Name);
      if (!meta || !raw || D4DataReader.JUNK.test(raw) || !text.Desc) continue;
      const name = /^of /i.test(raw) ? `Aspect ${raw}` : /aspect/i.test(raw) ? raw : `${raw} Aspect`;
      const slug = `aspect-${slugify(name.replace(/^Aspect of (the )?|\s*Aspect$/gi, ""))}`;
      if (out.has(slug)) continue;
      out.set(slug, {
        id: slug, name, kind: "aspect", rarity: "legendary", slot: "Aspect", type: "Legendary Aspect", classes: this.classes(meta.fAllowedForPlayerClass),
        power: this.affixText(affix, text.Desc), affixes: [], gameId: id, acquisition: ["Extract from a Legendary at the Occultist, or unlock in the Codex of Power."],
      });
    }
    return [...out.values()];
  }

  misc(): RawItem[] {
    const out: RawItem[] = [];
    const add = (id: string, patch: Partial<RawItem> & Pick<RawItem, "kind" | "rarity" | "slot" | "type">, power?: string) => {
      const t = this.strings(`Item_${id}`);
      const name = this.clean(t.Name);
      if (!name || D4DataReader.JUNK.test(name)) return;
      const slug = (patch.kind === "rune" ? "rune-" : "") + slugify(name);
      if (out.some((o) => o.id === slug)) return;
      out.push({ id: slug, name, classes: [], affixes: [], power, flavor: this.clean(t.Flavor) || undefined, gameId: id, acquisition: [], ...patch });
    };
    for (const id of this.list("Item")) {
      const t = () => this.strings(`Item_${id}`);
      if (/^Rune_(Condition|Effect)_/.test(id)) {
        const s = t();
        const cond = id.includes("Condition");
        const m = this.meta("Item", id);
        add(id, { kind: "rune", rarity: ({ 1: "magic", 2: "rare", 3: "legendary" } as any)[m.eMagicType] ?? "legendary", slot: "Socket", type: cond ? "Rune of Ritual" : "Rune of Invocation" },
          renderGameText((s.RuneDescription ?? s.Description ?? "").replace(/\{s1\}%?/g, "a set amount of").replace("{/c]", ""), () => null) || undefined);
      } else if (/^Gem_\w+_\d+$/.test(id)) add(id, { kind: "gem", rarity: id.startsWith("Gem_Mythic") ? "mythic" : "magic", slot: "Socket", type: "Gem" }, this.gemText(id));
      else if (/^BossSummoning_/.test(id)) add(id, { kind: "boss_key", rarity: "legendary", slot: "Consumable", type: "Lair boss key" }, renderGameText(t().Description ?? "", () => null) || undefined);
      else if (/^CraftingMaterial_/.test(id)) add(id, { kind: "material", rarity: "rare", slot: "Material", type: "Crafting material" }, renderGameText(t().Description ?? "", () => null) || undefined);
    }
    return out;
  }
  private gemText(id: string) {
    const m = this.meta("Item", id);
    const where = ["Weapon", "Armor", "Jewelry"];
    const rows = (m.ptSocketedEffects ?? []).flatMap((e: any) => {
      const lines = (e.ptAttributes ?? []).map((a: any) => this.statText(a)).filter((x: string | null): x is string => !!x && !x.includes("—"));
      return lines.length ? [`${where[e.eSocketTarget ?? 0] ?? "Socket"}: ${lines.join(", ")}`] : [];
    });
    return rows.length ? rows.join("\n") : undefined;
  }

  sets(): RawItem[] {
    return this.list("SetItemBonus").filter((s) => /^Talisman_/.test(s)).flatMap((id) => {
      const name = this.clean(this.strings(`SetItemBonus_${id}`).Name);
      if (!name || D4DataReader.JUNK.test(name)) return [];
      const cls = CLASS_ORDER.find((c) => id.includes(`_${BOARD_PREFIX[c]}`));
      const tiers = (this.meta("SetItemBonus", id).ptTiers ?? []).flatMap((t: any) => {
        const a = t.snoAffix?.name;
        const text = a && this.affixText(a, this.strings(`Affix_${a}`).Desc);
        return text ? [{ need: t.nRequired, text }] : [];
      });
      return [{ id: `set-${slugify(name)}`, name, kind: "set" as const, rarity: "set" as const, slot: "Talisman", type: "Talisman set", classes: cls ? [cls] : [], affixes: [], gameId: id, acquisition: ["Set Charms drop from Torment III and above."], tiers }];
    });
  }

  equipment(): RawItem[] {
    const seen = new Set<string>();
    return Object.entries(D4DataReader.SLOT).flatMap(([type, [slot, label]]) => {
      if (seen.has(label) || ["Charm", "Seal"].includes(slot)) return [];
      seen.add(label);
      const m = this.read("base/meta/ItemType", `${type}.itt.json`);
      return [{ id: `base-${slugify(label)}`, name: label, kind: "equipment" as const, rarity: "normal" as const, slot, type: "Base equipment", classes: this.classes(m?.fUsableByClass), affixes: [], gameId: type, acquisition: ["Drops from monsters, chests and vendors at every rarity."] }];
    });
  }

  /* ---- skills and trees ---- */
  private rewards(file: string): Map<string, any> {
    return new Map(this.meta("GameBalance", file).ptData[0].tEntries.map((e: any) => [e.tHeader.szName, e]));
  }
  private tree(kit: any, rewards: Map<string, any>, classId?: string): Tree {
    const nodes: TreeNode[] = kit.arNodes.map((n: any, i: number): TreeNode => {
      const r = n.gbidReward?.name && rewards.get(n.gbidReward.name);
      const base = { id: i, x: Math.round(n.vPosition?.x ?? 0), y: Math.round(n.vPosition?.y ?? 0), level: n.dwNodeRequiredPlayerLevel ?? 0, ...(n.nExclusiveGroupId > 0 ? { exclusive: n.nExclusiveGroupId } : {}) };
      const p = r?.snoPower?.name;
      if (!p) return { ...base, kind: "hub", name: "", description: "", maxRanks: 0 };
      const t = this.strings(`Power_${p}`);
      const res = this.powerResolver(p);
      const skillName = this.clean(t.name);
      const skillId = classId ? `${classId}-${slugify(skillName)}` : undefined;
      if (r.eType === 1) {
        const mod = (this.power(p)?.arMods ?? []).find((m: any) => m.szName === r.szPowerMod);
        const k = `Mod${mod?.dwModId ?? 0}`;
        return { ...base, kind: /_Side\d/.test(n.gbidReward.name) ? "modifier" : "upgrade", name: this.clean(t[`${k}_Name`]) || skillName, description: renderGameText(t[`${k}_Description`] ?? "", res), skillId, maxRanks: r.dwMaxTalentRanks ?? 1, ...(mod?.hIconNormalOverride ? { icon: mod.hIconNormalOverride } : {}) };
      }
      const passive = !!this.power(p)?.bIsPassive || r.eType === 2;
      return { ...base, kind: passive ? "passive" : "active", name: skillName, description: renderGameText(t.desc ?? "", res), skillId, maxRanks: r.dwMaxTalentRanks ?? 1 };
    });
    const seen = new Set<string>();
    const edges: [number, number][] = [];
    const link = (a: number, b: number) => {
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (a === b || !nodes[a] || !nodes[b] || seen.has(k)) return;
      seen.add(k);
      edges.push([a, b]);
    };
    kit.arConnections.forEach((c: any) => link(c.nIndexNodeA ?? 0, c.nIndexNodeB ?? 0));
    return { nodes, edges };
  }

  skillsAndTrees(): { skills: Skill[]; trees: ClassTrees[] } {
    const rewards = this.rewards("SkillTreeRewards");
    const tags = this.strings("SkillTagNames");
    const skills: Skill[] = [];
    const trees = [...CLASS_ORDER].sort().map((classId): ClassTrees => {
      const i = CLASS_ORDER.indexOf(classId);
      const kit = this.meta("SkillKit", TREE_FILE[classId] ?? cap(classId));
      for (const e of kit.arActiveSkillEntries ?? []) {
        const p = e.snoPower?.name;
        const t = this.strings(`Power_${p}`);
        const name = this.clean(t.name);
        if (!name) continue;
        const pw = this.power(p);
        const main = pw?.tPrimaryTag?.gbidSkillTag?.name as string | undefined;
        const nice = (tag: string) => this.clean(tags[tag]) || tag.replace(/^Skill_(Primary_)?/, "").replace(/_/g, " ");
        skills.push({
          id: `${classId}-${slugify(name)}`, classId, name, category: main ? nice(main) : "Skill", description: renderGameText(t.desc ?? "", this.powerResolver(p)),
          tags: (pw?.arSkillTags ?? []).map((x: any) => x.gbidSkillTag?.name).filter((x: string) => x?.startsWith("Skill_")).map(nice), gameId: p,
        });
      }
      const nodes: Record<string, ParagonNode> = {};
      const boards = this.list("ParagonBoard").filter((b) => b.startsWith(`Paragon_${BOARD_PREFIX[classId]}_`)).map((id) => {
        const b = this.meta("ParagonBoard", id);
        const cells = b.arEntries.map((c: any) => (c?.name ? ((nodes[c.name] ??= this.paragonNode(c.name, i)), c.name as string) : null));
        return { id, name: this.clean(this.strings(`ParagonBoard_${id}`).Name) || "Starting Board", width: b.nWidth, starter: /_0?0$/.test(id), cells };
      });
      return { classId, skillTree: this.tree(kit, rewards, classId), boards, nodes, glyphs: this.glyphs(classId) };
    });
    return { skills, trees };
  }

  private paragonNode(id: string, cls: number): ParagonNode {
    const m = this.meta("ParagonNode", id);
    const type: ParagonNode["type"] = /^StartNode/.test(id) ? "start" : m?.bIsGate ? "gate" : m?.bHasSocket ? "socket" : ({ 2: "magic", 3: "rare", 4: "legendary" } as any)[m?.eRarityOverride] ?? "normal";
    const fallback = { normal: "Attribute node", magic: "Magic node", rare: "Rare node", legendary: "Legendary node", gate: "Board Attachment Gate", socket: "Glyph Socket", start: "Paragon Start" }[type];
    const bonusIdx: number[] = m?.ptBonusAttributeIndices ?? [];
    const lines = (m?.ptAttributes ?? []).map((a: any) => this.statText(a));
    const stats = lines.filter(Boolean).map((s: string) => s.replace(/[+]?<n>—([^<]*)<\/n>\s*/g, "Bonus ")) as string[];
    const passive = m?.snoPassivePower?.name;
    const th = m?.arThresholdSelector?.length ? this.threshold(m.arThresholdSelector, cls) : undefined;
    return {
      id, type, name: this.clean(this.strings(`ParagonNode_${id}`).Name) || (passive && this.clean(this.strings(`Power_${passive}`).name)) || fallback,
      stats: passive ? [renderGameText(this.strings(`Power_${passive}`).desc ?? "", this.powerResolver(passive)), ...stats] : stats,
      ...(bonusIdx.length && th ? { bonus: `Bonus stats at ${th} on the first board` } : {}),
    };
  }
  private threshold(sel: any[], cls: number): string | undefined {
    for (const s of sel) {
      const def = s?.name && this.meta("ParagonThreshold", s.name);
      const t = def?.ptThresholds?.[0];
      if (!t || (def.arUsableByClass && !def.arUsableByClass[cls])) continue;
      const v = evaluate(t.tThresholdValueFormula?.value ?? "", (n) => (n === "ParagonBoardEquipIndex" ? 0 : NaN));
      const stat = ({ 9: "Strength", 10: "Intelligence", 11: "Willpower", 12: "Dexterity" } as any)[t.tThresholdAttribute?.eAttribute] ?? /Strength|Intelligence|Willpower|Dexterity/.exec(s.name)?.[0];
      if (Number.isFinite(v) && stat) return `${v} ${stat}`;
    }
  }
  private glyphs(classId: string) {
    const i = CLASS_ORDER.indexOf(classId);
    const seen = new Set<string>();
    return this.list("ParagonGlyph").flatMap((id) => {
      const m = this.meta("ParagonGlyph", id);
      const name = this.clean(this.strings(`ParagonGlyph_${id}`).Name);
      if (!name || D4DataReader.JUNK.test(name) || !m.fUsableByClass?.[i] || seen.has(name)) return [];
      seen.add(name);
      let threshold: string | undefined;
      const effects = (m.arAffixes ?? []).flatMap((a: any) => {
        const af = a?.name && this.meta("ParagonGlyphAffix", a.name);
        if (!af) return [];
        // Bonuses that go through the paragon power budget cannot be resolved here.
        const scalar = af.gbidPowerBudgetFormula || !af.flStartingBonusScalar ? null : af.flStartingBonusScalar < 1 ? af.flStartingBonusScalar * 100 : af.flStartingBonusScalar;
        const pow = af.snoBonusPassivePower?.name;
        if (af.arThresholdSelector?.length) threshold ??= this.threshold(af.arThresholdSelector, i);
        const raw = this.strings(`ParagonGlyphAffix_${a.name}`).Desc ?? (pow && this.strings(`Power_${pow}`).desc);
        if (!raw) return [];
        const res = pow ? this.powerResolver(pow) : () => null;
        return [renderGameText(raw, (t) => (/GlyphAffixScalar/.test(t) ? scalar : res(t)))];
      });
      return [{ id: slugify(name), name, effects, ...(threshold ? { threshold } : {}) }];
    });
  }
  mercenaries(): Mercenary[] {
    const rewards = this.rewards("SkillTreeRewards");
    return [["BountyHunter", "subo"], ["ShieldBearer", "raheir"], ["BerserkerCrone", "varyana"], ["CursedChild", "aldkin"]].map(([key, id]) => {
      const t = this.strings(`Mercenary_MercenaryClass_${key}`);
      const tree = this.tree(this.meta("SkillKit", `Mercenary_${key}`), rewards);
      const seen = new Set<string>();
      return {
        id, name: cap(id), title: this.clean(t.Title ?? t.Subtitle ?? t.Name) || key.replace(/([a-z])([A-Z])/g, "$1 $2"),
        skills: tree.nodes.filter((n) => n.name && !seen.has(n.name) && seen.add(n.name)).map((n) => ({ id: slugify(n.name), name: n.name, description: n.description, passive: n.kind === "passive" })),
      };
    });
  }
  warPlans(): WarPlan[] {
    const rewards = this.rewards("Warplans_SkillTreeRewards");
    const names: Record<string, string> = { BossLair: "Lair Bosses", General: "General", Helltide: "Helltide", InfernalHordes: "Infernal Hordes", NightmareDungeons: "Nightmare Dungeons", Pit: "The Pit", Seasonal_General: "Seasonal", Undercity: "Undercity", Whispers: "Tree of Whispers" };
    return Object.entries(names).map(([k, name]) => ({ id: slugify(k), name, tree: this.tree(this.meta("SkillKit", `Warplans_${k}`), rewards) }));
  }

  torments(): Torment[] {
    const map = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];
    const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const tiers: any[] = this.meta("GameBalance", "DifficultyTiers").ptData.flatMap((p: any) => p.tEntries);
    const xp = [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1300, 1500, 1700];
    return map.flatMap((nTier, i) => {
      const t = tiers.find((x) => x.nTier === nTier);
      if (!t) throw new Error(`Torment ${roman[i]}: difficulty tier ${nTier} missing`);
      const hp = t.flMonsterHPScalar;
      if (typeof hp !== "number") throw new Error(`Torment ${roman[i]}: no HP scalar`);
      return [{ id: i + 1, name: `Torment ${roman[i]}`, pitTier: nTier, hpScalar: Math.round(hp * 100) / 100, xpBonus: xp[i], ancestral: round(t.flIQMDropChance?.[2]), mythic: round(t.flIQMDropChance?.[5]) }];
    });
  }

  extract(liveNames: Set<string> | null): GameExtract {
    const { skills, trees } = this.skillsAndTrees();
    return {
      items: [...this.uniques(liveNames), ...this.aspects(), ...this.sets(), ...this.misc(), ...this.equipment()],
      skills, trees, torments: this.torments(), mercenaries: this.mercenaries(), warPlans: this.warPlans(),
    };
  }
}

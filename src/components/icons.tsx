import type { Item } from "@/lib/types";

/* Original line art. No game assets are used anywhere on the site. */
const SLOT: Record<string, string> = {
  Helm: "M5 11a7 7 0 0 1 14 0v7l-4 2v-6l-3-2-3 2v6l-4-2v-7Zm7-7V2",
  Chest: "M7 4 4 6l1 5 2-1v10l5 1 5-1V10l2 1 1-5-3-2-2 2h-6L7 4Zm5 3v13",
  Gloves: "M8 21v-6l-3-4 1-1 3 2V5l1.500-.5L11 9V3.500h1.500V9l1-4.500h1.500V10l1-3 1.500.5L16 15v6H8Zm0-3h8",
  Pants: "M7 3h10l1 18h-4l-2-11-2 11H6L7 3Zm0 4h10",
  Boots: "M8 3h6v10l5 3v4H7l1-7V3Zm0 5h6M7 17h12",
  Amulet: "M5 3c0 6 3 9 7 9s7-3 7-9M12 12l-3 4 3 5 3-5-3-4Z",
  Ring: "M12 8a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13Zm0 0L9 5l1.500-2h3L15 5l-3 3Z",
  "Off-hand": "M12 2.500 5 5v7c0 5 3 7.500 7 9.500 4-2 7-4.500 7-9.500V5l-7-2.500Zm0 4V18M8 10h8",
  Weapon: "M19 3 9 13M19 3v4l-9 9-2-2 9-9M6 13l5 5M8.500 15.500 4 20",
  Ranged: "M6 3c8 2 13 7 15 15M6 3l15 15M4 20 17 7M4 20v-4M4 20h4",
  Charm: "M12 3v4M12 7l5 4-2 7H9l-2-7 5-4Zm0 4v4",
  Seal: "M12 3 20 7.500v9L12 21l-8-4.500v-9L12 3Zm0 5-4 4 4 4 4-4-4-4Z",
  Aspect: "M6 4h10a3 3 0 0 1 0 6H8v8a3 3 0 0 1-3-3V6m3 12h9a3 3 0 0 0 3-3M10 7h5",
  Socket: "M12 3 19 9l-7 12L5 9l7-6Zm-7 6h14M9 9l3 12 3-12-3-6-3 6Z",
  Rune: "M7 3h10l2 4v10l-2 4H7l-2-4V7l2-4Zm3 4v10m0-10 5 4-5 2",
  Consumable: "M8 3a5 5 0 1 1 0 10A5 5 0 0 1 8 3Zm3.500 8.500L20 20m-3-3 2-2m-5-1 2-2",
  Material: "M4 10 9 4h6l5 6-3 9H7L4 10Zm0 0h16M9 4l3 15 3-15",
  Talisman: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4 1.500 3.500L17 12l-3.500 1.500L12 17l-1.500-3.500L7 12l3.500-1.500L12 7Z",
};
export const RARITY_VAR: Record<string, string> = Object.fromEntries(["normal", "magic", "rare", "legendary", "unique", "mythic", "set"].map((r) => [r, `var(--color-r-${r})`]));

export function ItemGlyph({ item, slot, rarity = "normal", size = 40 }: { item?: Pick<Item, "slot" | "kind" | "rarity">; slot?: string; rarity?: string; size?: number }) {
  const s = item?.kind === "rune" ? "Rune" : (item?.slot ?? slot ?? "Material");
  const color = RARITY_VAR[item?.rarity ?? rarity];
  return (
    <span aria-hidden className="relative inline-grid shrink-0 place-items-center rounded-[3px] border" style={{ width: size, height: size, borderColor: `color-mix(in srgb, ${color} 55%, #1a1518)`, background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${color} 22%, #120f12), #0d0b0d 80%)`, color }}>
      <svg viewBox="0 0 24 24" width={size * 0.66} height={size * 0.66} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"><path d={SLOT[s] ?? SLOT.Material} /></svg>
    </span>
  );
}

const CLASS: Record<string, string> = {
  barbarian: "M12 21V6M12 6C9 3 5 3 3.500 6c0 3 2 5 5 5l3.500-1M12 6c3-3 7-3 8.500 0 0 3-2 5-5 5L12 10M9 21h6",
  druid: "M12 21v-8M12 13C8 13 6 10 6 6M12 13c4 0 6-3 6-7M6 6 3 4M6 6l1-3M6 9 3 9M18 6l3-2M18 6l-1-3M18 9h3M9 17l3-2 3 2",
  necromancer: "M12 3a7 7 0 0 0-7 7c0 3 1 4 2.500 5v4h9v-4C18 14 19 13 19 10a7 7 0 0 0-7-7ZM9 11h.01M15 11h.01M12 13v2M10 19v2M14 19v2",
  paladin: "M12 2.500 5 5v7c0 5 3 7.500 7 9.500 4-2 7-4.500 7-9.500V5l-7-2.500ZM12 7v9M8.500 10.500h7",
  rogue: "M4 4l9 9M4 4v3l7.500 7.500M20 4l-9 9M20 4v3l-7.500 7.500M8 13l-3 3M16 13l3 3M6 18l-2 2M18 18l2 2",
  sorcerer: "M12 21c-4 0-7-3-7-7 0-5 5-6 5-11 4 2 4 5 3.500 7 1-.5 2-1.500 2-3 2 2 3.500 4 3.500 7 0 4-3 7-7 7Zm0 0c-2 0-3-1.500-3-3s1.500-2.500 3-4.500c1.500 2 3 3 3 4.500s-1 3-3 3Z",
  spiritborn: "M12 21c-1-5-4-8-9-9 4-1 6-3 6-7 2 1 3 3 3 5 0-2 1-4 3-5 0 4 2 6 6 7-5 1-8 4-9 9Zm0-9v4",
  warlock: "M12 3 20 17H4L12 3Zm0 18L4 7h16l-8 14Zm0-11a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
};
export function ClassCrest({ id, color, size = 28 }: { id: string; color?: string; size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0" fill="none" stroke={color ?? "currentColor"} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"><path d={CLASS[id] ?? CLASS.warlock} /></svg>
  );
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const ELEMENT: [RegExp, string][] = [[/fire|pyro|hellfire/i, "#e2703f"], [/cold|frost|ice/i, "#7cc0e6"], [/lightning|shock|storm/i, "#a9a4f5"], [/poison|centipede|swarm/i, "#8dbb52"], [/shadow|darkness|abyss|occult/i, "#a878d8"], [/holy|disciple|zealot|judicator|aura/i, "#e6c667"], [/blood/i, "#d0484f"], [/earth|bear|juggernaut/i, "#b98d5c"]];
export const elementColor = (tags: string[]) => ELEMENT.find(([r]) => tags.some((t) => r.test(t)))?.[1] ?? "#c2b5a8";
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A generated emblem, always the same for the same name, with rotational symmetry. */
export function Sigil({ seed, color = "#c2b5a8", size = 40, round }: { seed: string; color?: string; size?: number; round?: boolean }) {
  const h = hash(seed);
  const fold = 3 + (h % 5);
  const [a, b, c] = [6 + ((h >> 3) % 5), 12 + ((h >> 6) % 5), 17 + ((h >> 9) % 4)];
  const at = (rad: number, deg: number) => `${r1(24 + rad * Math.cos(((deg - 90) * Math.PI) / 180))} ${r1(24 + rad * Math.sin(((deg - 90) * Math.PI) / 180))}`;
  const step = 360 / fold;
  const bend = 8 + ((h >> 12) % 22);
  let arms = "";
  let ring = "";
  for (let i = 0; i < fold; i++) {
    const d = i * step;
    arms += `M${at(a, d)}Q${at(b, d + bend)} ${at(c, d)}M${at(c, d)}L${at(b, d - bend / 1.500)}`;
    ring += `${i ? "L" : "M"}${at(a, d + step / 2)}L${at(b * 0.72, d + step)}`;
  }
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center border ${round ? "rounded-full" : "rounded-[3px]"}`} style={{ width: size, height: size, borderColor: `color-mix(in srgb, ${color} 50%, #1a1518)`, background: `radial-gradient(circle, color-mix(in srgb, ${color} 26%, #120f12), #0d0b0d 85%)` }}>
      <svg viewBox="0 0 48 48" width={size * 0.92} height={size * 0.92} fill="none" stroke={color} strokeWidth="1.900" strokeLinejoin="round" strokeLinecap="round"><path d={arms} /><path d={`${ring}Z`} strokeWidth="1.200" opacity=".75" />{(h >> 15) % 2 ? <circle cx="24" cy="24" r="2.500" fill={color} stroke="none" /> : <circle cx="24" cy="24" r="20.500" strokeWidth=".8" opacity=".5" />}</svg>
    </span>
  );
}

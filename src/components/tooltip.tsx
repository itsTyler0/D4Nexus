"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { bestBoss, placeOf, recommend, tormentAdvice } from "@/lib/farming";
import type { Item } from "@/lib/types";
import { useCodex, type CodexIndex } from "./codex";
import { elementColor, ItemGlyph, Sigil } from "./icons";
import { GameText } from "./text";
import { ChangeBadge, RARITY_LABEL, rarityText } from "./ui";

export type EntityType = "item" | "skill" | "boss";
interface Tip { anchor: DOMRect; body: ReactNode; touch: boolean; href?: string; owner: string }
interface Actions { open: (t: Tip) => void; close: (owner?: string) => void }
/** Split so that opening a tooltip only re-renders the elements that ask who owns it. */
const Act = createContext<Actions>({ open: () => {}, close: () => {} });
const Owner = createContext<string | null>(null);
export const useTipActions = () => useContext(Act);
export const TIP_ID = "game-tooltip";

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const open = useCallback((t: Tip) => { setPos(null); setTip(t); }, []);
  const close = useCallback((owner?: string) => setTip((t) => (owner && t?.owner !== owner ? t : null)), []);

  // Measure, then place beside the anchor on whichever side has room, always inside the viewport.
  useLayoutEffect(() => {
    if (!tip || tip.touch || !box.current) return;
    const { width: w, height: h } = box.current.getBoundingClientRect();
    const pad = 8;
    const [vw, vh] = [document.documentElement.clientWidth, window.innerHeight];
    const a = tip.anchor;
    let left = a.right + pad;
    if (left + w > vw - pad) left = a.left - w - pad;
    let top = a.top - 8;
    if (left < pad) {
      left = Math.min(Math.max(pad, a.left), Math.max(pad, vw - w - pad));
      top = a.bottom + pad + h <= vh - pad ? a.bottom + pad : a.top - h - pad;
    }
    setPos({ left, top: Math.max(pad, Math.min(top, vh - h - pad)) });
  }, [tip]);
  useEffect(() => {
    if (!tip) return;
    const off = () => setTip(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && off();
    window.addEventListener("keydown", key);
    if (!tip.touch) window.addEventListener("scroll", off, { passive: true, capture: true });
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("scroll", off, { capture: true }); };
  }, [tip]);

  const value = useMemo(() => ({ open, close }), [open, close]);
  return (
    <Act.Provider value={value}>
      <Owner.Provider value={tip?.owner ?? null}>{children}</Owner.Provider>
      {tip && createPortal(
        tip.touch ? (
          <div className="fixed inset-0 z-[90] flex items-end bg-black/60" onClick={() => close()}>
            <div role="dialog" aria-modal="true" aria-label="Details" id={TIP_ID} className="max-h-[80dvh] w-full overflow-y-auto rounded-t-lg border-t border-steel bg-panel p-4" onClick={(e) => e.stopPropagation()}>
              <button className="btn float-right ml-2 !px-2" aria-label="Close" onClick={() => close()} autoFocus><X className="size-4" /></button>
              {tip.body}
              {tip.href && <Link href={tip.href} className="btn btn-main clear-both mt-4 w-full" onClick={() => close()}>Open full page</Link>}
            </div>
          </div>
        ) : (
          <div ref={box} role="tooltip" id={TIP_ID} className="pointer-events-none fixed z-[90] max-h-[calc(100dvh-16px)] w-[min(23rem,calc(100vw-16px))] overflow-hidden rounded-[3px] border border-steel bg-[#110e11] p-3.5 shadow-[0_12px_40px_#000c]" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden", animation: "tip-in 110ms ease-out" }}>{tip.body}</div>
        ), document.body)}
    </Act.Provider>
  );
}

/** Hover, focus and tap behaviour for anything with a tooltip. */
export function useTip(body: () => ReactNode, href?: string) {
  const { open, close } = useContext(Act);
  const owner = useContext(Owner);
  const id = useId();
  const touch = useRef(false);
  const show = (el: Element, isTouch: boolean) => { const b = body(); if (b) open({ anchor: el.getBoundingClientRect(), body: b, touch: isTouch, href, owner: id }); return !!b; };
  return {
    "aria-describedby": owner === id ? TIP_ID : undefined,
    onPointerDown: (e: React.PointerEvent) => { touch.current = e.pointerType === "touch"; },
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") show(e.currentTarget, false); },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") close(id); },
    onFocus: (e: React.FocusEvent) => { if (!touch.current && e.currentTarget.matches(":focus-visible")) show(e.currentTarget, false); },
    onBlur: () => { if (!touch.current) close(id); },
    onClick: (e: MouseEvent) => { if (touch.current) { if (show(e.currentTarget, true)) e.preventDefault(); } else close(id); },
  };
}

const Row = ({ k, children }: { k: string; children: ReactNode }) => <div className="flex gap-2"><dt className="w-24 shrink-0 text-dust">{k}</dt><dd className="min-w-0">{children}</dd></div>;

export function ItemTip({ item, c }: { item: Item; c: CodexIndex }) {
  const plan = recommend(c.ix, item.id);
  const boss = c.ix.boss.get(bestBoss(plan) ?? "");
  const drops = c.ix.byItem.get(item.id) ?? [];
  const confirmed = drops.filter((d) => d.confidence === "confirmed").map((d) => c.ix.boss.get(d.bossId)?.name);
  const reported = drops.filter((d) => d.confidence === "reported").map((d) => c.ix.boss.get(d.bossId)?.name);
  const farm = ["unique", "mythic", "charm", "seal"].includes(item.kind);
  const ch = c.raw.changes[`item:${item.id}`];
  return (
    <div className="text-sm leading-snug">
      <div className="flex gap-3"><ItemGlyph item={item} size={46} /><div className="min-w-0"><p className={`font-display text-xl leading-tight ${rarityText(item.rarity)}`}>{item.name}</p><p className="text-ash">{RARITY_LABEL[item.rarity]} {item.type}</p><p className="text-dust">{item.classes.length ? item.classes.map((x) => c.cls.get(x)?.name).join(", ") : "All classes"}</p></div></div>
      {ch && <p className="mt-2"><ChangeBadge {...ch} /></p>}
      {item.affixes.length > 0 && <ul className="mt-2.5 space-y-0.5 border-t border-line pt-2.5">{item.affixes.slice(0, 7).map((a, i) => <li key={i} className={a.implicit ? "text-dust" : "text-ash"}><GameText text={a.text} /></li>)}</ul>}
      {item.power && <p className={`mt-2.5 border-t border-line pt-2.5 ${item.rarity === "mythic" ? "text-[#d9bcf7]" : item.kind === "aspect" || farm ? "text-[#e7c892]" : "text-ash"}`}><GameText text={item.power} /></p>}
      {item.tiers?.map((t) => <p key={t.need} className="mt-2 text-ash"><span className="text-r-set">{t.need} pieces </span><GameText text={t.text} /></p>)}
      {farm ? (
        <dl className="mt-2.5 space-y-0.5 border-t border-line pt-2.5 text-ash">
          <Row k="Drops from">{confirmed.length ? confirmed.join(", ") : reported.length ? `${reported.join(", ")} (reported, unconfirmed)` : plan.kind === "general" || plan.kind === "iconic" ? "Any lair boss" : plan.note}</Row>
          {boss && <><Row k="Farm first"><span className="text-bone">{boss.name}</span></Row><Row k="Key">{boss.materials.map((m) => `${m.qty} ${c.ix.material.get(m.materialId)?.name}`).join(" + ")}</Row><Row k="Torment">{tormentAdvice(item).label} <span className="text-dust">(estimated)</span></Row></>}
        </dl>
      ) : item.acquisition[0] && <p className="mt-2.5 border-t border-line pt-2.5 text-dust">{item.acquisition[0]}</p>}
    </div>
  );
}
function SkillTip({ id, c }: { id: string; c: CodexIndex }) {
  const s = c.skill.get(id);
  if (!s) return null;
  const ch = c.raw.changes[`skill:${id}`];
  return (
    <div className="text-sm leading-snug">
      <div className="flex gap-3"><Sigil seed={s.name} color={elementColor(s.tags)} size={46} /><div><p className="font-display text-xl leading-tight">{s.name}</p><p className="text-ash">{c.cls.get(s.classId)?.name} {s.category} skill</p></div></div>
      {ch && <p className="mt-2"><ChangeBadge {...ch} /></p>}
      <p className="mt-2.5 border-t border-line pt-2.5 text-ash"><GameText text={s.description} /></p>
      <p className="mt-2 text-xs text-dust">Values at rank 1 with no gear.</p>
    </div>
  );
}
function BossTip({ id, c }: { id: string; c: CodexIndex }) {
  const b = c.ix.boss.get(id);
  if (!b) return null;
  return (
    <div className="text-sm leading-snug">
      <div className="flex gap-3"><Sigil seed={b.name} color="#d0484f" size={46} round /><div><p className="font-display text-xl leading-tight">{b.name}</p><p className="text-ash">{placeOf(b)}</p></div></div>
      <dl className="mt-2.5 space-y-0.5 border-t border-line pt-2.5 text-ash"><Row k="Opens with">{b.materials.map((m) => `${m.qty} ${c.ix.material.get(m.materialId)?.name}`).join(" + ")}</Row><Row k="Unique pool">{(c.ix.byBoss.get(id) ?? []).filter((d) => d.confidence === "confirmed").length || "No published list"}</Row><Row k="Mythics">{b.mythicNote}</Row></dl>
    </div>
  );
}

export const hrefOf = (type: EntityType, id: string, classId?: string) => (type === "item" ? `/items/${id}` : type === "boss" ? `/bosses/${id}` : `/classes/${classId ?? ""}#${id}`);

/** Name and/or icon of a game entity, linked to its page, with the shared tooltip. */
export function Entity({ type, id, name, rarity, slot, icon, iconOnly, size = 28, className = "" }: { slot?: string; type: EntityType; id: string; name?: string; rarity?: string; icon?: boolean; iconOnly?: boolean; size?: number; className?: string }) {
  const { codex: c } = useCodex();
  const item = type === "item" ? c?.ix.item.get(id) : undefined;
  const skill = type === "skill" ? c?.skill.get(id) : undefined;
  const label = name ?? item?.name ?? skill?.name ?? (type === "boss" ? c?.ix.boss.get(id)?.name : undefined) ?? id.replace(/^(aspect|rune|set)-/, "").replace(/-/g, " ");
  const href = hrefOf(type, id, type === "skill" ? (skill?.classId ?? id.split("-")[0]) : undefined);
  const tip = useTip(() => (!c ? null : type === "item" ? (item ? <ItemTip item={item} c={c} /> : null) : type === "skill" ? <SkillTip id={id} c={c} /> : <BossTip id={id} c={c} />), href);
  const color = type === "item" ? rarityText(item?.rarity ?? rarity ?? "normal") : "text-bone";
  return (
    <Link href={href} prefetch={false} {...tip} aria-label={iconOnly ? label : undefined} className={`inline-flex max-w-full items-center gap-2 ${iconOnly ? "" : "underline-offset-3 hover:underline"} ${color} ${className}`}>
      {(icon || iconOnly) && (type === "item" ? <ItemGlyph item={item} slot={slot} rarity={rarity} size={size} /> : <Sigil seed={label} color={type === "boss" ? "#d0484f" : elementColor(skill?.tags ?? [])} size={size} round={type === "boss"} />)}
      {!iconOnly && <span className="min-w-0">{label}</span>}
    </Link>
  );
}

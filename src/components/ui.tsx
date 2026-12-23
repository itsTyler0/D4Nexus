import { AlertTriangle, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

export const RARITY_LABEL: Record<string, string> = { normal: "Normal", magic: "Magic", rare: "Rare", legendary: "Legendary", unique: "Unique", mythic: "Mythic Unique", set: "Set" };
export const rarityText = (r: string) => ({ normal: "text-r-normal", magic: "text-r-magic", rare: "text-r-rare", legendary: "text-r-legendary", unique: "text-r-unique", mythic: "text-r-mythic", set: "text-r-set" })[r] ?? "text-bone";

/** `art` is the page's background; the heading then sits low enough to leave the picture in view. */
export function PageHead({ title, children, aside, art, tall }: { title: string; children?: ReactNode; aside?: ReactNode; art?: ReactNode; tall?: boolean }) {
  return (
    <>
      {art}
      <header className={`mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 ${art ? `on-art ${tall ? "pt-52 sm:pt-72" : "pt-24 sm:pt-36"}` : ""}`}>
        <div className="min-w-0"><h1 className="text-4xl sm:text-5xl">{title}</h1>{children && <p className="mt-1.5 max-w-2xl text-ash">{children}</p>}</div>
        {aside}
      </header>
    </>
  );
}
export function Section({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-2xl">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="panel px-5 py-8 text-center"><p className="font-display text-xl">{title}</p>{children && <div className="mx-auto mt-1.5 max-w-lg text-ash">{children}</div>}</div>;
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="flex gap-2.5 rounded-[3px] border border-[#5a4524] bg-[#1d160c] px-3 py-2 text-[#e5cfa3]"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /><div className="min-w-0">{children}</div></div>;
}
const TIER: Record<string, string> = { S: "border-[#b8434d] bg-[#43131a] text-[#ffb9bd]", A: "border-[#a87332] bg-[#35230f] text-[#f3cd95]", B: "border-[#5d7a4c] bg-[#1c2716] text-[#c2dcb1]", C: "border-steel bg-raised text-ash" };
export function Tier({ tier }: { tier: string | null }) {
  return <span title={tier ? `${tier} tier` : "Not ranked by this source"} className={`inline-grid size-8 shrink-0 place-items-center rounded-[3px] border font-display text-lg ${TIER[tier ?? ""] ?? "border-line text-dust"}`}><span className="sr-only">Tier </span>{tier ?? "–"}</span>;
}
const CH: Record<string, [string, string]> = { buff: ["Buffed", "text-ok border-[#3f5a39]"], nerf: ["Nerfed", "text-ember border-[#6b2b30]"], rework: ["Reworked", "text-r-magic border-[#38476d]"], fix: ["Fixed", "text-ash border-line"] };
export function ChangeBadge({ change, patchId, verified, detail }: { change: string; patchId: string; verified: boolean; detail?: string }) {
  const [label, cls] = CH[change] ?? CH.fix;
  return <span className={`tag ${cls}`} title={`${detail ?? ""}${verified ? "" : " Read from the patch notes by software and not yet checked by an editor."}`}>{label} in {patchId}{verified ? "" : " (unchecked)"}</span>;
}
export function Out({ href, children }: { href: string; children: ReactNode }) {
  return <a className="link inline-flex items-center gap-1" href={href} target="_blank" rel="noopener noreferrer">{children}<ExternalLink className="size-3.5" aria-hidden /></a>;
}
export const fmtDate = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) => (d ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts }).format(new Date(d)) : "Date not given");
export const joinList = (l: string[]) => (l.length < 3 ? l.join(" and ") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);

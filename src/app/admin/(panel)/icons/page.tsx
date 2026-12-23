import registry from "@data/generated/icons.json";
import { Section } from "@/components/ui";
import type { IconRegistry } from "@/lib/icon-registry";
import { requireAdmin } from "@/lib/server/auth";

const KIND: Record<string, string> = { class: "Class emblems", skill: "Skills", upgrade: "Skill upgrades", item: "Items", mercskill: "Mercenary skills", boss: "Boss portraits", glyph: "Paragon glyphs" };
export default async function Page() {
  await requireAdmin();
  const r = registry as unknown as IconRegistry;
  const type = (k: string) => k.split(":")[0];
  const have = Map.groupBy(Object.keys(r.icons), type);
  const gone = Map.groupBy(Object.entries(r.missing), ([k]) => type(k));
  return (
    <Section title="Game icons">
      <p className="-mt-2 mb-3 text-ash">Checked for game version {r.gameBuild || "not known"}. Everything listed here shows a lettered tile, or an official image where there is one. The icon sync looks again when the game version changes.</p>
      <div className="space-y-2">
        {Object.entries(KIND).map(([k, label]) => {
          const n = have.get(k)?.length ?? 0, miss = gone.get(k) ?? [];
          return (
            <details key={k} className="panel">
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 p-4"><span className="flex-1 font-medium">{label}</span><span className="num text-ash">{n} of {n + miss.length} have icons</span></summary>
              {miss.length > 0 && <div className="space-y-3 border-t border-line p-4">{[...Map.groupBy(miss, ([, m]) => m.reason)].map(([reason, list]) => <div key={reason}><p>{reason} <span className="num text-dust">{list.length}</span></p><p className="text-sm text-ash">{list.map(([, m]) => m.name).join(", ")}</p></div>)}</div>}
            </details>
          );
        })}
      </div>
    </Section>
  );
}

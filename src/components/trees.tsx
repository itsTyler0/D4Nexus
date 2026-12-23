"use client";
import { RotateCw } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import upgradeIcons from "@data/generated/icon-upgrades.json";
import { iconOf, toIcon } from "@/lib/art";
import type { IconIndex } from "@/lib/icon-registry";
import { setPoints, useTracker } from "@/lib/client/store";
import type { ClassTrees, ParagonNode, Tree, TreeNode, Variant, WarPlan } from "@/lib/types";
import { Graph, type GNode } from "./graph";
import { ArtImage } from "./icons";
import { GameText } from "./text";
import { Notice } from "./ui";

const cache = new Map<string, Promise<ClassTrees>>();
function useTrees(classId: string) {
  const [s, set] = useState<{ id: string; t: ClassTrees | null; err: boolean }>({ id: "", t: null, err: false });
  const [n, retry] = useState(0);
  useEffect(() => {
    let live = true;
    const p = cache.get(classId) ?? fetch(`/api/trees/${classId}`).then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<ClassTrees>; });
    cache.set(classId, p);
    p.then((t) => live && set({ id: classId, t, err: false }), () => { cache.delete(classId); if (live) set({ id: classId, t: null, err: true }); });
    return () => { live = false; };
  }, [classId, n]);
  return { trees: s.id === classId ? s.t : null, error: s.id === classId && s.err, retry: () => retry((x) => x + 1) };
}
function Loading({ error, retry }: { error: boolean; retry: () => void }) {
  return error ? <div className="panel p-6 text-center" role="alert"><p className="font-display text-xl">This viewer didn&apos;t load</p><button className="btn mt-3" onClick={retry}>Try again</button></div> : <div className="skeleton h-[36rem]" role="status" aria-label="Loading" />;
}
const KIND: Record<TreeNode["kind"], string> = { active: "Skill", upgrade: "Skill upgrade", modifier: "Skill modifier", passive: "Passive", hub: "Path node" };
const COLOR: Record<TreeNode["kind"], string> = { active: "#c9414c", upgrade: "#dcb25c", modifier: "#7fa0ef", passive: "#84b07a", hub: "#6b5f66" };
const EMPTY: number[] = [];
const nodeIcon = (n: TreeNode, classId?: string) => (!classId ? null : n.kind === "active" && n.skillId ? iconOf("skill", n.skillId) : n.kind === "upgrade" ? toIcon((upgradeIcons as unknown as IconIndex)[`upgrade:${classId}-${n.id}`]) : null);

function NodeCard({ n, classId, rank, order, children }: { n: TreeNode; classId?: string; rank?: number; order?: number; children?: ReactNode }) {
  const icon = nodeIcon(n, classId);
  return <div className="text-sm leading-snug"><div className="flex gap-3">{icon && <span className="tile tile-icon size-13"><ArtImage art={icon} /></span>}<div className="min-w-0"><p className="font-display text-xl leading-tight">{n.name || KIND[n.kind]}</p><p className="text-ash">{KIND[n.kind]}{n.kind !== "hub" && `, ${rank ?? 0} of ${n.maxRanks} rank${n.maxRanks > 1 ? "s" : ""}`}{order ? `, point ${order}` : ""}</p></div></div>{n.description && <p className="mt-2 text-ash"><GameText text={n.description} /></p>}{children}</div>;
}

/** Shared by the skill tree and War Plans: same node model, same personal planning. */
function TreeViewer({ tree, classId, storeKey, imported, order, highlight, label, unit, note }: { tree: Tree; /** Set for skill trees, whose nodes have game icons. */ classId?: string; storeKey: string; imported?: Record<string, number>; order?: number[]; highlight?: Set<string>; label: string; unit: number; note: ReactNode }) {
  const t = useTracker();
  const [sel, setSel] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const mine = t.points[storeKey] ?? EMPTY;
  const ranks = useMemo(() => { if (imported) return new Map(Object.entries(imported).map(([k, v]) => [Number(k), v])); const m = new Map<number, number>(); for (const id of mine) m.set(id, (m.get(id) ?? 0) + 1); return m; }, [imported, mine]);
  const byId = useMemo(() => new Map(tree.nodes.map((n) => [n.id, n])), [tree]);
  const near = useMemo(() => { const m = new Map<number, number[]>(); for (const [a, b] of tree.edges) { m.set(a, [...(m.get(a) ?? []), b]); m.set(b, [...(m.get(b) ?? []), a]); } return m; }, [tree]);
  const s = q.trim().toLowerCase();
  const nodes = useMemo<GNode[]>(() => tree.nodes.map((n) => {
    const hit = s.length > 1 && n.name.toLowerCase().includes(s);
    const img = nodeIcon(n, classId)?.src;
    return { img, id: String(n.id), x: n.x, y: n.y, r: unit * ({ active: 0.95, upgrade: 0.6, modifier: 0.5, passive: 0.7, hub: 0.25 }[n.kind]), shape: n.kind === "active" || img ? "square" : n.kind === "upgrade" ? "diamond" : "circle", color: COLOR[n.kind], label: n.name, on: (ranks.get(n.id) ?? 0) > 0, lit: n.kind === "active" && !!n.skillId && highlight?.has(n.skillId), ring: hit, dim: s.length > 1 && !hit, text: n.kind === "active" || (n.kind === "passive" && !highlight) ? n.name : undefined };
  }), [tree, classId, ranks, highlight, s, unit]);
  const edges = useMemo(() => tree.edges.map(([a, b]) => [String(a), String(b)] as [string, string]), [tree]);
  const hits = s.length > 1 ? tree.nodes.filter((n) => n.name.toLowerCase().includes(s)) : [];
  const focusNode = hits.length === 1 ? hits[0] : null;
  const node = sel === null ? null : byId.get(sel);
  const rank = node ? (ranks.get(node.id) ?? 0) : 0;
  const spent = [...ranks.values()].reduce((a, b) => a + b, 0);
  const linked = !!node && (node.kind === "active" || (near.get(node.id) ?? []).some((id) => byId.get(id)?.kind === "hub" || (ranks.get(id) ?? 0) > 0));
  const reqs = node ? (near.get(node.id) ?? []).map((id) => byId.get(id)!).filter((x) => x.kind !== "hub" && x.name) : [];
  const add = () => { if (!node) return; const rivals = node.exclusive === undefined ? [] : tree.nodes.filter((x) => x.exclusive === node.exclusive && x.id !== node.id).map((x) => x.id); setPoints(storeKey, [...mine.filter((x) => !rivals.includes(x)), node.id]); };
  const sub = () => { if (!node) return; const i = mine.lastIndexOf(node.id); setPoints(storeKey, mine.filter((_, k) => k !== i)); };
  return (
    <div className="space-y-3">
      {!imported && <Notice>{note}</Notice>}
      <div className="flex flex-wrap items-center gap-3"><input className="field !w-64 max-sm:!w-full" type="search" placeholder="Find a node" aria-label={`Search ${label}`} value={q} onChange={(e) => setQ(e.target.value)} />{s.length > 1 && <span className="num text-ash">{hits.length} found</span>}<span className="num text-ash">{spent} point{spent === 1 ? "" : "s"} {imported ? "in this build" : "in your plan"}</span>{!imported && spent > 0 && <button className="btn" onClick={() => setPoints(storeKey, [])}>Clear my plan</button>}</div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <Graph tall label={label} unit={unit} nodes={nodes} edges={edges} selected={sel === null ? null : String(sel)} onSelect={(id) => setSel(Number(id))} focus={focusNode && { x: focusNode.x - unit * 9, y: focusNode.y - unit * 9, w: unit * 18, h: unit * 18 }} tip={(id) => { const n = byId.get(Number(id)); return n && (n.kind !== "hub" || n.name) ? <NodeCard classId={classId} n={n} rank={ranks.get(n.id)} order={order ? order.indexOf(n.id) + 1 || undefined : undefined} /> : null; }} />
        <div className="space-y-3">
          <div className="panel p-3.5">{node ? <NodeCard classId={classId} n={node} rank={rank}>{reqs.length > 0 && <p className="mt-2 text-dust">Connects to {[...new Set(reqs.map((r) => r.name))].join(", ")}.</p>}{node.exclusive !== undefined && <p className="mt-2 text-dust">Choose one from this group.</p>}{!imported && node.kind !== "hub" && <div className="mt-3 flex items-center gap-2"><button className="btn" disabled={!rank} onClick={sub}>Remove</button><button className="btn btn-main" disabled={rank >= node.maxRanks || !linked} onClick={add}>Add point</button></div>}{!linked && !imported && node.kind !== "hub" && <p className="mt-2 text-[#e5cfa3]">Add a point to a connected node first.</p>}</NodeCard> : <p className="text-ash">Select a node to read it{imported ? "" : " and plan your own points"}. Drag to pan, scroll or pinch to zoom.</p>}</div>
          <ul className="panel grid grid-cols-2 gap-x-3 gap-y-1 p-3.5 text-sm text-ash">{(Object.keys(KIND) as TreeNode["kind"][]).filter((k) => tree.nodes.some((n) => n.kind === k)).map((k) => <li key={k} className="flex items-center gap-2"><span className="size-3 border-2" style={{ borderColor: COLOR[k], borderRadius: k === "active" || k === "upgrade" ? 0 : 9, transform: k === "upgrade" ? "rotate(45deg) scale(.8)" : undefined }} />{KIND[k]}</li>)}<li className="col-span-2">Filled nodes have points{highlight ? ". White outlines are this build's skills." : "."}</li></ul>
          {order && <div className="panel p-3.5"><p className="font-medium">Point order</p><ol className="mt-1 max-h-60 list-decimal overflow-y-auto pl-6 text-sm text-ash">{order.map((id, i) => <li key={i}>{byId.get(id)?.name}</li>)}</ol></div>}
        </div>
      </div>
    </div>
  );
}

export function SkillTree({ classId, variant, sourceName }: { classId: string; variant: Variant; sourceName: string }) {
  const { trees, error, retry } = useTrees(classId);
  const hl = useMemo(() => new Set(variant.skills), [variant]);
  if (!trees) return <Loading error={error} retry={retry} />;
  return <TreeViewer key={classId} classId={classId} tree={trees.skillTree} storeKey={`${classId}:skills`} imported={variant.skillAllocation} order={variant.skillOrder} highlight={hl} label="Skill tree" unit={260} note={<>This is the class&apos;s real current tree with the build&apos;s skills outlined. {sourceName} doesn&apos;t let us import point allocations, so none are shown. You can plan your own here.</>} />;
}
export function WarPlans({ plans, variant, sourceName }: { plans: WarPlan[]; variant: Variant; sourceName: string }) {
  const [id, setId] = useState(plans[0].id);
  const plan = plans.find((p) => p.id === id)!;
  const w = variant.warPlans;
  return (
    <div className="space-y-3">
      {w && <div className="panel p-4"><p className="font-medium">Recommended activities</p><ol className="list-decimal pl-5 text-ash">{w.activities.map((a) => <li key={a}>{a}</li>)}</ol>{w.notes && <p className="mt-2 text-ash">{w.notes}</p>}</div>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Activity">{plans.map((p) => <button key={p.id} className="chip" aria-pressed={p.id === id} onClick={() => setId(p.id)}>{p.name}</button>)}</div>
      <TreeViewer key={id} tree={plan.tree} storeKey={`warplan:${id}`} label={`${plan.name} War Plan`} unit={170} imported={w ? Object.fromEntries(w.nodes.map((n) => [n, 1])) : undefined} note={<>This guide has no War Plans recommendation we can import from {sourceName}. Here is every upgrade in the current season, so you can plan your own.</>} />
    </div>
  );
}

const PCOLOR: Record<ParagonNode["type"], string> = { normal: "#8b8189", magic: "#7fa0ef", rare: "#ecd35a", legendary: "#ee8b3d", gate: "#84b07a", socket: "#e0555c", start: "#e8dfd4" };
const PNAME: Record<ParagonNode["type"], string> = { normal: "Normal node", magic: "Magic node", rare: "Rare node", legendary: "Legendary node", gate: "Board gate", socket: "Glyph socket", start: "Starting node" };
const spin = (i: number, w: number, rot: number): [number, number] => { let x = i % w, y = Math.floor(i / w); for (let r = 0; r < rot; r++) [x, y] = [w - 1 - y, x]; return [x, y]; };

export function Paragon({ classId, variant, sourceName }: { classId: string; variant: Variant; sourceName: string }) {
  const { trees, error, retry } = useTrees(classId);
  if (!trees) return <Loading error={error} retry={retry} />;
  return <ParagonView key={`${classId}/${variant.id}`} trees={trees} variant={variant} sourceName={sourceName} />;
}
function ParagonView({ trees, variant, sourceName }: { trees: ClassTrees; variant: Variant; sourceName: string }) {
  const t = useTracker();
  const { boards, nodes, glyphs } = trees;
  const k = (x: string) => `${trees.classId}:${x}`;
  const imp = variant.paragon;
  const starter = Math.max(0, boards.findIndex((b) => b.starter));
  // Personal plan, packed as numbers: board*10+rotation, board*1000+cell, board*1000+glyph.
  const order = useMemo(() => (imp ? imp.map((p) => ({ b: boards.findIndex((x) => x.id === p.boardId), rot: p.rotation })).filter((x) => x.b >= 0) : (t.points[`${trees.classId}:boards`] ?? [starter * 10]).map((n) => ({ b: Math.floor(n / 10), rot: n % 10 })).filter((x) => boards[x.b])), [imp, boards, t.points, trees.classId, starter]);
  const spent = useMemo(() => new Set(imp ? imp.flatMap((p) => { const b = boards.findIndex((x) => x.id === p.boardId); return p.nodes.map((n) => b * 1000 + n); }) : (t.points[`${trees.classId}:paragon`] ?? [])), [imp, boards, t.points, trees.classId]);
  const gl = new Map(imp ? imp.flatMap((p) => { const g = glyphs.findIndex((x) => x.id === p.glyphId); return g < 0 ? [] : [[boards.findIndex((x) => x.id === p.boardId), g] as const]; }) : (t.points[k("glyphs")] ?? []).map((n) => [Math.floor(n / 1000), n % 1000] as const));
  const [sel, setSel] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [radius, setRadius] = useState(3);
  const [pathOnly, setPath] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const s = q.trim().toLowerCase();
  const node = (key: number) => { const id = boards[Math.floor(key / 1000)]?.cells[key % 1000]; return id ? nodes[id] : undefined; };
  const U = 10, GAP = 26;
  const { gnodes, edges, caps } = useMemo(() => {
    const gnodes: GNode[] = [], edges: [string, string][] = [], caps: { x: number; y: number; text: string }[] = [];
    order.forEach(({ b, rot }, i) => {
      const bd = boards[b], ox = i * GAP * U;
      const sock = bd.cells.findIndex((c) => c && nodes[c]?.type === "socket");
      const [sx, sy] = sock < 0 ? [99, 99] : spin(sock, bd.width, rot);
      caps.push({ x: ox + ((bd.width - 1) / 2) * U, y: -U * 2.2, text: `${i + 1}. ${bd.name}` });
      bd.cells.forEach((c, cell) => {
        const n = c ? nodes[c] : undefined;
        if (!n) return;
        const [x, y] = spin(cell, bd.width, rot), key = b * 1000 + cell, on = spent.has(key) || n.type === "start";
        const hit = s.length > 1 && `${n.name} ${n.stats.join(" ")} ${n.bonus ?? ""}`.toLowerCase().includes(s);
        gnodes.push({ id: String(key), x: ox + x * U, y: y * U, r: U * (n.type === "normal" ? 0.3 : n.type === "legendary" || n.type === "socket" ? 0.48 : 0.38), shape: n.type === "socket" ? "circle" : n.type === "legendary" || n.type === "gate" ? "diamond" : "square", color: PCOLOR[n.type], label: n.name, on, lit: sel === b * 1000 + sock && Math.hypot(x - sx, y - sy) <= radius + 0.3 && cell !== sock, ring: hit, dim: (s.length > 1 && !hit) || (pathOnly && !on) });
        for (const d of [1, bd.width]) if ((d !== 1 || (cell + 1) % bd.width) && bd.cells[cell + d]) edges.push([String(key), String(key + d)]);
      });
    });
    return { gnodes, edges, caps };
  }, [order, boards, nodes, spent, s, sel, radius, pathOnly]);
  const focus = useMemo(() => { const i = order.findIndex((o) => o.b === at); return i < 0 ? null : { x: i * GAP * U - 15, y: -35, w: 230, h: 260 }; }, [at, order]);
  const cur = sel === null ? undefined : node(sel), cb = sel === null ? -1 : Math.floor(sel / 1000);
  const save = (l: { b: number; rot: number }[]) => setPoints(k("boards"), l.map((x) => x.b * 10 + x.rot));
  const reach = sel !== null && [1, -1, 21, -21].some((d) => { const c = (sel % 1000) + d; return c >= 0 && node(cb * 1000 + c) && (spent.has(cb * 1000 + c) || node(cb * 1000 + c)!.type === "start"); });
  const legal = reach || cur?.type === "gate";
  const total = [...spent].filter((x) => order.some((o) => o.b === Math.floor(x / 1000))).length;
  const tipOf = (n: ParagonNode) => <div className="text-sm leading-snug"><p className="font-display text-xl leading-tight" style={{ color: PCOLOR[n.type] }}>{n.name}</p><p className="text-dust">{PNAME[n.type]}</p><ul className="mt-2 text-ash">{n.stats.map((x) => <li key={x}><GameText text={x} /></li>)}</ul>{n.bonus && <p className="mt-2 text-ash"><GameText text={n.bonus} /></p>}</div>;
  return (
    <div className="space-y-3">
      {!imp && <Notice>These are the class&apos;s real current boards. {sourceName} doesn&apos;t let us import Paragon paths, so none are shown. You can build your own path here.</Notice>}
      <div className="flex flex-wrap items-center gap-3"><input className="field !w-64 max-sm:!w-full" type="search" placeholder="Find a node or stat" aria-label="Search Paragon nodes" value={q} onChange={(e) => setQ(e.target.value)} /><span className="num text-ash">{total} points {imp ? "in this build" : "in your plan"}</span><label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#a32934]" checked={pathOnly} onChange={(e) => setPath(e.target.checked)} />Highlight path</label>{!imp && total > 0 && <button className="btn" onClick={() => setPoints(k("paragon"), [])}>Clear my path</button>}</div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <Graph tall label="Paragon boards" unit={U} nodes={gnodes} edges={edges} captions={caps} selected={sel === null ? null : String(sel)} onSelect={(id) => setSel(Number(id))} focus={focus} tip={(id) => { const n = node(Number(id)); return n ? tipOf(n) : null; }} />
        <div className="space-y-3">
          <div className="panel p-3.5"><p className="mb-1 font-medium">Boards, in attachment order</p><ol>{order.map((o, i) => <li key={o.b} className="flex items-center gap-1"><button className={`min-w-0 flex-1 truncate py-1.5 text-left hover:underline ${at === o.b ? "text-white" : "text-ash"}`} onClick={() => setAt(at === o.b ? null : o.b)}>{i + 1}. {boards[o.b].name}</button><span className="num text-sm text-dust">{o.rot * 90}°</span>{!imp && i > 0 && <><button className="btn !px-2" aria-label={`Rotate ${boards[o.b].name}`} onClick={() => save(order.map((x) => (x === o ? { ...x, rot: (x.rot + 1) % 4 } : x)))}><RotateCw className="size-3.5" /></button><button className="btn !px-2" aria-label={`Remove ${boards[o.b].name}`} onClick={() => save(order.filter((x) => x !== o))}>×</button></>}</li>)}</ol>{!imp && <select className="field mt-2" aria-label="Attach a board" value="" onChange={(e) => save([...order, { b: Number(e.target.value), rot: 0 }])}><option value="">Attach a board</option>{boards.map((b, i) => !order.some((o) => o.b === i) && !b.starter && <option key={b.id} value={i}>{b.name}</option>)}</select>}</div>
          <div className="panel p-3.5">{cur && sel !== null ? <>{tipOf(cur)}{cur.type === "socket" && <div className="mt-3 space-y-2"><label className="block text-sm text-ash">Glyph<select className="field mt-1" disabled={!!imp} value={gl.get(cb) ?? ""} onChange={(e) => setPoints(k("glyphs"), [...(t.points[k("glyphs")] ?? []).filter((n) => Math.floor(n / 1000) !== cb), ...(e.target.value === "" ? [] : [cb * 1000 + Number(e.target.value)])])}><option value="">No glyph</option>{glyphs.map((g, i) => <option key={g.id} value={i}>{g.name}</option>)}</select></label><label className="block text-sm text-ash">Radius shown<input type="range" min={3} max={6} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-[#a32934]" /></label>{gl.has(cb) && <ul className="space-y-1 text-sm text-ash">{glyphs[gl.get(cb)!].effects.map((x) => <li key={x}><GameText text={x} /></li>)}{glyphs[gl.get(cb)!].threshold && <li>Needs {glyphs[gl.get(cb)!].threshold} in range.</li>}</ul>}<p className="text-sm text-dust">Outlined nodes are within {radius} steps of the socket. Radius grows with glyph level.</p></div>}{!imp && cur.type !== "start" && <div className="mt-3"><button className={`btn ${spent.has(sel) ? "" : "btn-main"}`} disabled={!spent.has(sel) && !legal} onClick={() => setPoints(k("paragon"), spent.has(sel) ? [...spent].filter((x) => x !== sel) : [...spent, sel])}>{spent.has(sel) ? "Remove point" : "Add point"}</button>{!legal && !spent.has(sel) && <p className="mt-2 text-sm text-[#e5cfa3]">Connect a neighbouring node first.</p>}</div>}</> : <p className="text-ash">Select a node to read it. Select a glyph socket to see its radius.</p>}</div>
          <ul className="panel grid grid-cols-2 gap-x-3 gap-y-1 p-3.5 text-sm text-ash">{(["magic", "rare", "legendary", "socket", "gate", "normal"] as const).map((x) => <li key={x} className="flex items-center gap-2"><span className="size-3 border-2" style={{ borderColor: PCOLOR[x] }} />{PNAME[x]}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

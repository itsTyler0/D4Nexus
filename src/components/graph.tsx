"use client";
import { Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTipActions } from "./tooltip";

export interface GNode { id: string; x: number; y: number; r: number; shape: "circle" | "square" | "diamond"; color: string; label: string; on?: boolean; lit?: boolean; dim?: boolean; ring?: boolean; text?: string; /** Address of the game icon drawn inside the shape. */ img?: string }
interface View { k: number; x: number; y: number }

const Layer = memo(function Layer({ nodes, edges, captions, selected, unit }: { nodes: GNode[]; edges: { a: GNode; b: GNode }[]; captions: { x: number; y: number; text: string }[]; selected: string | null; unit: number }) {
  return (
    <>
      {edges.map(({ a, b }, i) => { const on = a.on && b.on; return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={on ? "#dcb25c" : "#544950"} strokeWidth={unit * (on ? 0.2 : 0.08)} />; })}
      {nodes.map((n) => {
        const p = { fill: n.on ? n.color : "#161216", stroke: n.on ? "#ffe7b0" : n.lit ? "#fff" : n.color, strokeWidth: unit * (n.lit || n.on ? 0.17 : 0.08) };
        return (
          <g key={n.id} data-id={n.id} opacity={n.dim ? 0.22 : 1} style={{ cursor: "pointer" }}>
            {n.ring && <circle cx={n.x} cy={n.y} r={n.r * 1.45} fill="none" stroke="#e0555c" strokeWidth={unit * 0.16} />}
            {selected === n.id && <circle cx={n.x} cy={n.y} r={n.r * 1.6} fill="none" stroke="#fff" strokeDasharray={`${unit * 0.5} ${unit * 0.3}`} strokeWidth={unit * 0.14} />}
            {n.shape === "circle" ? <circle cx={n.x} cy={n.y} r={n.r} {...p} /> : n.shape === "square" ? <rect x={n.x - n.r} y={n.y - n.r} width={n.r * 2} height={n.r * 2} {...p} /> : <path d={`M${n.x} ${n.y - n.r * 1.2}L${n.x + n.r * 1.2} ${n.y}L${n.x} ${n.y + n.r * 1.2}L${n.x - n.r * 1.2} ${n.y}Z`} {...p} />}
            {n.img && <image href={n.img} x={n.x - n.r} y={n.y - n.r} width={n.r * 2} height={n.r * 2} opacity={n.on || n.lit || selected === n.id ? 1 : 0.72} />}
          </g>
        );
      })}
      {nodes.map((n) => n.text && <text key={n.id} data-id={n.id} opacity={n.dim ? 0.22 : 1} x={n.x} y={n.y + n.r + unit * 1.05} textAnchor="middle" fontSize={unit * 0.92} fill={n.lit || n.on ? "#fff" : "#b8ada4"} stroke="#0c0a0c" strokeWidth={unit * 0.22} paintOrder="stroke" className="font-cond">{n.text}</text>)}
      {captions.map((c) => <text key={c.text + c.x} x={c.x} y={c.y} textAnchor="middle" fontSize={unit * 1.15} fill="#e8dfd4" className="font-display">{c.text}</text>)}
    </>
  );
});
const NONE: { x: number; y: number; text: string }[] = [];

/** Pan and zoom viewer shared by the skill tree, Paragon boards and War Plans. */
export function Graph({ nodes, edges = [], captions = NONE, unit, label, selected, onSelect, tip, focus, tall }: {
  nodes: GNode[]; edges?: [string, string][]; captions?: { x: number; y: number; text: string }[]; unit: number; label: string;
  selected: string | null; onSelect: (id: string) => void; tip: (id: string) => ReactNode;
  /** Area to frame. Changing it moves the view. */
  focus?: { x: number; y: number; w: number; h: number } | null; tall?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const { open, close } = useTipActions();
  const box = useMemo(() => {
    const p = unit * 3;
    const xs = nodes.map((n) => n.x), ys = [...nodes.map((n) => n.y), ...captions.map((c) => c.y)];
    const x = Math.min(...xs) - p, y = Math.min(...ys) - p;
    return { x, y, w: Math.max(...xs) + p - x, h: Math.max(...ys) + p - y };
    // Bounds depend on layout only, not on which nodes are lit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes.length, captions, unit]);
  const [v, setV] = useState<View>({ k: 1, x: 0, y: 0 });
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const lines = useMemo(() => edges.flatMap(([a, b]) => { const A = byId.get(a), B = byId.get(b); return A && B ? [{ a: A, b: B }] : []; }), [edges, byId]);

  // Coordinates are world units inside a viewBox the size of the container.
  const [size, setSize] = useState({ w: 800, h: 560 });
  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 800, h: el.clientHeight || 560 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const frame = useCallback((b: { x: number; y: number; w: number; h: number }) => { const k = Math.min(size.w / b.w, size.h / b.h); setV({ k, x: size.w / 2 - (b.x + b.w / 2) * k, y: size.h / 2 - (b.y + b.h / 2) * k }); }, [size]);
  const target = focus ?? box;
  const stamp = `${target.x},${target.y},${target.w},${target.h},${size.w},${size.h}`;
  const [framed, setFramed] = useState("");
  if (framed !== stamp) { setFramed(stamp); frame(target); }

  const zoom = useCallback((f: number, px?: number, py?: number) => setV((s) => {
    const min = Math.min(size.w / box.w, size.h / box.h) * 0.6;
    const k = Math.min(Math.max(s.k * f, min), 60 / unit);
    const cx = px ?? size.w / 2, cy = py ?? size.h / 2;
    return { k, x: cx - ((cx - s.x) / s.k) * k, y: cy - ((cy - s.y) / s.k) * k };
  }), [box, size, unit]);
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); close(); const r = el.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoom, close]);

  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const pressed = useRef<string | null>(null);
  const idAt = (t: EventTarget | null) => (t as Element | null)?.closest?.("[data-id]")?.getAttribute("data-id") ?? null;
  const over = useRef<string | null>(null);
  const [full, setFull] = useState(false);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const btn = "btn !px-2";
  return (
    <div ref={wrap} className={`relative overflow-hidden rounded-[3px] border border-line bg-[#0a080a] ${full ? "h-dvh" : tall ? "h-[min(72dvh,46rem)]" : "h-[min(62dvh,36rem)]"}`}>
      <svg ref={svg} role="application" aria-label={`${label}. Arrow keys pan, plus and minus zoom.`} tabIndex={0} className="size-full touch-none select-none"
        onKeyDown={(e) => { const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (d) { e.preventDefault(); setV((s) => ({ ...s, x: s.x + d[0], y: s.y + d[1] })); } else if (e.key === "+" || e.key === "=") zoom(1.25); else if (e.key === "-") zoom(0.8); else if (e.key === "0") frame(box); }}
        onPointerDown={(e) => { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = 0; pressed.current = idAt(e.target); e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const p = ptrs.current.get(e.pointerId);
          if (!p) {
            const id = idAt(e.target);
            if (id === over.current) return;
            over.current = id;
            const body = id && tip(id);
            if (id && body) open({ anchor: (e.target as Element).getBoundingClientRect(), body, touch: false, owner: "graph" }); else close("graph");
            return;
          }
          const dx = e.clientX - p.x, dy = e.clientY - p.y;
          moved.current += Math.abs(dx) + Math.abs(dy);
          if (ptrs.current.size === 2) {
            const o = [...ptrs.current].find(([k]) => k !== e.pointerId)![1];
            const r = e.currentTarget.getBoundingClientRect();
            const d = (a: { x: number; y: number }) => Math.hypot(a.x - o.x, a.y - o.y) || 1;
            zoom(d({ x: e.clientX, y: e.clientY }) / d(p), (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top);
          } else if (moved.current > 4) { close("graph"); setV((s) => ({ ...s, x: s.x + dx, y: s.y + dy })); }
          ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerUp={(e) => { ptrs.current.delete(e.pointerId); if (moved.current < 6 && pressed.current) onSelect(pressed.current); }}
        onPointerCancel={(e) => ptrs.current.delete(e.pointerId)} onPointerLeave={() => { over.current = null; close("graph"); }}>
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}><Layer nodes={nodes} edges={lines} captions={captions} selected={selected} unit={unit} /></g>
      </svg>
      <div className="absolute top-2 right-2 flex gap-1"><button className={btn} aria-label="Zoom in" onClick={() => zoom(1.35)}><Plus className="size-4" /></button><button className={btn} aria-label="Zoom out" onClick={() => zoom(0.74)}><Minus className="size-4" /></button><button className={btn} aria-label="Reset view" onClick={() => frame(box)}><RotateCcw className="size-4" /></button><button className={btn} aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={() => (full ? document.exitFullscreen() : wrap.current?.requestFullscreen?.())}><Maximize className="size-4" /></button></div>
    </div>
  );
}

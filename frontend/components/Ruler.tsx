"use client";
// Régua δ: porte direto de makeRuler() do protótipo. Desenha no DOM, com elementos por chave,
// para manter as animações de entrada e de deslocamento dos pinos.
import { useEffect, useLayoutEffect, useRef } from "react";
import { esc, fmt } from "@/lib/mm";

export interface RulerData {
  fade?: boolean;
  zones: { lo: number; hi: number; label: string; name?: string; bg: string }[];
  cuts: { name: string; d: number }[];
  pins: { key: string; name: string; d: number; small: string; sel?: number; on?: boolean }[];
}
type El = HTMLElement & { _seen?: boolean; _h?: string };

let mctx: CanvasRenderingContext2D | null = null;
const textW = (t: string) => {
  mctx = mctx || document.createElement("canvas").getContext("2d");
  if (!mctx) return t.length * 8 + 24;
  mctx.font = `600 13px ${getComputedStyle(document.documentElement).getPropertyValue("--font-sans") || "Montserrat"}, system-ui, sans-serif`;
  return mctx.measureText(t).width + 24;
};
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function makeRuler(el: HTMLElement & { _ticks?: number }) {
  const maps = { p: new Map<string, El>(), c: new Map<string, El>(), z: new Map<string, El>() };
  const keyed = (map: Map<string, El>, key: string, cls: string, html?: string) => {
    let e = map.get(key);
    if (!e) { e = document.createElement("div") as El; e.className = cls; el.appendChild(e); map.set(key, e); e.dataset.fresh = "1"; }
    e._seen = true;
    if (html !== undefined && e._h !== html) { e.innerHTML = html; e._h = html; }
    return e;
  };
  const sweep = (map: Map<string, El>) => { for (const [key, e] of map) { if (!e._seen) { e.remove(); map.delete(key); } else e._seen = false; } };
  return function draw(D: RulerData) {
    const W = el.clientWidth; if (!W) return;
    D.zones.forEach((z, h) => {
      const zw = (z.hi - z.lo) * W, e = keyed(maps.z, "z" + h, "zone", `<em>${zw < 34 ? "" : esc(z.label)}${zw > 150 && z.name ? " · " + esc(z.name) : ""}</em>`);
      e.style.left = (z.lo * 100) + "%"; e.style.width = Math.max(0, (z.hi - z.lo) * 100) + "%"; e.style.background = z.bg;
      e.style.display = (z.hi - z.lo) * W < 2 ? "none" : ""; e.style.opacity = D.fade ? ".35" : "1";
    });
    sweep(maps.z);
    if (!el._ticks) {
      el._ticks = 1;
      [0, .25, .5, .75, 1].forEach((t) => { const e = document.createElement("div"); e.className = "tick"; e.style.left = t * 100 + "%"; e.textContent = t.toLocaleString("pt-BR"); el.appendChild(e); });
    }
    D.cuts.forEach((c, h) => {
      const e = keyed(maps.c, "c" + h, "cut", `<span>${esc(c.name)} · ${fmt(c.d)}</span>`);
      e.style.left = (c.d * 100) + "%"; e.style.opacity = D.fade ? ".35" : "1";
      const sp = e.firstChild as HTMLElement; sp.style.left = c.d > .85 ? "auto" : "6px"; sp.style.right = c.d > .85 ? "6px" : "auto";
    });
    sweep(maps.c);
    const items = D.pins.map((p) => ({ ...p, x: p.d * W, w: Math.min(W, textW(p.name + "  " + p.small)), l: 0, r: 0 })).sort((a, b) => a.x - b.x), rows: number[] = [];
    items.forEach((o) => { const l = Math.max(0, Math.min(W - o.w, o.x - o.w / 2)); o.l = l; let r = 0; while (rows[r] !== undefined && rows[r] > l - 6) r++; rows[r] = l + o.w; o.r = r; });
    const nr = Math.max(1, rows.length), rowH = 34, base = 84, H = 8 + nr * rowH + 40 + base; el.style.setProperty("--h", H + "px");
    items.forEach((o, idx) => {
      const e = keyed(maps.p, o.key, "pin", '<div class="stem"></div><div class="dot"></div><div class="lab"> <small></small></div>');
      if (o.sel !== undefined) { e.dataset.sel = String(o.sel); e.tabIndex = 0; e.setAttribute("role", "button"); e.setAttribute("aria-label", `${o.name} ${o.small}`.trim()); }
      e.classList.toggle("sel", !!o.on);
      const top = 8 + o.r * rowH + 26, lab = e.querySelector(".lab") as HTMLElement;
      (lab.firstChild as Text).textContent = o.name + " "; (lab.querySelector("small") as HTMLElement).textContent = o.small;
      e.style.setProperty("--sh", (H - base - top) + "px"); e.style.setProperty("--lx", (o.l - o.x) + "px");
      if (e.dataset.fresh && !reduced()) {
        delete e.dataset.fresh; e.style.left = "0px"; e.style.top = top + "px"; e.style.opacity = "0";
        requestAnimationFrame(() => requestAnimationFrame(() => {
          e.style.transitionDelay = (idx % 12) * 55 + "ms"; e.style.left = o.x + "px"; e.style.opacity = "1";
          setTimeout(() => { e.style.transitionDelay = ""; }, 1000);
        }));
      } else { delete e.dataset.fresh; e.style.left = o.x + "px"; e.style.top = top + "px"; e.style.opacity = "1"; }
    });
    sweep(maps.p);
  };
}

export default function Ruler({ data, id, onPick }: { data: RulerData | null; id?: string; onPick?: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const draw = useRef<((d: RulerData) => void) | null>(null);
  const last = useRef<RulerData | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    draw.current = makeRuler(el);
    const ro = new ResizeObserver(() => { if (last.current && draw.current) draw.current(last.current); });
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.querySelectorAll(".zone, .cut, .pin, .tick").forEach((n) => n.remove());
      delete (el as HTMLElement & { _ticks?: number })._ticks;
    };
  }, []);
  useEffect(() => { last.current = data; if (data && draw.current) draw.current(data); }, [data]);
  return (
    <div className="rule" id={id} ref={ref}
      onClick={(e) => { const s = (e.target as HTMLElement).closest("[data-sel]") as HTMLElement | null; if (s && onPick) onPick(+s.dataset.sel!); }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const s = (e.target as HTMLElement).closest("[data-sel]") as HTMLElement | null;
        if (s && onPick) { e.preventDefault(); onPick(+s.dataset.sel!); }
      }}>
      <div className="axis"></div>
    </div>
  );
}

"use client";
// Figura A, B, C: posição de cada alternativa em cada lente (porte de drawABC do protótipo).
import { useLayoutEffect, useRef } from "react";

export default function AbcFigure({ pos: P, ds }: { pos: number[][]; ds: number[] }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const s = ref.current; if (!s) return;
    const draw = () => {
      const W = s.clientWidth, Hh = s.clientHeight; if (!W) return;
      const cols = ["RS", "RP", "FMF", "Final"], names = ["A", "B", "C"], fin = ds.map((v) => 1 + ds.filter((u) => u > v).length), pos = [P[0], P[1], P[2], fin];
      const ml = 44, mr = 40, mt = 50, mb = 34, X = (c: number) => ml + (W - ml - mr) * c / 3, Y = (p: number) => mt + (Hh - mt - mb) * (p - 1) / 2, colr = ["var(--muted)", "var(--ink)", "var(--red)"];
      const off = (ci: number, i: number) => { const p = pos[ci], same = [0, 1, 2].filter((q) => p[q] === p[i]); return same.length > 1 ? (same.indexOf(i) - (same.length - 1) / 2) * 34 : 0; };
      let o = "";
      cols.forEach((c, ci) => { o += `<text x="${X(ci)}" y="28" text-anchor="middle">${c}</text>`; });
      [1, 2, 3].forEach((p) => { o += `<text x="12" y="${Y(p) + 5}" style="fill:var(--muted)">${p}º</text>`; });
      names.forEach((n, i) => {
        const pts = pos.map((p, ci) => [X(ci), Y(p[i]) + off(ci, i)]);
        o += `<polyline fill="none" stroke="${colr[i]}" stroke-width="${i === 2 ? 4 : 2.5}" stroke-linejoin="round" points="${pts.map((q) => q.join(",")).join(" ")}"/>`;
        pts.forEach((q) => { o += `<circle cx="${q[0]}" cy="${q[1]}" r="15" fill="var(--panel)" stroke="${colr[i]}" stroke-width="2.5"/><text x="${q[0]}" y="${q[1] + 5}" text-anchor="middle" style="fill:${colr[i]}">${n}</text>`; });
      });
      s.innerHTML = o;
    };
    draw();
    const ro = new ResizeObserver(draw); ro.observe(s);
    return () => ro.disconnect();
  }, [P, ds]);
  return <svg id="svg-abc" ref={ref} role="img" aria-label="Posição de A, B e C em cada lente"></svg>;
}

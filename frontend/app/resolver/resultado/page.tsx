"use client";
// Etapa 2: régua δ, classes e ranking (porte de renderRule, renderBins e renderRank).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Ruler, { type RulerData } from "@/components/Ruler";
import { Bins, BusyNote, Gate, Rank, ResultSkeleton } from "@/components/Work";
import { cc, fmt, zonesFor, type Res, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";

function Controls() {
  const { st, change } = useProblem();
  const [shift, setShift] = useState(st.shift);
  useEffect(() => setShift(st.shift), [st.shift]);
  const par = st.mode === "par";
  const setVariant = (v: "B" | "C") => change((s) => {
    s.variant = v;
    if (s.preset === "hospitais-b" && v === "C") s.preset = "hospitais-c";
    else if (s.preset === "hospitais-c" && v === "B") s.preset = "hospitais-b";
  });
  return (
    <div className="ctrl">
      <div className="seg" role="group" aria-label="Variante"><button id="v-B2" aria-pressed={st.variant === "B"} onClick={() => setVariant("B")}>Sort-B</button><button id="v-C2" aria-pressed={st.variant === "C"} onClick={() => setVariant("C")}>Sort-C</button></div>
      <div className="seg" role="group" aria-label="Regra"><button id="m-artigo" aria-pressed={!par} onClick={() => change((s) => { s.mode = "artigo"; })}>Como no artigo</button><button id="m-par" aria-pressed={par} onClick={() => change((s) => { s.mode = "par"; })}>Par a par (extensão)</button></div>
      <div className="seg" role="group" aria-label="Escala de δ"><button id="d-comum" aria-pressed={st.delta === "comum"} disabled={par} onClick={() => change((s) => { s.delta = "comum"; })}>δ escala comum</button><button id="d-literal" aria-pressed={st.delta === "literal"} disabled={par} onClick={() => change((s) => { s.delta = "literal"; })}>δ literal</button></div>
      <div className="slider"><label className="lbl" htmlFor="shift">Perfis</label>
        <input type="range" id="shift" min="-10" max="10" step="1" value={shift} onChange={(e) => { const v = +e.target.value; setShift(v); change((s) => { s.shift = v; }, { now: false }); }} />
        <output id="shift-o" className="num">{(shift > 0 ? "+" : "") + shift + "%"}</output>
      </div>
    </div>
  );
}

function MainRuler({ R, Rst, sel, onPick }: { R: Res; Rst: St; sel: number; onPick: (i: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 520)); ro.observe(el); return () => ro.disconnect();
  }, []);
  const par = Rst.mode === "par", n = Rst.classes.length;
  const data = useMemo<RulerData>(() => ({
    fade: par, zones: zonesFor(R.dp, Rst.variant, n, Rst.classes, (h) => cc(h, n)), cuts: R.P.map((p, h) => ({ name: p.n, d: R.dp[h] })),
    pins: Rst.alts.map((a, i) => ({ key: "a" + i + "|" + a.n, name: a.n, d: R.G.d[i], small: par ? "C" + (R.cls[i] + 1) : narrow ? "" : fmt(R.G.d[i], 2), sel: i, on: i === sel })),
  }), [R, Rst, sel, narrow, par, n]);
  return (
    <div ref={wrap}>
      <Ruler id="rule" data={data} onPick={onPick} />
      <div className="rule-legend"><span>● alternativa (posição = δ)</span><span style={{ color: "var(--red)" }}>┆ perfil de referência</span>
        <span id="rule-mode">{par ? "Par a par: a classe vem da comparação com cada perfil; a régua mostra o δ do artigo." : (Rst.delta === "literal" ? "δ literal: alternativas e perfis em escalas separadas (Eqs. 26–27)." : "δ em escala comum para alternativas e perfis.")}</span>
      </div>
    </div>
  );
}

export default function Resultado() {
  const { Rst, sel, setSel, busy } = useProblem();
  return (
    <div className="sub on" data-sub="resultado">
      <Controls />
      <BusyNote />
      <Gate skeleton={<ResultSkeleton />}>
        {(R) => {
          const diffs = Rst.mode === "par" ? R.cls.filter((c, i) => c !== R.clsPaper[i]).length : 0;
          return (
            <div aria-busy={busy}>
              <MainRuler R={R} Rst={Rst} sel={sel} onPick={setSel} />
              {diffs > 0 ? <p className="hint" style={{ marginTop: 8, color: "var(--red)" }}>{diffs} {diffs === 1 ? "alternativa mudou" : "alternativas mudaram"} de classe em relação à regra do artigo (marcadas com ≠).</p> : null}
              <div className="res-grid">
                <div><h3>Classes</h3><Bins R={R} st={Rst} sel={sel} onPick={setSel} /><div className="scale"><span>pior classe</span><span>melhor classe</span></div></div>
                <div><h3>Ranking por grau de dominância δ</h3><Rank R={R} st={Rst} sel={sel} onPick={setSel} /><p className="hint" style={{ marginTop: 10 }}>Posições RS, RP e FMF contam alternativas e perfis juntos. Clique numa alternativa para ver a explicação.</p></div>
              </div>
            </div>
          );
        }}
      </Gate>
      <div className="next"><Link className="btn" href="/resolver/dados" scroll={false}>← Dados</Link><Link className="btn primary" href="/resolver/explicacao" scroll={false}>Por que cada classe? →</Link></div>
    </div>
  );
}

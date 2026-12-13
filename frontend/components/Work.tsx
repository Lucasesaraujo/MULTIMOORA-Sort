"use client";
// Peças compartilhadas das etapas: estados de carregamento e erro, caixas por classe, ranking, animação FLIP.
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cc, fmt, type Res, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";

export function ErrorBox({ title, msg, onRetry, children }: { title: string; msg: string; onRetry?: () => void; children?: React.ReactNode }) {
  return (
    <div className="err-box" role="alert">
      <h3>{title}</h3>
      <p>{msg}</p>
      <div className="row-actions">{onRetry && <button onClick={onRetry}>Tentar de novo</button>}{children}</div>
    </div>
  );
}

export const Sk = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => <span className={`sk ${className}`} style={style} aria-hidden="true" />;

/* Mostra o conteúdo só quando há resultado; antes disso, esqueleto, erro da API ou erro nos dados. */
export function Gate({ skeleton, children }: { skeleton: React.ReactNode; children: (R: Res) => React.ReactNode }) {
  const { R, status, err, warn, retry, ready } = useProblem();
  if (status === "invalid") {
    return <ErrorBox title="Os dados precisam de correção" msg={warn}><Link className="btn" href="/resolver/dados">Corrigir em Dados</Link></ErrorBox>;
  }
  if (status === "error" && !R) return <ErrorBox title="Não foi possível calcular" msg={err} onRetry={retry} />;
  if (!R || !ready) return <div aria-busy="true" aria-label="Calculando"><SlowNote active />{skeleton}</div>;
  return <>{children(R)}</>;
}

/* aviso discreto enquanto recalcula ou quando o último recálculo falhou com um resultado antigo na tela */
export function BusyNote() {
  const { busy, status, err, R, retry } = useProblem();
  const slow = useLater(busy && !!R);
  if (status === "error" && R) return <ErrorBox title="O resultado na tela está desatualizado" msg={err} onRetry={retry} />;
  return <p className="busy-note" aria-live="polite">{busy && R ? (slow ? `Recalculando… ${WAKE}` : "Recalculando…") : ""}</p>;
}

const WAKE = "O servidor pode estar acordando: no plano gratuito ele leva até um minuto na primeira chamada.";

/* true quando `active` continua verdadeiro por mais de `ms` */
function useLater(active: boolean, ms = 4000) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return late;
}

/* aviso para a espera longa do primeiro cálculo, quando o servidor está dormindo */
export function SlowNote({ active }: { active: boolean }) {
  const late = useLater(active);
  return <p className="busy-note" aria-live="polite">{late ? WAKE : ""}</p>;
}

/* FLIP: anima elementos com data-key da posição antiga para a nova (relativa ao container, imune ao scroll) */
export function useFlip(sel: string, deps: unknown[]) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(new Map<string, { left: number; top: number; width: number }>());
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, { left: number; top: number; width: number }>();
    const br = el.getBoundingClientRect();
    el.querySelectorAll<HTMLElement>(sel).forEach((e) => {
      const r = e.getBoundingClientRect();
      const a = { left: r.left - br.left, top: r.top - br.top, width: r.width };
      const b = last.current.get(e.dataset.key || "");
      next.set(e.dataset.key || "", a);
      if (reduce || !b || !b.width) return;
      const dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
    last.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return box;
}

export function Bins({ R, st, sel, onPick }: { R: Res; st: St; sel: number; onPick: (i: number) => void }) {
  const n = st.classes.length;
  const box = useFlip(".chip", [R]);
  /* colunas: uma por classe quando cabe; senão quebra em linhas equilibradas (4 classes viram 2 × 2) */
  useLayoutEffect(() => {
    const b = box.current; if (!b) return;
    const lay = () => { const W = b.clientWidth; if (!W) return; const fit = Math.max(1, Math.floor((W + 10) / 160)), cols = n <= fit ? n : Math.ceil(n / Math.ceil(n / fit)); b.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`; };
    lay(); const ro = new ResizeObserver(lay); ro.observe(b); return () => ro.disconnect();
  }, [n, box]);
  return (
    <div className="bins" id="bins" ref={box}>
      {[...Array(n).keys()].reverse().map((h) => {
        const col = cc(h, n), items = R.order.filter((i) => R.cls[i] === h);
        return (
          <div className="bin" key={h} style={{ "--c": col.c } as React.CSSProperties}>
            <h3>C{h + 1} · {st.classes[h]}</h3>
            <div className="cnt">{items.length}</div>
            <div className="chips">
              {items.length ? items.map((i) => {
                const diff = st.mode === "par" && R.cls[i] !== R.clsPaper[i];
                return (
                  <button key={i + "|" + st.alts[i]?.n} className={`chip${i === sel ? " sel" : ""}${diff ? " diff" : ""}`} data-sel={i} data-key={`${i}|${st.alts[i]?.n}`} title={diff ? `${st.alts[i]?.n} (regra do artigo: C${R.clsPaper[i] + 1})` : st.alts[i]?.n} onClick={() => onPick(i)}>
                    <span className="cn">{st.alts[i]?.n}</span><small>{fmt(R.G.d[i], 2)}</small>{diff ? <em className="diff-m">≠C{R.clsPaper[i] + 1}</em> : null}
                  </button>
                );
              }) : <span className="hint" style={{ margin: 0 }}>nenhuma</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Rank({ R, st, sel, onPick }: { R: Res; st: St; sel: number; onPick: (i: number) => void }) {
  const box = useFlip(".nm", [R]), G = R.G, n = st.classes.length;
  return (
    <div className="rk" id="rank" ref={box}>
      {R.order.map((i, p) => {
        const col = cc(R.cls[i], n);
        const diff = st.mode === "par" && R.cls[i] !== R.clsPaper[i];
        return (
          <div key={i + "|" + st.alts[i]?.n}>
            <span className="pos">{p + 1}</span>
            <button type="button" className={`nm${i === sel ? " sel" : ""}`} data-sel={i} data-key={`${i}|${st.alts[i]?.n}`} title={st.alts[i]?.n} onClick={() => onPick(i)}>{st.alts[i]?.n}</button>
            <span className="track"><i style={{ width: (G.d[i] * 100).toFixed(1) + "%" }}></i></span>
            <span className="val">{fmt(G.d[i])}</span>
            <span className="ranks"><span>RS {G.pos[0][i]}</span><span>RP {G.pos[1][i]}</span><span>FMF {G.pos[2][i]}</span><span className="pill" style={{ "--c": col.c, "--t": col.t } as React.CSSProperties}>C{R.cls[i] + 1}</span>{diff ? <span className="diff-tag" title="Classe pela regra do artigo">artigo C{R.clsPaper[i] + 1}</span> : null}</span>
          </div>
        );
      })}
    </div>
  );
}

/* esqueletos com o mesmo tamanho das peças reais, para a página não pular */
export function ResultSkeleton() {
  return (
    <>
      <Sk className="sk-rule" />
      <div className="res-grid" style={{ marginTop: 18 }}>
        <div><h3>Classes</h3><div className="bins" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}><Sk className="sk-bin" /><Sk className="sk-bin" /><Sk className="sk-bin" /></div></div>
        <div><h3>Ranking por grau de dominância δ</h3>{[0, 1, 2, 3, 4].map((i) => <Sk key={i} className="sk-row" />)}</div>
      </div>
    </>
  );
}
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return <div>{[...Array(rows).keys()].map((i) => <Sk key={i} className="sk-row" />)}</div>;
}

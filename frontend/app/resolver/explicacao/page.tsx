"use client";
// Etapa 3: por que cada classe (porte de renderExplain e renderHeat), com o contrafactual vindo da API.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BusyNote, ErrorBox, Gate, Sk, TableSkeleton } from "@/components/Work";
import { api, ApiError } from "@/lib/api";
import { cmpRows, ruleText } from "@/lib/explain";
import { fmt, fmtN, toProblem, type Res, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";

const mk = (v: number) => v > 0 ? <span className="mk y">à frente</span> : v < 0 ? <span className="mk n">atrás</span> : <span className="mk e">empate</span>;

function Counterfactual({ R, Rst, sel }: { R: Res; Rst: St; sel: number }) {
  const [s, setS] = useState<{ status: "loading" | "ok" | "error"; items: { n: string; txt: string; ok?: boolean }[] | null; best: boolean; err: string }>({ status: "loading", items: null, best: false, err: "" });
  const [tick, setTick] = useState(0);
  const run = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    setS((x) => ({ ...x, status: "loading", err: "" }));
    const c = R.cls[sel];
    api.counterfactual(toProblem(Rst), sel).then((r) => {
      if (!live) return;
      const items = r.items.map((o) => {
        const name = o.criterion;
        return o.target === null ? { n: name, txt: "mudar só este critério não basta" } : { n: name, txt: `de ${fmtN(o.current)} para ${fmtN(+o.target.toPrecision(4))} leva a C${c}`, ok: true };
      });
      setS({ status: "ok", items, best: r.already_best, err: "" });
    }).catch((e) => { if (live) setS({ status: "error", items: null, best: false, err: e instanceof ApiError || e instanceof Error ? e.message : String(e) }); });
    return () => { live = false; };
  }, [R, Rst, sel, tick]);
  const a = Rst.alts[sel];
  if (s.status === "loading") return <ul className="cf" id="cf" aria-busy="true">{[0, 1, 2].map((i) => <li key={i}><Sk className="sk-line" style={{ width: `${70 - i * 12}%`, margin: 0 }} /></li>)}</ul>;
  if (s.status === "error") return <ErrorBox title="Não foi possível calcular o contrafactual" msg={s.err} onRetry={run} />;
  return (
    <ul className="cf" id="cf">
      {s.best ? <li>{a.n} já está na melhor classe.</li> : s.items!.map((o, j) => <li key={j}>{o.ok ? <b>{o.n}</b> : o.n}: {o.txt}.</li>)}
    </ul>
  );
}

function Heat({ R, Rst, sel }: { R: Res; Rst: St; sel: number }) {
  const [hm, setHm] = useState(3);
  const N = R.n, m = R.G.R.length;
  const seg = (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
      <h3 style={{ margin: 0 }}>Matriz de dominância</h3>
      <div className="seg" role="group" aria-label="Matriz">{["RS", "RP", "FMF", "μ"].map((t, i) => <button key={t} data-hm={i} aria-pressed={i === hm} onClick={() => setHm(i)}>{t}</button>)}</div>
    </div>
  );
  if (m > 26 || !R.dom) {
    return <div>{seg}<p className="hint" id="hm-hint"></p><div className="scroll"><table className="heat" id="heat"><tbody><tr><td style={{ textAlign: "left", padding: 10, height: "auto" }}>A matriz tem {m} linhas. Ela aparece aqui para até 26 linhas; os valores de δ* estão na aba Cálculo.</td></tr></tbody></table></div></div>;
  }
  const Mx = [R.dom.rs, R.dom.rp, R.dom.fmf, R.dom.mu][hm], names = [...Rst.alts.map((a) => a.n), ...R.P.map((p) => p.n)], mx = Math.max(1, ...Mx.flat());
  return (
    <div>
      {seg}
      <p className="hint" id="hm-hint">{hm === 3 ? "μ = soma das três lentes. Linha i, coluna j: vitórias diretas e indiretas de i sobre j." : `M + M² na lente ${["RS", "RP", "FMF"][hm]}: vitórias diretas e de dois passos.`}</p>
      <div className="scroll"><table className="heat" id="heat"><tbody>
        <tr><th></th>{names.map((n, j) => <th key={j} style={j >= N ? { color: "var(--red)" } : undefined}>{n.slice(0, 4)}</th>)}</tr>
        {Mx.map((r, i) => (
          <tr key={i} className={i === sel ? "hl" : ""}>
            <th className="rh" style={i >= N ? { color: "var(--red)" } : undefined}>{names[i].slice(0, 8)}</th>
            {r.map((v, j) => { const t = v / mx; return <td key={j} style={{ background: `color-mix(in srgb,var(--ink) ${Math.round(t * 85)}%,var(--bg))`, color: t > .5 ? "var(--bg)" : "var(--ink)" }}>{v || ""}</td>; })}
          </tr>
        ))}
      </tbody></table></div>
    </div>
  );
}

function ExplainSkeleton() {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 18, marginBottom: 14 }}><Sk className="sk-line" style={{ height: 34, width: "55%", margin: 0 }} /><Sk className="sk-line" style={{ height: 40, width: 160, margin: 0 }} /></div>
      <div className="grid2"><div><h3>Contra cada perfil</h3><TableSkeleton rows={4} /></div><div><h3>Matriz de dominância</h3><TableSkeleton rows={6} /></div></div>
    </>
  );
}

export default function Explicacao() {
  const { Rst, sel, setSel } = useProblem();
  return (
    <div className="sub on" data-sub="explicacao">
      <BusyNote />
      <Gate skeleton={<ExplainSkeleton />}>
        {(R) => {
          if (sel < 0 || sel >= R.n || !Rst.alts[sel]) return <ExplainSkeleton />;
          const G = R.G, a = Rst.alts[sel], c = R.cls[sel], par = Rst.mode === "par";
          return (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 18px", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <h2 id="ex-title" style={{ margin: 0 }}>Por que {a.n} ficou em C{c + 1} · {Rst.classes[c]}?</h2>
                <select id="sel-alt" aria-label="Alternativa" value={sel} onChange={(e) => setSel(+e.target.value)}>
                  {Rst.alts.map((x, i) => <option key={i} value={i}>{x.n}</option>)}
                </select>
              </div>
              <div className="grid2">
                <div>
                  <h3 id="cmp-title">{par ? "Duelo com cada perfil" : "Contra cada perfil"}</h3>
                  <p className="hint" id="cmp-hint">{par ? "Cada perfil é comparado só com esta alternativa, com o ideal do domínio como referência. Vence quem fica à frente em mais lentes." : "Posição da alternativa e do perfil em cada lente, no ranking de V. A classe sai da comparação dos graus δ."}</p>
                  <div className="scroll"><table id="tb-cmp"><tbody>
                    <tr><th>Perfil</th><th>RS</th><th>RP</th><th>FMF</th><th className="n">{par ? "Placar" : "δ perfil"}</th></tr>
                    {cmpRows(R, Rst, sel).map((r, h) => <tr key={h}><td><b>{r.p}</b></td>{r.lens.map((x, l) => <td key={l}>{mk(x)}</td>)}<td className="n">{r.score}</td></tr>)}
                    {!par && <tr><td><b style={{ color: "var(--red)" }}>{a.n}</b></td><td colSpan={3} style={{ color: "var(--muted)" }}>δ* = {G.perLens[0][sel]} + {G.perLens[1][sel]} + {G.perLens[2][sel]} = {G.ds[sel]}</td><td className="n"><b>{fmt(G.d[sel])}</b></td></tr>}
                  </tbody></table></div>
                  <p id="ex-rule" style={{ marginTop: 14 }}>{ruleText(R, Rst, sel)}</p>
                  <h3 style={{ marginTop: 20 }}>O que mudaria a classe</h3>
                  <p className="hint">Menor mudança em um único critério, dentro do domínio, que leva à classe melhor vizinha. Busca simples, não o algoritmo genético do artigo.</p>
                  <Counterfactual R={R} Rst={Rst} sel={sel} />
                </div>
                <Heat R={R} Rst={Rst} sel={sel} />
              </div>
            </>
          );
        }}
      </Gate>
      <div className="next"><Link className="btn" href="/resolver/resultado" scroll={false}>← Resultado</Link><Link className="btn primary" href="/resolver/calculo" scroll={false}>Ver o cálculo →</Link></div>
    </div>
  );
}

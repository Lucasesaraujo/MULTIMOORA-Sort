"use client";
// Etapa 1: tabelas editáveis (porte de renderCrit, renderAlt e renderCls do protótipo).
// Os campos não são controlados: a tabela é remontada só quando a estrutura muda, como no protótipo.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Sk } from "@/components/Work";
import { cc, fmt, genProfiles, normW, pname, profs, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";

const numVal = (v: string) => v === "" ? NaN : +v;
const dv = (v: number) => Number.isFinite(v) ? String(v) : "";

function Summary() {
  const { st, R, status, err } = useProblem();
  if (status === "invalid") return <p className="hint" id="sum-side" style={{ margin: 0 }}>Corrija os dados para ver o resultado.</p>;
  if (status === "error" && !R) return <p className="hint" id="sum-side" style={{ margin: 0, color: "var(--red)" }}>{err}</p>;
  if (!R) return <div aria-busy="true"><Sk className="sk-line" style={{ width: "60%" }} /><Sk className="sk-line" /><Sk className="sk-line" style={{ width: "75%" }} /></div>;
  const n = st.classes.length, cnt = st.classes.map((_, h) => R.cls.filter((c) => c === h).length);
  return (
    <p className="hint" id="sum-side" style={{ margin: 0 }}>
      <b>{pname(st)}</b><br />{st.alts.length} alternativas, {st.crit.length} critérios, {n} classes, Sort-{st.variant}.<br />
      {cnt.map((c, h) => `C${h + 1}: ${c}`).join(" · ")}
    </p>
  );
}

export default function Dados() {
  const { st, ver, edit, change, say, warn } = useProblem();
  const [tab, setTab] = useState<"crit" | "alt" | "cls">("crit");
  const [names, setNames] = useState(0);          // nomes de critério mudaram: refaz cabeçalhos das outras tabelas
  const focusId = useRef<string | null>(null);
  useEffect(() => { if (focusId.current) { document.getElementById(focusId.current)?.focus(); focusId.current = null; } });

  const B = st.variant === "B", n = st.classes.length, P = profs(st), w = normW(st.crit);
  const struct = (fn: (s: St) => void, msg?: string, focus?: string) => {
    change((s) => { s.preset = "custom"; fn(s); }, { undo: true, remount: true });
    if (msg) say(msg, true);
    if (focus) focusId.current = focus;
  };
  const del = (kind: "crit" | "alt" | "cls", idx: number) => {
    if (kind === "crit") {
      if (st.crit.length <= 1) return say("O problema precisa de pelo menos 1 critério.");
      const nm = st.crit[idx].n;
      struct((s) => { s.crit.splice(idx, 1); [...s.alts, ...s.lim, ...s.cen].forEach((r) => r.v.splice(idx, 1)); }, `Critério “${nm}” removido.`);
    } else if (kind === "alt") {
      if (st.alts.length <= 1) return say("Mantenha pelo menos 1 alternativa.");
      const nm = st.alts[idx].n;
      struct((s) => { s.alts.splice(idx, 1); }, `Alternativa “${nm}” removida.`);
    } else struct((s) => { s.classes.splice(idx, 1); genProfiles(s); }, "Classe removida; perfis refeitos pelo domínio.");
  };
  const setVariant = (v: "B" | "C") => change((s) => { s.variant = v; });

  return (
    <div className="sub on" data-sub="dados">
      <div className="data-grid">
        <section className="card" aria-label="Dados do problema">
          <div className="tabs" role="tablist">
            <button role="tab" id="t-crit" aria-selected={tab === "crit"} onClick={() => setTab("crit")}>Critérios</button>
            <button role="tab" id="t-alt" aria-selected={tab === "alt"} onClick={() => setTab("alt")}>Alternativas</button>
            <button role="tab" id="t-cls" aria-selected={tab === "cls"} onClick={() => setTab("cls")}>Classes e perfis</button>
          </div>
          <div id="p-crit" hidden={tab !== "crit"}>
            <p className="hint">Peso, sentido e domínio de cada critério. O domínio [mín, máx] é fixo (Suposição 2) e normaliza os valores sem depender das outras alternativas.</p>
            <div className="scroll"><table className="ed" id="tb-crit" key={"c" + ver}><tbody>
              <tr><th>Critério</th><th>Sentido</th><th className="n">Peso</th><th className="n">Mín</th><th className="n">Máx</th><th className="n">w</th><th></th></tr>
              {st.crit.map((c, j) => (
                <tr key={j}>
                  <td><input className="nm" id={`cn-${j}`} defaultValue={c.n} aria-label="Nome do critério" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.crit[j].n = v; }); }} onBlur={() => setNames((x) => x + 1)} /></td>
                  <td><select id={`ct-${j}`} defaultValue={c.t} aria-label="Sentido" onChange={(e) => { const v = e.currentTarget.value as "max" | "min"; change((s) => { s.crit[j].t = v; s.preset = "custom"; }); }}><option value="max">Benefício ↑</option><option value="min">Custo ↓</option></select></td>
                  <td><input type="number" step="any" min="0" id={`cw-${j}`} defaultValue={dv(c.w)} aria-label="Peso" onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { s.crit[j].w = v; }); }} /></td>
                  <td><input type="number" step="any" id={`ci-${j}`} defaultValue={dv(c.min)} aria-label="Mínimo do domínio" onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { s.crit[j].min = v; }); }} /></td>
                  <td><input type="number" step="any" id={`ca-${j}`} defaultValue={dv(c.max)} aria-label="Máximo do domínio" onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { s.crit[j].max = v; }); }} /></td>
                  <td className="n" id={`wn-${j}`}>{fmt(w[j])}</td>
                  <td><button className="x" aria-label="Remover critério" onClick={() => del("crit", j)}>✕</button></td>
                </tr>
              ))}
            </tbody></table></div>
            <div className="row-actions">
              <button id="add-crit" onClick={() => struct((s) => { s.crit.push({ n: "Critério " + (s.crit.length + 1), t: "max", w: .1, min: 0, max: 100 }); [...s.alts, ...s.lim, ...s.cen].forEach((r) => r.v.push(50)); }, undefined, `cn-${st.crit.length}`)}>+ Critério</button>
              <button id="eq-w" onClick={() => struct((s) => { s.crit.forEach((c) => { c.w = 1; }); })}>Pesos iguais</button>
            </div>
          </div>
          <div id="p-alt" hidden={tab !== "alt"}>
            <p className="hint">Uma linha por alternativa. Valores fora do domínio são cortados no limite.</p>
            <div className="scroll"><table className="ed" id="tb-alt" key={`a${ver}-${names}`}><tbody>
              <tr><th>Alternativa</th>{st.crit.map((c, j) => <th key={j} className="n">{c.n}</th>)}<th></th></tr>
              {st.alts.map((a, i) => (
                <tr key={i}>
                  <td><input className="nm" id={`an-${i}`} defaultValue={a.n} aria-label="Nome da alternativa" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.alts[i].n = v; }); }} /></td>
                  {st.crit.map((c, j) => (
                    <td key={j}><input type="number" step="any" id={`av-${i}-${j}`} defaultValue={dv(a.v[j])} aria-label={`${a.n}, ${c.n}`} onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { s.alts[i].v[j] = v; }); }} /></td>
                  ))}
                  <td><button className="x" aria-label="Remover alternativa" onClick={() => del("alt", i)}>✕</button></td>
                </tr>
              ))}
            </tbody></table></div>
            <div className="row-actions"><button id="add-alt" onClick={() => struct((s) => { s.alts.push({ n: "A" + (s.alts.length + 1), v: s.crit.map((c) => +((c.min + c.max) / 2).toPrecision(4)) }); }, undefined, `an-${st.alts.length}`)}>+ Alternativa</button></div>
          </div>
          <div id="p-cls" hidden={tab !== "cls"}>
            <div className="seg" role="group" aria-label="Variante" style={{ marginBottom: 10 }}>
              <button id="v-B" aria-pressed={B} onClick={() => setVariant("B")}>Sort-B · perfis-limite</button>
              <button id="v-C" aria-pressed={!B} onClick={() => setVariant("C")}>Sort-C · perfis centrais</button>
            </div>
            <p className="hint" id="cls-hint">{B ? `Sort-B: cada perfil-limite é a nota de corte entre duas classes vizinhas. ${n} classes pedem ${n - 1} perfis, do mais alto (p1) para o mais baixo.` : `Sort-C: cada classe tem um perfil central, a alternativa típica. ${n} classes pedem ${n} perfis, do melhor para o pior.`}</p>
            <h3>Classes, da melhor (C1) para a pior</h3>
            <div className="scroll"><table className="ed" id="tb-classes" key={"k" + ver}><tbody>
              {st.classes.map((c, h) => {
                const col = cc(h, n);
                return (
                  <tr key={h}>
                    <td style={{ width: "3em" }}><span className="pill" style={{ "--c": col.c, "--t": col.t } as React.CSSProperties}>C{h + 1}</span></td>
                    <td><input className="nm" id={`cl-${h}`} defaultValue={c} aria-label={`Nome da classe ${h + 1}`} onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.classes[h] = v; }); }} /></td>
                    <td style={{ width: 44 }}>{n > 2 ? <button className="x" aria-label="Remover classe" onClick={() => del("cls", h)}>✕</button> : null}</td>
                  </tr>
                );
              })}
            </tbody></table></div>
            <div className="row-actions"><button id="add-cls" onClick={() => struct((s) => { s.classes.push("Classe " + (s.classes.length + 1)); genProfiles(s); }, "Classe criada; perfis refeitos pelo domínio.")}>+ Classe</button></div>
            <h3 style={{ marginTop: 18 }} id="prof-title">{B ? "Perfis-limite" : "Perfis centrais"}</h3>
            <div className="scroll"><table className="ed" id="tb-prof" key={`p${ver}-${names}-${st.variant}`}><tbody>
              <tr><th>Perfil</th><th></th>{st.crit.map((c, j) => <th key={j} className="n">{c.n}</th>)}</tr>
              {P.map((p, h) => (
                <tr key={h}>
                  <td><input className="nm" style={{ minWidth: "4.5em" }} id={`pn-${h}`} defaultValue={p.n} aria-label="Nome do perfil" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { profs(s)[h].n = v; }); }} /></td>
                  <td style={{ fontSize: 12, color: "var(--muted)", whiteSpace: "nowrap" }}>{B ? `C${h + 1} | C${h + 2}` : `C${h + 1}`}</td>
                  {st.crit.map((c, j) => (
                    <td key={j}><input type="number" step="any" id={`pv-${h}-${j}`} defaultValue={dv(p.v[j])} aria-label={`${p.n}, ${c.n}`} onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { profs(s)[h].v[j] = v; }); }} /></td>
                  ))}
                </tr>
              ))}
            </tbody></table></div>
            <div className="row-actions"><button id="gen-prof" onClick={() => struct((s) => genProfiles(s), "Perfis espaçados igualmente no domínio.")}>Gerar perfis pelo domínio</button></div>
          </div>
          <div className="warn" id="warn">{warn}</div>
        </section>
        <aside className="side">
          <div className="card"><h3>Resumo</h3><Summary /></div>
          <div className="card"><h3>Importar CSV</h3><div className="drop" id="drop">Arraste um arquivo .csv para cá ou use “Importar CSV” acima.</div>
            <details><summary>Formato do arquivo</summary><p className="hint">Linhas com # configuram o problema; as outras são alternativas. Classes da melhor para a pior; perfis-limite do mais alto para o mais baixo.</p>
              <pre className="csv">{`nome,Segurança,Leitos,Equipe
#tipo,beneficio,beneficio,beneficio
#peso,0.4,0.3,0.3
#min,0,0,0
#max,100,100,100
#classes,Alta,Média,Baixa
#limite:p1,70,70,70
#limite:p2,40,40,40
#central:p1,85,85,85
#central:p2,55,55,55
#central:p3,25,25,25
H1,85,80,90
H2,95,15,95`}</pre></details>
          </div>
        </aside>
      </div>
      <div className="next"><span></span><Link className="btn primary" href="/resolver/resultado" scroll={false}>Ver o resultado →</Link></div>
    </div>
  );
}

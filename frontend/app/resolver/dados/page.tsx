"use client";
// Etapa 1: tabelas editáveis (porte de renderCrit, renderAlt e renderCls do protótipo).
// Os campos não são controlados: a tabela é remontada só quando a estrutura muda, como no protótipo.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ErrorBox, Sk } from "@/components/Work";
import { api, ApiError } from "@/lib/api";
import { cc, clone, fmt, fmtN, genProfiles, MAX_ALTERNATIVES, MAX_CLASSES, MAX_CRITERIA, normW, pname, profs, toProblem, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";
import type { PdaAssignment, PdaResult } from "@/lib/types";

const numVal = (v: string) => v === "" ? NaN : +v;
const dv = (v: number) => Number.isFinite(v) ? String(v) : "";

function Summary() {
  const { st, Rst, R, status, err } = useProblem();
  if (status === "invalid") return <p className="hint" id="sum-side" style={{ margin: 0 }}>Corrija os dados para ver o resultado.</p>;
  if (status === "error" && !R) return <p className="hint" id="sum-side" style={{ margin: 0, color: "var(--red)" }}>{err}</p>;
  if (!R) return <div aria-busy="true"><Sk className="sk-line" style={{ width: "60%" }} /><Sk className="sk-line" /><Sk className="sk-line" style={{ width: "75%" }} /></div>;
  const n = Rst.classes.length, cnt = Rst.classes.map((_, h) => R.cls.filter((c) => c === h).length);
  return (
    <p className="hint" id="sum-side" style={{ margin: 0 }}>
      <b>{pname(st)}</b><br />{Rst.alts.length} alternativas, {Rst.crit.length} critérios, {n} classes, Sort-{Rst.variant}.<br />
      {cnt.map((c, h) => `C${h + 1}: ${c}`).join(" · ")}
    </p>
  );
}

function PdaTab() {
  const { R, Rst, status, load, say } = useProblem();
  const [learn, setLearn] = useState<"both" | "weights" | "profiles">("both");
  const [targets, setTargets] = useState<Record<number, number>>({});
  const [res, setRes] = useState<PdaResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!R) return;
    const init: Record<number, number> = {};
    R.cls.forEach((c, i) => { init[i] = c; });
    setTargets(init);
    setRes(null);
    setErr("");
  }, [R]);

  if (status === "invalid" || !R) {
    return <p className="hint" style={{ margin: 0 }}>Preencha critérios, alternativas e perfis válidos antes de aprender parâmetros por exemplos.</p>;
  }

  const selected: PdaAssignment[] = Rst.alts
    .map((_, i) => (targets[i] !== undefined ? { alternative: i, class_index: targets[i] } : null))
    .filter((x): x is PdaAssignment => x !== null);

  const runPda = async () => {
    if (!selected.length) return say("Selecione a classe desejada de pelo menos 1 alternativa.");
    setBusy(true);
    setErr("");
    try {
      setRes(await api.pda(toProblem(Rst), selected, learn));
    } catch (e) {
      setErr(e instanceof ApiError || e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const applyLearned = () => {
    if (!res) return;
    const ns = clone(Rst);
    ns.preset = "custom";
    if (learn !== "profiles") ns.crit.forEach((c, j) => { c.w = +res.weights[j].toFixed(4); });
    if (learn !== "weights") {
      const learntProfs = res.profiles.map((p) => ({ n: p.name, v: p.values }));
      if (ns.variant === "B") ns.lim = learntProfs;
      else ns.cen = learntProfs;
    }
    load(ns, "Pesos e perfis aprendidos aplicados ao problema.");
  };

  const maxConf = res ? Math.max(1, ...res.confusion.flat()) : 1;

  return (
    <>
      <p className="hint">Elicitação indireta (Seção 5 do artigo): indique a classe desejada para parte ou todas as alternativas e deixe o algoritmo evolutivo ajustar pesos e/ou perfis respeitando a Suposição 5.</p>
      <div className="pda-head">
        <div className="seg" role="group" aria-label="O que aprender">
          <button type="button" aria-pressed={learn === "both"} onClick={() => setLearn("both")}>Pesos e perfis</button>
          <button type="button" aria-pressed={learn === "weights"} onClick={() => setLearn("weights")}>Só pesos</button>
          <button type="button" aria-pressed={learn === "profiles"} onClick={() => setLearn("profiles")}>Só perfis</button>
        </div>
        <div className="row-actions" style={{ marginTop: 0 }}>
          <button type="button" onClick={() => { const next: Record<number, number> = {}; R.cls.forEach((c, i) => { next[i] = c; }); setTargets(next); }}>Usar classes atuais</button>
          <button type="button" onClick={() => setTargets({})}>Limpar</button>
          <button type="button" className="primary" disabled={busy || !selected.length} onClick={runPda}>{busy ? "Aprendendo…" : `Aprender (${selected.length})`}</button>
        </div>
      </div>
      <div className="scroll"><table className="ed" id="tb-pda"><tbody>
        <tr><th>Alternativa</th><th className="n">Atual</th><th>Classe desejada</th></tr>
        {Rst.alts.map((a, i) => (
          <tr key={i}>
            <td><b>{a.n}</b></td>
            <td className="n">C{R.cls[i] + 1}</td>
            <td>
              <select aria-label={`Classe desejada para ${a.n}`} value={targets[i] ?? ""} onChange={(e) => {
                const v = e.target.value;
                setTargets((cur) => {
                  const next = { ...cur };
                  if (v === "") delete next[i];
                  else next[i] = +v;
                  return next;
                });
              }}>
                <option value="">Ignorar</option>
                {Rst.classes.map((c, h) => <option key={h} value={h}>C{h + 1} · {c}</option>)}
              </select>
            </td>
          </tr>
        ))}
      </tbody></table></div>

      {err ? <ErrorBox title="Não foi possível aprender os parâmetros" msg={err} onRetry={runPda} /> : null}
      {res ? (
        <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1.5px solid var(--line)" }} aria-live="polite">
          <div className="big" style={{ marginTop: 0 }}>
            <div className="hot"><b>{Math.round(res.accuracy * 100)}%</b><span>acurácia aprendida ({res.matches}/{res.total})</span></div>
            <div><b>{Math.round(res.baseline_accuracy * 100)}%</b><span>acurácia inicial</span></div>
          </div>
          <div className="grid2">
            <div>
              <h3>Pesos normalizados</h3>
              <div className="scroll"><table><tbody>
                <tr><th>Critério</th><th className="n">Atual</th><th className="n">Aprendido</th></tr>
                {Rst.crit.map((c, j) => (
                  <tr key={j}><td>{c.n}</td><td className="n">{fmt(R.w[j])}</td><td className="n"><b>{fmt(res.weights[j])}</b></td></tr>
                ))}
              </tbody></table></div>
            </div>
            <div>
              <h3>Matriz de confusão</h3>
              <div className="scroll"><table className="heat"><tbody>
                <tr><th></th>{Rst.classes.map((_, h) => <th key={h}>C{h + 1}</th>)}</tr>
                {res.confusion.map((row, r) => (
                  <tr key={r}>
                    <th className="rh">C{r + 1}</th>
                    {row.map((v, c) => {
                      const t = v / maxConf;
                      return <td key={c} style={{ background: `color-mix(in srgb,var(--ink) ${Math.round(t * 85)}%,var(--bg))`, color: t > .5 ? "var(--bg)" : "var(--ink)" }}>{v || ""}</td>;
                    })}
                  </tr>
                ))}
              </tbody></table></div>
            </div>
          </div>
          <h3 style={{ marginTop: 14 }}>Perfis aprendidos ({Rst.variant === "B" ? "limite" : "centrais"})</h3>
          <div className="scroll"><table style={{ marginBottom: 14 }}><tbody>
            <tr><th>Perfil</th>{Rst.crit.map((c, j) => <th key={j} className="n">{c.n.slice(0, 12)}</th>)}</tr>
            {res.profiles.map((p, h) => (
              <tr key={h}><td><b>{p.name}</b></td>{p.values.map((v, j) => <td key={j} className="n">{fmtN(v)}</td>)}</tr>
            ))}
          </tbody></table></div>
          <div className="row-actions" style={{ marginTop: 0 }}>
            <button type="button" className="primary" onClick={applyLearned}>Aplicar ao problema</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function Dados() {
  const { st, ver, edit, change, say, warn } = useProblem();
  const [tab, setTab] = useState<"crit" | "alt" | "cls" | "pda">("crit");
  const [names, setNames] = useState(0);          // nomes de critério mudaram: refaz cabeçalhos das outras tabelas
  const focusId = useRef<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "crit" || q === "alt" || q === "cls" || q === "pda") setTab(q);
  }, []);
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
  const setVariant = (v: "B" | "C") => change((s) => {
    s.variant = v;
    if (s.preset === "hospitais-b" && v === "C") s.preset = "hospitais-c";
    else if (s.preset === "hospitais-c" && v === "B") s.preset = "hospitais-b";
  });
  const onAltPaste = (e: React.ClipboardEvent<HTMLTableElement>) => {
    const raw = e.clipboardData.getData("text");
    if (!raw || (!raw.includes("\t") && !raw.includes("\n"))) return;
    const inp = (e.target as HTMLElement).closest("input");
    if (!inp?.id) return;
    const m = inp.id.match(/^a([nv])-(\d+)(?:-(\d+))?$/);
    if (!m) return;
    e.preventDefault();
    const startRow = +m[2], startCol = m[1] === "n" ? -1 : +m[3];
    const grid = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n+$/, "").split("\n").map((ln) => ln.split("\t"));
    const parseCell = (s: string) => {
      const t = s.trim().replace(/\s+/g, "");
      if (!t) return NaN;
      if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", "."));
      return Number(t);
    };
    let clipped = 0;
    struct((s) => {
      grid.forEach((cells, dr) => {
        const r = startRow + dr;
        if (r >= MAX_ALTERNATIVES) { clipped++; return; }
        while (s.alts.length <= r) {
          s.alts.push({ n: "A" + (s.alts.length + 1), v: s.crit.map((c) => +((c.min + c.max) / 2).toPrecision(4)) });
        }
        cells.forEach((cell, dc) => {
          const c = startCol + dc;
          if (c === -1) { const nm = cell.trim(); if (nm) s.alts[r].n = nm.slice(0, 80); }
          else if (c >= 0 && c < s.crit.length) {
            const v = parseCell(cell);
            if (Number.isFinite(v)) s.alts[r].v[c] = v;
          }
        });
      });
    }, clipped ? `Bloco colado até o limite de ${MAX_ALTERNATIVES} alternativas.` : `${grid.length} ${grid.length === 1 ? "linha colada" : "linhas coladas"}.`);
  };
  const tabOrder: ("crit" | "alt" | "cls" | "pda")[] = ["crit", "alt", "cls", "pda"];
  const onTabKey = (e: React.KeyboardEvent) => {
    const idx = tabOrder.indexOf(tab);
    if (e.key === "ArrowRight") setTab(tabOrder[(idx + 1) % tabOrder.length]);
    else if (e.key === "ArrowLeft") setTab(tabOrder[(idx + tabOrder.length - 1) % tabOrder.length]);
  };

  return (
    <div className="sub on" data-sub="dados">
      <div className="data-grid">
        <section className="card" aria-label="Dados do problema">
          <div className="tabs" role="tablist" onKeyDown={onTabKey}>
            <button role="tab" id="t-crit" aria-controls="p-crit" aria-selected={tab === "crit"} onClick={() => setTab("crit")}>Critérios</button>
            <button role="tab" id="t-alt" aria-controls="p-alt" aria-selected={tab === "alt"} onClick={() => setTab("alt")}>Alternativas</button>
            <button role="tab" id="t-cls" aria-controls="p-cls" aria-selected={tab === "cls"} onClick={() => setTab("cls")}>Classes e perfis</button>
            <button role="tab" id="t-pda" aria-controls="p-pda" aria-selected={tab === "pda"} onClick={() => setTab("pda")}>Aprender (PDA)</button>
          </div>
          <div id="p-crit" role="tabpanel" aria-labelledby="t-crit" hidden={tab !== "crit"}>
            <p className="hint">Peso, sentido e domínio de cada critério. O domínio [mín, máx] é fixo (Suposição 2) e normaliza os valores sem depender das outras alternativas.</p>
            <div className="scroll"><table className="ed" id="tb-crit" key={"c" + ver}><tbody>
              <tr><th>Critério</th><th>Sentido</th><th className="n">Peso</th><th className="n">Mín</th><th className="n">Máx</th><th className="n">w</th><th></th></tr>
              {st.crit.map((c, j) => (
                <tr key={j}>
                  <td><input className="nm" maxLength={80} id={`cn-${j}`} defaultValue={c.n} aria-label="Nome do critério" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.crit[j].n = v; }); }} onBlur={() => setNames((x) => x + 1)} /></td>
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
              <button id="add-crit" disabled={st.crit.length >= MAX_CRITERIA} onClick={() => struct((s) => { s.crit.push({ n: "Critério " + (s.crit.length + 1), t: "max", w: .1, min: 0, max: 100 }); [...s.alts, ...s.lim, ...s.cen].forEach((r) => r.v.push(50)); }, undefined, `cn-${st.crit.length}`)}>+ Critério</button>
              <button id="eq-w" onClick={() => struct((s) => { s.crit.forEach((c) => { c.w = 1; }); })}>Pesos iguais</button>
            </div>
          </div>
          <div id="p-alt" role="tabpanel" aria-labelledby="t-alt" hidden={tab !== "alt"}>
            <p className="hint">Uma linha por alternativa (pode colar direto do Excel ou Google Sheets). Valores fora do domínio são cortados no limite.</p>
            <div className="scroll"><table className="ed" id="tb-alt" key={`a${ver}-${names}`} onPaste={onAltPaste}><tbody>
              <tr><th>Alternativa</th>{st.crit.map((c, j) => <th key={j} className="n">{c.n}</th>)}<th></th></tr>
              {st.alts.map((a, i) => (
                <tr key={i}>
                  <td><input className="nm" maxLength={80} id={`an-${i}`} defaultValue={a.n} aria-label="Nome da alternativa" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.alts[i].n = v; }); }} /></td>
                  {st.crit.map((c, j) => (
                    <td key={j}><input type="number" step="any" id={`av-${i}-${j}`} defaultValue={dv(a.v[j])} aria-label={`${a.n}, ${c.n}`} onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { s.alts[i].v[j] = v; }); }} /></td>
                  ))}
                  <td><button className="x" aria-label="Remover alternativa" onClick={() => del("alt", i)}>✕</button></td>
                </tr>
              ))}
            </tbody></table></div>
            <div className="row-actions"><button id="add-alt" disabled={st.alts.length >= MAX_ALTERNATIVES} onClick={() => struct((s) => { s.alts.push({ n: "A" + (s.alts.length + 1), v: s.crit.map((c) => +((c.min + c.max) / 2).toPrecision(4)) }); }, undefined, `an-${st.alts.length}`)}>+ Alternativa</button></div>
          </div>
          <div id="p-cls" role="tabpanel" aria-labelledby="t-cls" hidden={tab !== "cls"}>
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
                    <td><input className="nm" maxLength={80} id={`cl-${h}`} defaultValue={c} aria-label={`Nome da classe ${h + 1}`} onInput={(e) => { const v = e.currentTarget.value; edit((s) => { s.classes[h] = v; }); }} /></td>
                    <td style={{ width: 44 }}>{n > 2 ? <button className="x" aria-label="Remover classe" onClick={() => del("cls", h)}>✕</button> : null}</td>
                  </tr>
                );
              })}
            </tbody></table></div>
            <div className="row-actions"><button id="add-cls" disabled={n >= MAX_CLASSES} onClick={() => struct((s) => { s.classes.push("Classe " + (s.classes.length + 1)); genProfiles(s); }, "Classe criada; perfis refeitos pelo domínio.")}>+ Classe</button></div>
            <h3 style={{ marginTop: 18 }} id="prof-title">{B ? "Perfis-limite" : "Perfis centrais"}</h3>
            <div className="scroll"><table className="ed" id="tb-prof" key={`p${ver}-${names}-${st.variant}`}><tbody>
              <tr><th>Perfil</th><th></th>{st.crit.map((c, j) => <th key={j} className="n">{c.n}</th>)}</tr>
              {P.map((p, h) => (
                <tr key={h}>
                  <td><input className="nm" maxLength={80} style={{ minWidth: "4.5em" }} id={`pn-${h}`} defaultValue={p.n} aria-label="Nome do perfil" onInput={(e) => { const v = e.currentTarget.value; edit((s) => { profs(s)[h].n = v; }); }} /></td>
                  <td style={{ fontSize: 12, color: "var(--muted)", whiteSpace: "nowrap" }}>{B ? `C${h + 1} | C${h + 2}` : `C${h + 1}`}</td>
                  {st.crit.map((c, j) => (
                    <td key={j}><input type="number" step="any" id={`pv-${h}-${j}`} defaultValue={dv(p.v[j])} aria-label={`${p.n}, ${c.n}`} onInput={(e) => { const v = numVal(e.currentTarget.value); edit((s) => { profs(s)[h].v[j] = v; }); }} /></td>
                  ))}
                </tr>
              ))}
            </tbody></table></div>
            <div className="row-actions"><button id="gen-prof" onClick={() => struct((s) => genProfiles(s), "Perfis espaçados igualmente no domínio.")}>Gerar perfis pelo domínio</button></div>
          </div>
          <div id="p-pda" role="tabpanel" aria-labelledby="t-pda" hidden={tab !== "pda"}>
            <PdaTab />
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

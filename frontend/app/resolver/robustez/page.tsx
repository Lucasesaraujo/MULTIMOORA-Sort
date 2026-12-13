"use client";
// Etapa 5: dependência de outras alternativas, sensibilidade dos perfis e sensibilidade dos pesos.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorBox, Gate, Sk } from "@/components/Work";
import { api, ApiError } from "@/lib/api";
import { cc, toProblem, type Res, type St } from "@/lib/mm";
import { useProblem } from "@/lib/store";
import type { WeightSensitivity } from "@/lib/types";

function WeightSens({ R, Rst }: { R: Res; Rst: St }) {
  const [critIdx, setCritIdx] = useState(0);
  const [ws, setWs] = useState<{ status: "loading" | "ok" | "error"; data: WeightSensitivity | null; err: string }>({ status: "loading", data: null, err: "" });
  const safeIdx = critIdx < Rst.crit.length ? critIdx : 0;

  useEffect(() => {
    const ctrl = new AbortController();
    setWs((x) => ({ ...x, status: "loading", err: "" }));
    api.weightSensitivity(toProblem(Rst), safeIdx, ctrl.signal)
      .then((data) => setWs({ status: "ok", data, err: "" }))
      .catch((e) => {
        if (!ctrl.signal.aborted) setWs({ status: "error", data: null, err: e instanceof ApiError || e instanceof Error ? e.message : String(e) });
      });
    return () => ctrl.abort();
  }, [R, Rst, safeIdx]);

  const n = Rst.classes.length, N = Rst.alts.length;
  const curW = ws.data?.current_weight ?? R.w[safeIdx] ?? 0;
  let closestIdx = 0;
  if (ws.data?.steps.length) {
    ws.data.steps.forEach((s, idx) => {
      if (Math.abs(s.weight - curW) < Math.abs(ws.data!.steps[closestIdx].weight - curW)) closestIdx = idx;
    });
  }

  return (
    <div style={{ marginTop: 28 }}>
      <div className="pda-head">
        <div>
          <h2 style={{ marginBottom: 4 }}>E se o peso de um critério mudar?</h2>
          <p className="hint" style={{ margin: 0 }}>Varia o peso do critério escolhido de 0% a 100%, mantendo a proporção entre os demais. Peso atual: {(curW * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%.</p>
        </div>
        <select id="ws-crit" aria-label="Critério para sensibilidade" value={safeIdx} onChange={(e) => setCritIdx(+e.target.value)}>
          {Rst.crit.map((c, j) => <option key={j} value={j}>{c.n}</option>)}
        </select>
      </div>
      {ws.status === "error" ? <ErrorBox title="Não foi possível testar os pesos" msg={ws.err} /> : null}
      {ws.status === "loading" && !ws.data ? (
        <div className="sens" aria-busy="true">{[...Array(6).keys()].map((i) => [<span key={"wl" + i}><Sk className="sk-text" /></span>, <Sk key={"ws" + i} className="sk-line" style={{ margin: 0, height: 26 }} />])}</div>
      ) : ws.data ? (
        <div className="sens" id="ws-sens" style={{ marginTop: 12 }}>
          {ws.data.steps.map((s, idx) => [
            <span key={"wl" + s.weight} className={idx === closestIdx ? "cur" : ""}>{Math.round(s.weight * 100)}%</span>,
            <div key={"ws" + s.weight} className="stack">
              {[...Array(n).keys()].reverse().map((h) => { const col = cc(h, n), c = s.class_counts[h] ?? 0, w = c / N * 100; return <i key={h} style={{ width: w + "%", background: col.c, "--t": col.t } as React.CSSProperties} title={`C${h + 1}: ${c}`}>{w > 9 ? "C" + (h + 1) + " " + c : ""}</i>; })}
            </div>,
          ])}
        </div>
      ) : null}
    </div>
  );
}

export default function Robustez() {
  const { Rst, rob, setRobActive, retryRob, status } = useProblem();
  useEffect(() => { setRobActive(true); return () => setRobActive(false); }, [setRobActive]);
  const loading = rob.status === "loading" || rob.status === "idle" || status === "loading";
  const D = rob.data, n = Rst.classes.length, N = Rst.alts.length;
  const left = rob.status === "error" ? <ErrorBox title="Não foi possível testar a robustez" msg={rob.err} onRetry={retryRob} />
    : loading && !D ? <><div className="big" aria-busy="true"><Sk className="sk-big" /><Sk className="sk-big" /></div><ul className="cf">{[0, 1, 2].map((i) => <li key={i}><Sk className="sk-line" style={{ margin: 0, width: `${80 - i * 15}%` }} /></li>)}</ul></>
    : D && <>
      <div className="big"><div className="hot"><b id="rv-a">{D.changesA ?? "–"}</b><span>mudanças de classe, regra do artigo</span></div><div><b id="rv-p">{D.changesP ?? "–"}</b><span>mudanças, regra par a par</span></div></div>
      <ul id="rv-list" className="cf">
        {D.changesA === null ? <li>Teste desligado para mais de 150 alternativas.</li>
          : D.list.length ? <>{D.list.slice(0, 6).map((o, i) => <li key={i}><b>{o.how}:</b> {o.ch.join(", ")}</li>)}{D.list.length > 6 && <li>e mais {D.list.length - 6} cenários.</li>}</>
            : <li>Nenhuma mudança nos {D.scen} cenários com a regra do artigo.</li>}
      </ul>
    </>;
  const right = rob.status === "error" ? null
    : loading && !D ? <div className="sens" aria-busy="true">{[...Array(9).keys()].map((i) => [<span key={"l" + i}><Sk className="sk-text" /></span>, <Sk key={"s" + i} className="sk-line" style={{ margin: 0, height: 26 }} />])}</div>
    : D && <div className="sens" id="sens">
      {D.sens.map((s) => [
        <span key={"l" + s.shift} className={s.shift === 0 ? "cur" : ""}>{(s.shift > 0 ? "+" : "") + s.shift.toLocaleString("pt-BR")}%</span>,
        <div key={"s" + s.shift} className="stack">
          {[...Array(n).keys()].reverse().map((h) => { const col = cc(h, n), c = s.cnt[h] ?? 0, w = c / N * 100; return <i key={h} style={{ width: w + "%", background: col.c, "--t": col.t } as React.CSSProperties} title={`C${h + 1}: ${c}`}>{w > 9 ? "C" + (h + 1) + " " + c : ""}</i>; })}
        </div>,
      ])}
    </div>;
  return (
    <div className="sub on" data-sub="robustez">
      <Gate skeleton={<div className="grid2"><div><Sk className="sk-big" /></div><div><Sk className="sk-big" /></div></div>}>
        {(R) => (
          <>
            <div className="grid2" aria-busy={loading}>
              <div>
                <h2>A classe depende das outras alternativas?</h2>
                <p>A Propriedade 3 promete que incluir ou remover alternativas não muda a classe das demais. Testamos nos seus dados: remover cada alternativa e incluir uma ideal e uma anti-ideal.</p>
                {left}
                <p className="hint">Na reprodução da equipe, incluir uma alternativa mudou a classe de outra em cerca de 16% de 3.000 instâncias aleatórias. A variante par a par não teve nenhuma mudança.</p>
              </div>
              <div>
                <h2>E se os perfis forem mais exigentes?</h2>
                <p>Distribuição das classes deslocando todos os perfis de −10% a +10% do domínio, na regra escolhida. O artigo fez de −5% a +5% no caso do GHSI.</p>
                {right}
              </div>
            </div>
            <WeightSens R={R} Rst={Rst} />
          </>
        )}
      </Gate>
      <div className="next"><Link className="btn" href="/resolver/calculo" scroll={false}>← Cálculo</Link><Link className="btn primary" href="/relatorios">Exportar relatório →</Link></div>
    </div>
  );
}

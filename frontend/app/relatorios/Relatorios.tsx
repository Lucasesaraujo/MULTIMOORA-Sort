"use client";
// Relatório completo: prévia em páginas A4 e exportação (PDF e CSV pela API).
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SlowNote, BusyNote, ErrorBox, Sk } from "@/components/Work";
import { api, ApiError, saveBlob } from "@/lib/api";
import { pname, toProblem } from "@/lib/mm";
import { tplFull } from "@/lib/report";
import { useProblem } from "@/lib/store";

export default function Relatorios() {
  const { R, Rst, st, status, err, warn, retry, say, ready, rob, setRobActive } = useProblem();
  const [busy, setBusy] = useState<"" | "pdf" | "res" | "in">("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setRobActive(true); return () => setRobActive(false); }, [setRobActive]);
  const pages = useMemo(() => (R ? tplFull(R, Rst, rob.data) : null), [R, Rst, rob.data]);

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => { const w = el.clientWidth; if (!w) return; el.style.setProperty("--s", Math.min(1, (w - 4) / 794).toFixed(4)); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [pages]);

  const run = async (kind: "pdf" | "res" | "in") => {
    if (kind !== "in" && !R) return say("Corrija os dados antes de exportar.");
    setBusy(kind);
    try {
      if (kind === "pdf") { say("Gerando PDF…"); saveBlob(await api.exportPdf(toProblem(Rst)), "multimoora-sort-relatorio-completo.pdf"); say("Arquivo salvo: multimoora-sort-relatorio-completo.pdf"); }
      else if (kind === "res") { saveBlob(await api.exportCsv(toProblem(Rst), "results"), "multimoora-sort-resultados.csv"); say("Arquivo salvo: multimoora-sort-resultados.csv"); }
      else { saveBlob(await api.exportCsv(toProblem(st), "input"), "multimoora-sort-entrada.csv"); say("Arquivo salvo: multimoora-sort-entrada.csv"); }
    } catch (e) {
      const m = e instanceof ApiError || e instanceof Error ? e.message : String(e);
      say(kind === "pdf" ? `Falha ao gerar o PDF: ${m.replace(/\.$/, "")}.` : `Não foi possível salvar o arquivo: ${m.replace(/\.$/, "")}.`);
    } finally { setBusy(""); }
  };

  let preview: React.ReactNode;
  if (status === "invalid") preview = <ErrorBox title="Os dados precisam de correção" msg={`Corrija os dados na área de trabalho para ver o relatório. ${warn}`}><Link className="btn" href="/resolver/dados">Corrigir em Dados</Link></ErrorBox>;
  else if (status === "error" && !R) preview = <ErrorBox title="Não foi possível montar o relatório" msg={err} onRetry={retry} />;
  else if (!pages || !ready) preview = <div aria-busy="true" aria-label="Montando o relatório"><SlowNote active /><Sk className="sk-page" /></div>;
  else preview = pages.map((p, i) => <div className="pv" key={i}><div className="paper" dangerouslySetInnerHTML={{ __html: p }} /></div>);

  return (
    <section className="page on" data-page="relatorios">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Relatórios</div>
        <h1>Relatório</h1>
        <p>O relatório completo é montado com os dados do problema aberto em Resolver. Confira a prévia e exporte em PDF, ou baixe as planilhas em CSV.</p>
      </div></div>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <div className="tpl-grid">
          <div>
            <div className="card">
              <h3>O que o relatório traz</h3>
              <ol className="toc">
                <li><b>Resumo</b>, com quantas alternativas caem em cada classe e a régua δ</li>
                <li><b>Resultado</b>: ranking com y (RS), z (RP), u (FMF), δ* e δ</li>
                <li><b>Dados de entrada</b>: critérios, pesos, domínios e perfis</li>
                <li><b>Cálculo</b> passo a passo da matriz V = [X ; P]</li>
                <li><b>Robustez</b>: reversão de ranking e sensibilidade dos perfis</li>
                <li><b>Método</b>, referências e equipe</li>
              </ol>
            </div>
            <div className="card" style={{ marginTop: 16 }}>
              <h3>Planilhas (CSV)</h3>
              <p className="hint">Para abrir no Excel ou reimportar aqui.</p>
              <div className="row-actions" style={{ marginTop: 0 }}>
                <button id="b-csv-res" disabled={!!busy} onClick={() => run("res")}>{busy === "res" ? "Gerando…" : "Resultados"}</button>
                <button id="b-csv-in" disabled={!!busy} onClick={() => run("in")}>{busy === "in" ? "Gerando…" : "Dados de entrada"}</button>
              </div>
            </div>
          </div>
          <div className="preview">
            <div className="pv-bar"><div><b>Relatório completo</b><div className="hint" id="pv-info" style={{ margin: 0 }}>{pages ? `${pages.length} ${pages.length === 1 ? "página" : "páginas"} A4 · ${pname(Rst)}` : ""}</div></div>
              <div className="row-actions" style={{ marginTop: 0 }}>
                <button id="b-print" disabled={!pages} onClick={() => window.print()}>Imprimir</button>
                <button className="primary" id="b-pdf" disabled={!!busy || !R} onClick={() => run("pdf")}>{busy === "pdf" ? "Gerando PDF…" : "Exportar PDF"}</button>
              </div>
            </div>
            {status === "error" && R ? <BusyNote /> : null}
            <div className="pv-pages" id="pv-pages" ref={box}>{preview}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

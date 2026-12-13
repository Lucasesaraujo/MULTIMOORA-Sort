"use client";
// Cabeçalho da área de trabalho, etapas e importação de CSV (porte do protótipo).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { encodeScenario, fresh, fromProblem, PRESETS, presetNote } from "@/lib/mm";
import { useProblem } from "@/lib/store";

const SUBS: [string, string][] = [["dados", "Dados"], ["resultado", "Resultado"], ["explicacao", "Explicação"], ["calculo", "Cálculo"], ["robustez", "Robustez"]];

export function useCsvImport() {
  const { st, load, say } = useProblem();
  const [importing, setImporting] = useState(false);
  const run = useCallback(async (f: File) => {
    setImporting(true); say(`Importando ${f.name}…`);
    try {
      const r = await api.parseCsv(f);
      const ns = fromProblem(r.problem, st);
      ns.name = f.name.replace(/\.(csv|txt)$/i, "") || undefined;
      const genB = r.generated_profiles.includes("boundary"), genC = r.generated_profiles.includes("central");
      if (genB && !genC) ns.variant = "C";
      if (genC && !genB) ns.variant = "B";
      load(ns, `${f.name || "CSV"}: ${ns.alts.length} alternativas, ${ns.crit.length} critérios${r.domain_inferred ? "; domínio tirado dos dados" : ""}.`);
    } catch (e) {
      say("Não foi possível importar: " + (e instanceof ApiError || e instanceof Error ? e.message.replace(/\.$/, "") : String(e)) + ".");
    } finally { setImporting(false); }
  }, [st, load, say]);
  return { run, importing };
}

export default function Workspace({ children }: { children: React.ReactNode }) {
  const { st, load, canUndo, undo, say } = useProblem();
  const path = usePathname(), sub = path.split("/")[2] || "dados";
  const { run, importing } = useCsvImport();
  const prev = useRef(sub);

  const shareLink = async () => {
    const code = encodeScenario(st);
    if (code.length > 8192) return say("Cenário grande demais para compartilhar por link; exporte o CSV de entrada.");
    const url = `${window.location.origin}/resolver/resultado#c=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      say("Link do cenário copiado.");
    } catch {
      window.location.hash = `c=${code}`;
      say("Link gerado na barra de endereço.");
    }
  };

  /* ao trocar de etapa, volta para o topo das etapas se a página estiver rolada abaixo delas */
  useEffect(() => {
    if (prev.current === sub) return; prev.current = sub;
    const sn = document.querySelector(".subnav") as HTMLElement | null;
    if (sn && window.scrollY > sn.offsetTop) window.scrollTo(0, sn.offsetTop - 68);
  }, [sub]);

  /* arrastar e soltar um CSV em qualquer ponto da área de trabalho */
  useEffect(() => {
    const dz = () => document.getElementById("drop");
    const over = (e: DragEvent) => { e.preventDefault(); dz()?.classList.add("on"); };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) dz()?.classList.remove("on"); };
    const drop = (e: DragEvent) => { e.preventDefault(); dz()?.classList.remove("on"); const f = e.dataTransfer?.files[0]; if (f) run(f); };
    document.addEventListener("dragenter", over); document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave); document.addEventListener("drop", drop);
    return () => { document.removeEventListener("dragenter", over); document.removeEventListener("dragover", over); document.removeEventListener("dragleave", leave); document.removeEventListener("drop", drop); };
  }, [run]);

  return (
    <section className="page on" data-page="resolver">
      <div className="ws-head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Resolver</div>
        <div className="ws-top">
          <div><h1>Área de trabalho</h1><p className="hint" id="preset-note" style={{ margin: "6px 0 0" }}>{presetNote(st)}</p></div>
          <div className="ws-actions">
            <label className="lbl" htmlFor="preset">Problema</label>
            <select id="preset" value={st.preset in PRESETS ? st.preset : "custom"}
              onChange={(e) => { const v = e.target.value; if (v !== "custom") load(fresh(v), "Problema carregado."); }}>
              <option value="hospitais-b">Hospitais · Sort-B</option>
              <option value="hospitais-c">Hospitais · Sort-C</option>
              <option value="fornecedores">Fornecedores (custo)</option>
              <option value="startups">Startups (aceleração)</option>
              <option value="custom">Meus dados</option>
            </select>
            <label className="btn" htmlFor="f-csv" aria-disabled={importing}>
              <input type="file" id="f-csv" className="vh" accept=".csv,text/csv,text/plain" disabled={importing}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f); e.target.value = ""; }} />
              {importing ? "Importando…" : "Importar CSV"}
            </label>
            <button id="b-share" onClick={shareLink}>Copiar link</button>
            <Link className="btn" href="/relatorios">Exportar</Link>
            <button id="b-undo" disabled={!canUndo} onClick={undo}>Desfazer</button>
          </div>
        </div>
      </div></div>
      <nav className="subnav" aria-label="Etapas"><div className="wrap">
        {SUBS.map(([k, label], i) => (
          <Link key={k} href={`/resolver/${k}`} scroll={false} data-sub={k} aria-current={sub === k ? "page" : undefined}><b>{i + 1}</b>{label}</Link>
        ))}
      </div></nav>
      <div className="wrap">{children}</div>
    </section>
  );
}

"use client";
// Etapa 4: cálculo passo a passo (porte de renderSteps).
import Link from "next/link";
import { BusyNote, Gate, TableSkeleton } from "@/components/Work";
import { fmt } from "@/lib/mm";
import { useProblem } from "@/lib/store";

export default function Calculo() {
  const { Rst } = useProblem();
  return (
    <div className="sub on" data-sub="calculo">
      <h2>Cálculo passo a passo</h2>
      <p>V = [X ; P]: alternativas e perfis empilhados (Eq. 10). RS e FMF, maior é melhor; RP, menor é melhor. δ* soma a linha de μ; nos perfis, só as colunas das alternativas (Eq. 25).</p>
      <BusyNote />
      <Gate skeleton={<TableSkeleton rows={7} />}>
        {(R) => {
          const G = R.G, N = R.n, names = [...Rst.alts.map((a) => a.n), ...R.P.map((p) => p.n)];
          return (
            <>
              <div className="scroll"><table id="tb-steps"><tbody>
                <tr><th>Linha</th><th>Normalizado</th><th className="n">y · RS</th><th className="n">z · RP</th><th className="n">u · FMF</th><th className="n">Posições</th><th className="n">δ*</th><th className="n">δ</th><th>Classe</th></tr>
                {G.R.map((r, i) => (
                  <tr key={i} style={i >= N ? { color: "var(--red)" } : undefined}>
                    <td><b>{names[i]}</b>{i >= N ? " (perfil)" : ""}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{r.map((v) => fmt(v, 2)).join(" · ")}</td>
                    <td className="n">{fmt(G.L.y[i])}</td><td className="n">{fmt(G.L.z[i])}</td><td className="n">{fmt(G.L.u[i])}</td>
                    <td className="n">{G.pos[0][i]} · {G.pos[1][i]} · {G.pos[2][i]}</td><td className="n">{G.ds[i]}</td>
                    <td className="n"><b>{fmt(G.d[i])}</b></td><td>{i < N ? "C" + (R.cls[i] + 1) : ""}</td>
                  </tr>
                ))}
              </tbody></table></div>
              <p className="hint" id="ref-line" style={{ marginTop: 8 }}>Pesos normalizados: {R.w.map((x) => fmt(x)).join(" · ")}. Ponto de referência r = ({G.L.ref.map((x) => fmt(x, 2)).join("; ")}), o melhor valor de cada coluna contando os perfis.{Rst.shift ? ` Perfis deslocados ${Rst.shift > 0 ? "+" : ""}${Rst.shift}% do domínio.` : ""}</p>
            </>
          );
        }}
      </Gate>
      <div className="next"><Link className="btn" href="/resolver/explicacao" scroll={false}>← Explicação</Link><Link className="btn primary" href="/resolver/robustez" scroll={false}>Testar a robustez →</Link></div>
    </div>
  );
}

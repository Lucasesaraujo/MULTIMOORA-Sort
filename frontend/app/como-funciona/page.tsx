import type { Metadata } from "next";
import Link from "next/link";
import AbcFigure from "./AbcFigure";
import DemoVideo from "./DemoVideo";

export const metadata: Metadata = { title: "Como funciona" };

/* Exemplo A, B, C dos slides: pesos 0,5 e 0,5. Valores do motor (constantes, não dependem do usuário). */
const ABC = { y: [0.6, 0.6, 0.75], z: [0.4, 0.2, 0.25], u: [0.4472135954999579, 0.6, 0.7071067811865476], pos: [[2, 2, 1], [3, 1, 2], [3, 2, 1]], ds: [0, 4, 6] };
const f = (v: number, d: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

export default function Page() {
  return (
    <section className="page on" data-page="metodo">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Como funciona</div>
        <h1>Como o método funciona</h1>
        <p>Seis passos, da matriz de decisão à classe de cada alternativa.</p>
      </div></div>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <ol className="pipe"><span className="tok"></span>
          <li><b>Montar V</b>Alternativas e perfis na mesma matriz.<span className="f">V = [X ; P]</span></li>
          <li><b>Normalizar</b>Min–max com domínio fixo; custo invertido.<span className="f">r = (v − mín)/(máx − mín)</span></li>
          <li><b>Três lentes</b>RS soma, RP pior desvio, FMF produto.<span className="f">y, z, u</span></li>
          <li><b>Campeonatos</b>Incidência por lente e vitórias indiretas.<span className="f">μ = Σ (M + M²)</span></li>
          <li><b>Grau δ</b>Soma das linhas, normalizada.<span className="f">δ = (δ* − mín)/(máx − mín)</span></li>
          <li><b>Classe</b>B: primeiro perfil superado. C: perfil central mais próximo.<span className="f">δ ≥ δ(p<sub>h</sub>)</span></li>
        </ol>
        <div className="video-sec">
          <h2>Demonstração em vídeo</h2>
          <div className="video-grid">
            <DemoVideo
              videoId="cj0zP-qk25U"
              title="MULTIMOORA-Sort — Demonstração completa do sistema (CIn-UFPE)"
              duration="02:28"
            />
            <div>
              <p>Veja o sistema em ação em menos de três minutos: entrada de dados, régua de dominância δ, comparação entre Sort-B, Sort-C e a extensão par a par, explicação contrafactual, análise de robustez e exportação do relatório em PDF.</p>
              <p className="hint">Legendas em português disponíveis no player do YouTube.</p>
              <div className="row-actions">
                <Link className="btn primary" href="/resolver/dados">Abrir o sistema</Link>
                <a className="btn" href="https://www.youtube.com/watch?v=cj0zP-qk25U" target="_blank" rel="noopener noreferrer">Assistir no YouTube ↗</a>
              </div>
            </div>
          </div>
        </div>
        <h2 style={{ marginTop: 40 }}>As três lentes</h2>
        <div className="formulas">
          <div><b>Sistema de Razão (RS)</b>Soma ponderada. Compensatório: um ponto forte cobre um fraco.<span className="f">y<sub>i</sub> = Σ<sub>j</sub> w<sub>j</sub> r<sub>ij</sub></span>Maior é melhor.</div>
          <div><b>Ponto de Referência (RP)</b>Pior desvio ponderado ao ideal (Tchebycheff). Não compensatório.<span className="f">z<sub>i</sub> = max<sub>j</sub> w<sub>j</sub> |r<sub>j</sub><sup>*</sup> − r<sub>ij</sub>|</span>Menor é melhor.</div>
          <div><b>Forma Multiplicativa (FMF)</b>Média geométrica ponderada. Parcialmente compensatório.<span className="f">u<sub>i</sub> = Π<sub>j</sub> r<sub>ij</sub><sup>w<sub>j</sub></sup></span>Maior é melhor.</div>
          <div><b>Grafo de dominância</b>Cada lente vira um campeonato; M² conta vitórias indiretas.<span className="f">μ = Σ<sub>lentes</sub> (M + M²)</span>δ* soma as linhas de μ.</div>
        </div>
        <div className="grid2" style={{ marginTop: 40 }}>
          <div>
            <h2>Por que três lentes?</h2>
            <p>O exemplo A, B, C dos slides: pesos 0,5 e 0,5, A = (1,0; 0,2), B = (0,6; 0,6), C = (0,5; 1,0). Cada lente reage de um jeito ao ponto fraco de A, e o grafo de dominância decide.</p>
            <div className="scroll"><table id="tb-abc"><tbody>
              <tr><th>Alt.</th><th className="n">y · RS</th><th className="n">z · RP</th><th className="n">u · FMF</th><th className="n">Força</th></tr>
              {["A", "B", "C"].map((n, i) => (
                <tr key={n}><td><b>{n}</b></td><td className="n">{f(ABC.y[i], 2)} ({ABC.pos[0][i]}º)</td><td className="n">{f(ABC.z[i], 2)} ({ABC.pos[1][i]}º)</td><td className="n">{f(ABC.u[i], 3)} ({ABC.pos[2][i]}º)</td><td className="n"><b>{ABC.ds[i]}</b></td></tr>
              ))}
            </tbody></table></div>
          </div>
          <div className="fig" style={{ background: "var(--panel)", borderRadius: 18 }}><AbcFigure pos={ABC.pos} ds={ABC.ds} /></div>
        </div>
        <h2 style={{ marginTop: 40 }}>Perfis: nota de corte ou aluno típico</h2>
        <div className="grid2">
          <div className="card"><h3>Sort-B · perfis-limite</h3><p>Cada perfil separa duas classes vizinhas: k classes pedem k − 1 perfis. Fronteiras nítidas, como uma nota de corte. A alternativa vai para a classe do primeiro perfil, de cima para baixo, cujo δ ela alcança.</p></div>
          <div className="card"><h3>Sort-C · perfis centrais</h3><p>Cada perfil representa a alternativa típica da classe: k classes pedem k perfis. Fronteiras nebulosas, como a qualidade de hospitais. A alternativa vai para a classe do perfil com δ mais próximo.</p></div>
        </div>
        <p className="hint" style={{ marginTop: 12 }}>Suposição 5: o perfil de uma classe melhor é pelo menos tão bom em todos os critérios. Base: TOPSIS-Sort-B e -C, de Lima Silva e de Almeida Filho (2020).</p>
      </div>
    </section>
  );
}

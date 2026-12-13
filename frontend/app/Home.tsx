"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Ruler, { type RulerData } from "@/components/Ruler";
import { H, fresh, zonesFor } from "@/lib/mm";
import { useProblem } from "@/lib/store";

/* régua da página inicial, sempre com o exemplo dos hospitais (Sort-B, δ em escala comum) */
const HOME = { dp: [0.36363636363636365, 0.022727272727272728], d: [1, 0.3409090909090909, 0.3181818181818182, 0], cls: [0, 1, 1, 2] };
const homeCC = (h: number) => { const t = 1 - .78 * h / 2; return { c: `color-mix(in srgb,var(--ink) ${Math.round(t * 100)}%,var(--grey))` }; };
const DATA: RulerData = {
  zones: zonesFor(HOME.dp, "B", 3, H.classes, homeCC),
  cuts: H.lim.map((p, h) => ({ name: p.n, d: HOME.dp[h] })),
  pins: H.alts.map((a, i) => ({ key: a.n, name: a.n, d: HOME.d[i], small: "C" + (HOME.cls[i] + 1) })),
};

export default function Home() {
  const { st, load } = useProblem();
  const router = useRouter();
  const openExample = () => {
    if (st.preset !== "hospitais-b" || st.variant !== "B" || st.mode !== "artigo" || st.delta !== "comum" || st.shift !== 0) {
      load(fresh("hospitais-b"));
    }
    router.push("/resolver/resultado");
  };
  return (
    <section className="page on" data-page="inicio">
      <div className="hero">
        <div className="wrap">
          <div>
            <div className="kicker"><b>CIN0192 · Método 11</b>Sistemas de Apoio à Decisão</div>
            <h1>Classifique alternativas em classes ordenadas</h1>
            <p className="lede">Informe critérios, alternativas e as notas de corte de cada classe. O MULTIMOORA-Sort combina três formas de avaliar, soma as vitórias num grafo de dominância e explica cada resultado.</p>
            <div className="cta"><Link className="btn primary" href="/resolver/dados">Resolver um problema</Link><button className="btn" id="cta-ex" onClick={openExample}>Abrir o exemplo dos hospitais</button></div>
          </div>
          <div className="show">
            <h3>Exemplo dos hospitais, Sort-B</h3>
            <p>Quatro hospitais e dois perfis-limite na mesma régua de dominância δ.</p>
            <Ruler id="rule-home" data={DATA} />
          </div>
        </div>
      </div>
      <div className="band"><div className="wrap">
        <div className="feat">
          <Link href="/resolver/dados"><svg><use href="#i-data" /></svg><b>Entre com os dados do seu jeito</b><span>Edite tabelas na tela ou importe um CSV. Pesos, sentido (benefício ou custo), domínio e perfis de cada classe.</span><em>Ir para Dados →</em></Link>
          <Link href="/como-funciona"><svg><use href="#i-lens" /></svg><b>Três lentes, um veredito</b><span>Sistema de Razão, Ponto de Referência e Forma Multiplicativa, agregados por um grafo de dominância.</span><em>Ver como funciona →</em></Link>
          <Link href="/resolver/explicacao"><svg><use href="#i-why" /></svg><b>Cada classe explicada</b><span>Compare a alternativa com cada perfil e veja a menor mudança que a levaria a uma classe melhor.</span><em>Ver uma explicação →</em></Link>
        </div>
      </div></div>
      <div className="band" style={{ paddingTop: 0 }}><div className="wrap">
        <h2>Em três passos</h2>
        <ol className="steps3" style={{ padding: 0, margin: "18px 0 0" }}>
          <li><b>Descreva o problema</b>Critérios com peso e domínio, as alternativas e as classes da melhor para a pior.</li>
          <li><b>Defina a régua</b>Perfis-limite (notas de corte) ou perfis centrais (a alternativa típica de cada classe).</li>
          <li><b>Leia e exporte</b>Classes, ranking, explicação e o relatório completo em PDF, ou os dados em CSV.</li>
        </ol>
      </div></div>
      <div className="band paper-band"><div className="wrap">
        <div>
          <h2>Baseado em um artigo de 2026</h2>
          <p>Guria, Dutta, Guha e Martínez. MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation. Computers &amp; Industrial Engineering, 211, 111598.</p>
        </div>
        <div className="cta"><Link className="btn" href="/artigo">O artigo e a reprodução</Link><a className="btn" href="https://doi.org/10.1016/j.cie.2025.111598">DOI</a></div>
      </div></div>
    </section>
  );
}

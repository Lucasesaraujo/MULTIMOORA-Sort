import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "O artigo" };

const ACC: [string, number[]][] = [["Perfis-limite (B)", [59.2, 25.6, 30.2]], ["Perfis centrais (C)", [53.4, 38.1, 24.5]]];
const METHODS = ["MULTIMOORA-Sort", "TODIMSort", "FlowSort"];

export default function Page() {
  return (
    <section className="page on" data-page="artigo">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / O artigo</div>
        <h1>O artigo e a reprodução da equipe</h1>
        <p>Guria, Dutta, Guha e Martínez (2026), <i>Computers &amp; Industrial Engineering</i> 211, 111598.</p>
      </div></div>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <h2>Os dois casos do artigo</h2>
        <div className="grid2">
          <div>
            <h3>Segurança sanitária global (GHSI 2021)</h3>
            <p className="hint">Elicitação direta, Sort-B.</p>
            <div className="big four"><div><b>195</b><span>países</span></div><div><b>310</b><span>critérios, de 6 categorias a 171 métricas</span></div><div><b>3</b><span>classes de preparo</span></div><div><b>67 | 34</b><span>perfis-limite (0–100)</span></div></div>
            <p>Pesos iguais. δ(p1) = 0,80 e δ(p2) = 0,12. A maioria dos países fica em C2 e C3. Topo da C1: EUA 1,00, Austrália 0,98, Canadá 0,94 e Reino Unido 0,92. Brasil: δ = 0,48, em C2. Variar os perfis de −5% a +5% muda pouco a distribuição.</p>
          </div>
          <div>
            <h3>Liberdade econômica (Heritage 2023)</h3>
            <p className="hint">Elicitação indireta: desagregação de preferências (PDA).</p>
            <p>184 países (o resumo diz 180), 12 critérios de 0 a 100 e 5 classes. Um algoritmo genético aprende pesos e perfis a partir de exemplos classificados. Acurácia na configuração padrão:</p>
            <div className="acc" id="acc">
              {ACC.map(([t, v]) => [
                <h4 key={t}>{t}</h4>,
                ...v.map((x, i) => [
                  <span key={t + i + "a"}>{METHODS[i]}</span>,
                  <span key={t + i + "b"} className={`t${i === 0 ? " mm" : ""}`}><i style={{ width: x + "%", animationDelay: i * 120 + "ms" }}></i></span>,
                  <span key={t + i + "c"} className="num" style={{ textAlign: "right" }}>{x.toLocaleString("pt-BR")}%</span>,
                ]),
              ])}
            </div>
            <p className="hint" style={{ marginTop: 10 }}>Em todas as configurações: MULTIMOORA-Sort 50–78%, TODIMSort 15–38%, FlowSort 15–30%. O texto da Seção 6.2.3 troca os valores de TODIMSort e FlowSort em relação à Tabela 10.</p>
          </div>
        </div>
        <h2 style={{ marginTop: 40 }}>O que a reprodução revelou</h2>
        <p>A análise crítica dos slides e o que este sistema faz com cada ponto.</p>
        <div className="crit-grid">
          <div className="ok"><b>1 · Normalização de δ (Eq. 27)</b>Ao pé da letra, δ(p1) = 1 e δ do último perfil = 0. A Tabela 5 (0,80 e 0,12) indica escala comum.<br /><small>Chave “δ escala comum / δ literal”</small></div>
          <div className="ok"><b>2 · Assimetria (Eqs. 24 e 25)</b>Só alternativas pontuam por vencer perfis. Sem H4, H3, pior que p1 em tudo, sobe para C1.<br /><small>Visível na aba Robustez</small></div>
          <div className="ok"><b>3 · Irreversibilidade (Propriedade 3)</b>Incluir uma alternativa mudou a classe de outra em cerca de 16% das instâncias.<br /><small>Testado ao vivo e regra par a par</small></div>
          <div className="ok"><b>4 · Critérios de custo</b>A Eq. 11 já inverte o custo; as Eqs. 12, 13 e 15 invertem de novo.<br /><small>Aqui o custo é invertido uma só vez</small></div>
          <div className="ok"><b>5 · Forma multiplicativa</b>Com min–max, um valor no mínimo do domínio vira 0 e zera o produto.<br /><small>Aviso quando acontece</small></div>
          <div><b>6 · Dependência entre critérios</b>Nenhuma equação modela interação entre critérios; M² mede dominância indireta entre alternativas.<br /><small style={{ color: "var(--muted)" }}>Limitação do método</small></div>
        </div>
        <details style={{ marginTop: 18 }}><summary>Inconsistências de relato no artigo (apêndice A)</summary>
          <div className="scroll"><table><tbody>
            <tr><th>Onde</th><th>O que o texto diz</th><th>O que a equipe encontrou</th></tr>
            <tr><td>Resumo e Seção 9 × Seção 6.2.1</td><td>180 países</td><td>184 países na descrição dos dados</td></tr>
            <tr><td>Seção 6.1 × Tabelas 2–4</td><td>195 países (GHSI)</td><td>189 países listados</td></tr>
            <tr><td>Seção 6.1.3 × Tabelas 2–4</td><td>“apenas 4 países” na C1</td><td>10 países com classe 1</td></tr>
            <tr><td>Tabelas 2–4 × regra de classe</td><td>classes impressas</td><td>9 fora da regra (ex.: Alemanha 0,81 em C2)</td></tr>
            <tr><td>Seção 6.2.3 × Tabela 10</td><td>TODIMSort 30,16%; FlowSort 25,59%</td><td>na tabela, os valores estão trocados</td></tr>
            <tr><td>Seção 7.1.2 × Tabela 13</td><td>país 146 “sobe de classe”</td><td>vai de C3 para C4 (classe pior)</td></tr>
            <tr><td>Seção 5.1</td><td>seleção por roleta</td><td>o procedimento descrito é torneio</td></tr>
            <tr><td>Seções 6.1.4 e 8</td><td>hospitais; fornecedores</td><td>os dois casos são de países</td></tr>
          </tbody></table></div>
        </details>
        <h2 style={{ marginTop: 36 }}>Referências</h2>
        <ol className="refs">
          <li><b>Artigo base.</b> Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation. <i>Computers &amp; Industrial Engineering</i>, 211, 111598. <a href="https://doi.org/10.1016/j.cie.2025.111598">doi:10.1016/j.cie.2025.111598</a></li>
          <li>de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic profiles. <i>Computers &amp; Industrial Engineering</i>, 141, 106328.</li>
          <li>Brauers, W. K. M.; Zavadskas, E. K. (2006). The MOORA method and its application to privatization in a transition economy. <i>Control and Cybernetics</i>, 35(2), 445–469.</li>
          <li>Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition economies. <i>Technological and Economic Development of Economy</i>, 16(1), 5–24.</li>
          <li>Hafezalkotob, A. et al. (2019). An overview of MULTIMOORA for multi-criteria decision-making. <i>Information Fusion</i>, 51, 145–177.</li>
          <li>Wachter, S.; Mittelstadt, B.; Russell, C. (2017). Counterfactual explanations without opening the black box. <i>Harvard Journal of Law &amp; Technology</i>, 31, 841.</li>
        </ol>
      </div>
    </section>
  );
}

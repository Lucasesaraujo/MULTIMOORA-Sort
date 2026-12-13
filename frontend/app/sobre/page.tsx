import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sobre" };

export default function Page() {
  return (
    <section className="page on" data-page="sobre">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Sobre</div>
        <h1>Sobre o projeto</h1>
        <p>Trabalho da disciplina CIN0192 Sistemas de Apoio à Decisão, CIn-UFPE, com o Prof. Adiel Almeida Filho.</p>
      </div></div>
      <div className="wrap grid2" style={{ paddingBottom: 48 }}>
        <div>
          <h2>Equipe</h2>
          <p>Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena</p>
          <h2 style={{ marginTop: 28 }}>Objetivo</h2>
          <p>Replicar e estender os resultados de um artigo real de MCDM numa aplicação web que pessoas sem conhecimento técnico do método consigam usar.</p>
          <h2 style={{ marginTop: 28 }}>Identidade visual</h2>
          <p>Cores do Manual de Identidade Visual CIn-UFPE (2020): vermelho #DB1E2F, vermelho escuro #AF0421, preto #231F20 e cinza claro #E0E1E0. Montserrat e Bitter substituem Proxima Nova e Adelle. Temas claro, escuro e alto contraste no menu do topo.</p>
        </div>
        <div>
          <h2>Do protótipo ao produto</h2>
          <div className="scroll"><table><tbody>
            <tr><th>Parte</th><th>Na entrega</th></tr>
            <tr><td>Frontend</td><td>Next.js com as mesmas telas do protótipo; a régua δ anima os pinos no próprio DOM</td></tr>
            <tr><td>Cálculo</td><td><code>POST /api/solve</code> em FastAPI, testado com o exemplo dos hospitais e contra o protótipo</td></tr>
            <tr><td>Importar CSV</td><td><code>POST /api/csv/parse</code>, mesmo formato</td></tr>
            <tr><td>Exportar</td><td><code>/api/export/pdf</code> e <code>/api/export/csv</code></td></tr>
            <tr><td>Extensões</td><td>Regra par a par, teste de dependência, sensibilidade de perfis e pesos, PDA</td></tr>
            <tr><td>Aprendizado</td><td>Desagregação de preferências (PDA) na aba Aprender em Dados para ajustar pesos e perfis</td></tr>
          </tbody></table></div>
          <p className="hint" style={{ marginTop: 10 }}>Entregáveis: slides, repositório público na disciplina (<a href="https://github.com/adielfilho/SAD">github.com/adielfilho/SAD</a>), aplicação em produção e README com o link do artigo.</p>
        </div>
      </div>
    </section>
  );
}

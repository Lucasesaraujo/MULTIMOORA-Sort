import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page on">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Página não encontrada</div>
        <h1>Esta página não existe</h1>
        <p>O endereço pode ter mudado. As páginas do sistema estão no menu do topo.</p>
      </div></div>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <div className="row-actions"><Link className="btn primary" href="/resolver/dados">Ir para Resolver</Link><Link className="btn" href="/">Voltar ao início</Link></div>
      </div>
    </section>
  );
}

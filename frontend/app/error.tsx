"use client";
// Erro inesperado ao desenhar uma página: mantém o cabeçalho e oferece tentar de novo.
import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <section className="page on">
      <div className="head"><div className="wrap">
        <div className="crumb"><Link href="/">Início</Link> / Erro</div>
        <h1>Algo deu errado nesta página</h1>
        <p>O erro foi só na tela; seus dados continuam salvos neste navegador.</p>
      </div></div>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <div className="err-box" role="alert">
          <h3>Não foi possível mostrar a página</h3>
          <p>{error.message || "Erro desconhecido."}</p>
          <div className="row-actions"><button onClick={reset}>Tentar de novo</button><Link className="btn" href="/">Voltar ao início</Link></div>
        </div>
      </div>
    </section>
  );
}

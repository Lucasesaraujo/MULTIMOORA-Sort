"use client";
// Cabeçalho, rodapé, menu de tema e aviso (toast), com o mesmo HTML do protótipo.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useProblem } from "@/lib/store";

type Mode = "auto" | "light" | "dark" | "hc";
const TH: Record<Mode, [string, string]> = { auto: ["Automático", "i-auto"], light: ["Claro", "i-sun"], dark: ["Escuro", "i-moon"], hc: ["Alto contraste", "i-hc"] };
const NAV: [string, string, string][] = [["/", "inicio", "Início"], ["/resolver/dados", "resolver", "Resolver"], ["/como-funciona", "metodo", "Como funciona"], ["/artigo", "artigo", "O artigo"], ["/relatorios", "relatorios", "Relatórios"], ["/sobre", "sobre", "Sobre"]];
const pageOf = (p: string) => p === "/" ? "inicio" : p.startsWith("/resolver") ? "resolver" : p.startsWith("/como-funciona") ? "metodo" : p.split("/")[1];

export function Icons() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></symbol>
      <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></symbol>
      <symbol id="i-hc" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" /></symbol>
      <symbol id="i-auto" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 21h8M12 17v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></symbol>
      <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></symbol>
      <symbol id="i-data" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M3 9h18M9 9v11M15 9v11" stroke="currentColor" strokeWidth="2" /></symbol>
      <symbol id="i-lens" viewBox="0 0 24 24"><circle cx="7" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="6" r="4" fill="none" stroke="currentColor" strokeWidth="2" /></symbol>
      <symbol id="i-why" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></symbol>
    </svg>
  );
}

function Theme() {
  const [mode, setMode] = useState<Mode>("auto");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { const m = JSON.parse(localStorage.getItem("mmsort-theme") || '"auto"'); if (m in TH) setMode(m); } catch { /* padrão */ }
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen((was) => { if (was) btnRef.current?.focus(); return false; }); }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", onKey); };
  }, []);
  const pick = (m: Mode) => {
    setMode(m); setOpen(false);
    try { localStorage.setItem("mmsort-theme", JSON.stringify(m)); } catch { /* sem armazenamento */ }
    if (m === "auto") document.documentElement.removeAttribute("data-mode"); else document.documentElement.setAttribute("data-mode", m);
  };
  return (
    <div className={`theme${open ? " open" : ""}`} id="theme" ref={ref}>
      <button id="theme-b" ref={btnRef} aria-haspopup="true" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
        <svg className="ic"><use href={"#" + TH[mode][1]} /></svg><span id="theme-l">{TH[mode][0]}</span>
      </button>
      <div className="menu" role="menu" aria-label="Tema">
        {(Object.keys(TH) as Mode[]).map((m) => (
          <button key={m} role="menuitemradio" aria-checked={m === mode} data-theme-v={m} onClick={() => pick(m)}>
            <svg className="ic"><use href={"#" + TH[m][1]} /></svg>{TH[m][0]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SiteHeader() {
  const path = usePathname(), pg = pageOf(path);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className="site">
      <div className="wrap">
        <Link className="logo" href="/" aria-label="MULTIMOORA-Sort, início"><img src="/cin-horizontal-branca.png" alt="CIn · UFPE" className="logo-cin" width={92} height={28} /><b>MULTIMOORA-Sort</b></Link>
        <nav className={`nav${open ? " open" : ""}`} id="nav" aria-label="Principal">
          {NAV.map(([href, key, label]) => <Link key={key} href={href} data-nav={key} aria-current={pg === key ? "page" : undefined}>{label}</Link>)}
        </nav>
        <Theme />
        <button className="burger" id="burger" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(!open)}><svg className="ic"><use href="#i-menu" /></svg></button>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="cols">
          <div><b>MULTIMOORA-Sort</b>Classificação multicritério com três lentes, grafo de dominância e explicações. CIN0192 · CIn-UFPE.</div>
          <div><b>Sistema</b><Link href="/resolver/dados">Resolver</Link><Link href="/relatorios">Relatórios</Link><Link href="/como-funciona">Como funciona</Link></div>
          <div><b>Pesquisa</b><Link href="/artigo">O artigo</Link><a href="https://doi.org/10.1016/j.cie.2025.111598">DOI do artigo</a><a href="https://github.com/adielfilho/SAD">Repositório da disciplina</a></div>
          <div><b>Projeto</b><Link href="/sobre">Sobre e equipe</Link><Link href="/resolver/robustez">Testes de robustez</Link></div>
        </div>
        <div className="bottom">Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena. O exemplo dos hospitais é da equipe; o de fornecedores é fictício. Os dados ficam só neste navegador.</div>
      </div>
    </footer>
  );
}

export function ToastBar() {
  const { toast, undo } = useProblem();
  const [last, setLast] = useState(toast);
  useEffect(() => { if (toast) setLast(toast); }, [toast]);
  const t = toast ?? last;
  return (
    <div className={`toast${toast ? " on" : ""}`} id="toast" role="status">
      <span id="toast-t">{t?.msg}</span>
      <button id="toast-u" hidden={!t?.canUndo} onClick={undo}>Desfazer</button>
    </div>
  );
}

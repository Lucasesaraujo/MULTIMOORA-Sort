import type { Metadata } from "next";
import { Bitter, Montserrat } from "next/font/google";
import { Icons, SiteFooter, SiteHeader, ToastBar } from "@/components/Chrome";
import { ProblemProvider } from "@/lib/store";
import "./globals.css";

// Montserrat e Bitter substituem Proxima Nova e Adelle do manual CIn-UFPE (2020).
const sans = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-sans" });
const serif = Bitter({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: { default: "MULTIMOORA-Sort", template: "%s · MULTIMOORA-Sort" },
  description: "Classificação multicritério ordenada com o MULTIMOORA-Sort. CIN0192 Sistemas de Apoio à Decisão, CIn-UFPE.",
};

// Aplica o tema salvo antes da primeira pintura, para não piscar.
const themeInit = `try{var m=JSON.parse(localStorage.getItem('mmsort-theme')||'"auto"');if(m!=='auto'&&['light','dark','hc'].indexOf(m)>=0)document.documentElement.setAttribute('data-mode',m)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <Icons />
        <ProblemProvider>
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
          <ToastBar />
        </ProblemProvider>
      </body>
    </html>
  );
}

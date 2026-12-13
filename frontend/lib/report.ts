// Prévia HTML do "Relatório completo" (porte de tplFull e paperRule do protótipo).
// O PDF baixado vem de /api/export/pdf, com o mesmo conteúdo.
import { esc, fmt, fmtN, paperC, pname, zonesFor, type Res, type Rob, type St } from "./mm";

const today = () => new Date().toLocaleDateString("pt-BR");
const cfgLine = (st: St) => `Sort-${st.variant} · regra ${st.mode === "par" ? "par a par (extensão)" : "do artigo"} · δ ${st.mode === "par" ? "—" : st.delta === "comum" ? "escala comum" : "literal"}${st.shift ? ` · perfis ${st.shift > 0 ? "+" : ""}${st.shift}%` : ""}`;
const PH = () => `<div class="ph"><img src="/cin-horizontal-branca.png" alt="CIn · UFPE" /><span>CIN0192 Sistemas de Apoio à Decisão</span></div>`;
const PF = (p: number, t: number) => `<div class="pf"><span>MULTIMOORA-Sort · Guria, Dutta, Guha e Martínez (2026)</span><span>${p} de ${t}</span></div>`;
const chunk = <T,>(a: T[], n: number) => { const r: T[][] = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };

function paperRule(R: Res, st: St, W: number) {
  const G = R.G, n = st.classes.length;
  const items = st.alts.map((a, i) => ({ n: a.n, x: G.d[i] * W, w: a.n.length * 6.6 + 16, l: 0, r: 0 })).sort((a, b) => a.x - b.x), rows: number[] = [];
  items.forEach((o) => { o.l = Math.max(0, Math.min(W - o.w, o.x - o.w / 2)); let r = 0; while (rows[r] !== undefined && rows[r] > o.l - 4) r++; rows[r] = o.l + o.w; o.r = r; });
  const nr = Math.max(1, rows.length), ay = nr * 20 + 14, H = ay + 30;
  const zones = zonesFor(R.dp, st.variant, n, st.classes, (h) => ({ c: paperC(h, n).css }));
  let o = `<div class="prule" style="height:${H}px">`;
  zones.forEach((z) => {
    const zw = Math.max(0, z.hi - z.lo) * 100;
    o += `<div class="pz" style="left:${z.lo * 100}%;width:${zw}%;height:${ay}px;background:${paperC(zones.indexOf(z), n).css};opacity:.12"></div>`;
  });
  R.P.forEach((p, h) => { o += `<div class="pc" style="left:${R.dp[h] * W}px;height:${ay + 18}px"><span style="top:${ay + 6}px">${esc(p.n)} · ${fmt(R.dp[h], 2)}</span></div>`; });
  o += `<div class="ax" style="top:${ay}px"></div>`;
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => { o += `<div class="pt" style="left:${t * 100}%;top:${ay + 4}px">${t.toLocaleString("pt-BR")}</div>`; });
  items.forEach((it) => { const ty = it.r * 20; o += `<div class="ps" style="left:${it.x}px;top:${ty + 16}px;height:${ay - ty - 16}px"></div><div class="pl" style="left:${it.l}px;top:${ty}px">${esc(it.n)}</div><div class="pd" style="left:${it.x}px;top:${ay - 3}px"></div>`; });
  return o + "</div>";
}

export function tplFull(R: Res, st: St, rob?: Rob | null) {
  const G = R.G, N = R.n, n = st.classes.length, cnt = st.classes.map((_, h) => R.cls.filter((c) => c === h).length), best = cnt[0];
  const pill = (h: number) => { const c = paperC(h, n); return `<span class="pill" style="background:${c.css};color:${c.txt}">C${h + 1}</span>`; };
  const rankRows = R.order.map((i, p) => {
    const diff = st.mode === "par" && R.cls[i] !== R.clsPaper[i] ? ` <small class="red">(art. C${R.clsPaper[i] + 1})</small>` : "";
    return `<tr><td class="n">${p + 1}</td><td><b>${esc(st.alts[i].n)}</b></td><td class="n">${fmt(G.L.y[i])}</td><td class="n">${fmt(G.L.z[i])}</td><td class="n">${fmt(G.L.u[i])}</td><td class="n">${G.ds[i]}</td><td class="n"><b>${fmt(G.d[i])}</b></td><td>${pill(R.cls[i])} ${esc(st.classes[R.cls[i]])}${diff}</td></tr>`;
  });
  const rk = chunk(rankRows, 13), names = [...st.alts.map((a) => a.n), ...R.P.map((p) => p.n)];
  const vRows = G.R.map((r, i) => `<tr${i >= N ? ' class="red"' : ""}><td><b>${esc(names[i])}</b></td><td>${r.map((v) => fmt(v, 2)).join(" · ")}</td><td class="n">${G.pos[0][i]} · ${G.pos[1][i]} · ${G.pos[2][i]}</td><td class="n">${G.ds[i]}</td><td class="n">${fmt(G.d[i])}</td></tr>`);
  const pages: string[] = [];
  pages.push(`${PH()}<div class="kicker-p">RELATÓRIO DE CLASSIFICAÇÃO MULTICRITÉRIO</div><h1>${esc(pname(st))}</h1><div class="meta">Gerado em ${today()} · ${esc(cfgLine(st))}</div>
    <div class="summary-box"><b>${esc(pname(st))}</b> — ${st.alts.length} alternativas avaliadas em ${st.crit.length} critérios e classificadas em ${n} classes pelo MULTIMOORA-Sort. <b>${best}</b> ${best === 1 ? "alternativa ficou" : "alternativas ficaram"} na melhor classe (<b>${esc(st.classes[0])}</b>).</div>
    <h2><span>1.</span> Resumo por classe</h2>
    <div class="boxes" style="grid-template-columns:repeat(${Math.min(n, 5)},1fr)">${st.classes.map((c, h) => { const pc = paperC(h, n); return `<div style="--c:${pc.css};--t:${pc.txt}"><small>C${h + 1} · ${esc(c)}</small><b>${cnt[h]}</b><em>${Math.round(cnt[h] / Math.max(1, N) * 100)}%</em></div>`; }).join("")}</div>
    <h2>Régua de dominância δ</h2>${paperRule(R, st, 682)}
    <h2><span>2.</span> Resultado e ranking</h2><table><tr><th class="n">#</th><th>Alternativa</th><th class="n">y RS</th><th class="n">z RP</th><th class="n">u FMF</th><th class="n">δ*</th><th class="n">δ</th><th>Classe</th></tr>${rk[0].join("")}</table>`);
  rk.slice(1).forEach((c) => pages.push(`${PH()}<h2><span>2.</span> Resultado (continuação)</h2><table><tr><th class="n">#</th><th>Alternativa</th><th class="n">y RS</th><th class="n">z RP</th><th class="n">u FMF</th><th class="n">δ*</th><th class="n">δ</th><th>Classe</th></tr>${c.join("")}</table>`));
  const vc = chunk(vRows, 20);
  pages.push(`${PH()}<h2><span>3.</span> Dados de entrada</h2><table><tr><th>Critério</th><th>Sentido</th><th class="n">Peso</th><th class="n">Domínio</th></tr>${st.crit.map((c, j) => `<tr><td>${esc(c.n)}</td><td>${c.t === "max" ? "Benefício" : "Custo"}</td><td class="n">${fmt(R.w[j])}</td><td class="n">${fmtN(c.min)} – ${fmtN(c.max)}</td></tr>`).join("")}</table>
    <h2>Perfis ${st.variant === "B" ? "limite" : "centrais"}</h2><table><tr><th>Perfil</th>${st.crit.map((c) => `<th class="n">${esc(c.n.slice(0, 14))}</th>`).join("")}<th class="n">δ</th></tr>${R.P.map((p, h) => `<tr><td><b>${esc(p.n)}</b></td>${p.v.map((v) => `<td class="n">${fmtN(v)}</td>`).join("")}<td class="n">${fmt(R.dp[h])}</td></tr>`).join("")}</table>
    <h2><span>4.</span> Cálculo (V = [X ; P])</h2><table><tr><th>Linha</th><th>Normalizado</th><th class="n">Posições RS · RP · FMF</th><th class="n">δ*</th><th class="n">δ</th></tr>${vc[0].join("")}</table>`);
  vc.slice(1).forEach((c) => pages.push(`${PH()}<h2><span>4.</span> Cálculo (continuação)</h2><table><tr><th>Linha</th><th>Normalizado</th><th class="n">Posições</th><th class="n">δ*</th><th class="n">δ</th></tr>${c.join("")}</table>`));
  const fits = vc.length === 1 && vRows.length + st.crit.length + R.P.length <= 16;
  let sec = 5;
  if (rob) {
    const revHtml = rob.changesA === null
      ? `<p>Teste de reversão omitido acima de 150 alternativas.</p>`
      : `<div class="kpi-p"><div class="hot"><b>${rob.changesA}</b><span>mudanças · regra do artigo (${rob.scen} cenários)</span></div><div><b>${rob.changesP ?? 0}</b><span>mudanças · regra par a par (${rob.scen} cenários)</span></div></div>`;
    const sensBars = rob.sens.map((s) => {
      const segs = [...Array(n).keys()].reverse().map((h) => {
        const cntH = s.cnt[h] ?? 0, w = cntH / Math.max(1, N) * 100, pc = paperC(h, n);
        return w > 0 ? `<i style="width:${w.toFixed(2)}%;background:${pc.css};color:${pc.txt}">${w > 11 ? `C${h + 1} · ${cntH}` : ""}</i>` : "";
      }).join("");
      return `<span class="sl${s.shift === 0 ? " cur" : ""}">${s.shift > 0 ? "+" : ""}${s.shift.toLocaleString("pt-BR")}%</span><div class="sb">${segs}</div>`;
    }).join("");
    const legend = st.classes.map((c, h) => `<span><i style="background:${paperC(h, n).css}"></i>C${h + 1} · ${esc(c)}</span>`).join("");
    const robHTML = `<h2><span>${sec}.</span> Robustez e sensibilidade</h2>${revHtml}
      <h2>Sensibilidade ao deslocamento dos perfis</h2>
      <div class="sens-p">${sensBars}</div>
      <div class="legend-p">${legend}</div>`;
    sec++;
    pages.push(PH() + robHTML);
  }
  const methodHTML = `<h2><span>${sec}.</span> Método</h2><p>Alternativas e perfis formam V = [X ; P]. Os valores são normalizados por min–max com domínio fixo (custo invertido uma vez). Três lentes ordenam as linhas: Sistema de Razão (soma ponderada), Ponto de Referência (pior desvio ponderado ao ideal) e Forma Multiplicativa (produto ponderado). Em cada lente, M marca quem fica à frente de quem e M² conta vitórias indiretas; μ soma M + M² nas três lentes. δ* de uma alternativa soma a linha inteira de μ; o de um perfil, só as colunas das alternativas. δ normaliza δ*. Sort-B: classe do primeiro perfil-limite cujo δ a alternativa alcança. Sort-C: classe do perfil central de δ mais próximo.</p>
    <h2>Referências</h2><p>Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework integrating criteria interactions, explanations, and preference disaggregation. Computers &amp; Industrial Engineering, 211, 111598. doi:10.1016/j.cie.2025.111598</p><p>de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic profiles. Computers &amp; Industrial Engineering, 141, 106328.</p><p>Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition economies. Technological and Economic Development of Economy, 16(1), 5–24.</p>
    <h2>Equipe</h2><p>Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena. CIN0192 · Prof. Adiel Almeida Filho · CIn-UFPE.</p>`;
  if (!rob && fits) pages[pages.length - 1] += methodHTML; else pages.push(PH() + methodHTML);
  return pages.map((p, i) => p + PF(i + 1, pages.length));
}

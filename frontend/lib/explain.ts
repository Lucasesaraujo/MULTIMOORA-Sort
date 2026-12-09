// Textos da explicação (porte de cmpRows e ruleText do protótipo), usados na tela.
import { fmt, type Res, type St } from "./mm";

export function cmpRows(R: Res, st: St, i: number) {
  const G = R.G, N = R.n;
  if (st.mode === "par" && R.pair) return R.pair[i].vs.map((v, h) => ({ p: R.P[h].n, lens: v.lens, score: `${v.wa} × ${v.wb}` }));
  return R.P.map((p, h) => ({ p: p.n, lens: [0, 1, 2].map((l) => Math.sign(G.pos[l][N + h] - G.pos[l][i])), score: fmt(R.dp[h]) }));
}

export function ruleText(R: Res, st: St, i: number) {
  const G = R.G, a = st.alts[i], c = R.cls[i], P = R.P, k = st.classes.length;
  if (st.mode === "par" && R.pair) {
    const vs = R.pair[i].vs;
    if (st.variant === "B") { const h = vs.findIndex((v) => v.wa >= v.wb); return h < 0 ? `${a.n} perde para todos os perfis-limite e fica na pior classe.` : `O primeiro perfil, de cima para baixo, que ${a.n} não perde é ${P[h].n}: classe C${h + 1}.`; }
    return `Classe do perfil central com o placar mais equilibrado (desempate pelo RS): ${P[c].n}, C${c + 1}.`;
  }
  const dp = R.dp, da = G.d[i];
  if (st.variant === "B") { const h = dp.findIndex((x) => da >= x - 1e-12); return h < 0 ? `δ = ${fmt(da)} fica abaixo de todos os perfis-limite: pior classe, C${k}.` : `δ = ${fmt(da)} ≥ δ(${P[h].n}) = ${fmt(dp[h])}${h > 0 ? ` e < δ(${P[h - 1].n}) = ${fmt(dp[h - 1])}` : ""}: classe C${h + 1}.`; }
  return `δ = ${fmt(da)}. O perfil central mais próximo é ${P[c].n} (δ = ${fmt(dp[c])}): classe C${c + 1}.`;
}

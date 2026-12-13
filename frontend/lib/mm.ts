// Estado da área de trabalho e utilidades da tela, portados do protótipo (app.js).
// O cálculo do método fica na API; aqui só há formatação, validação e conversão.
import type { Problem, Robustness, SolveResult } from "./types";

export type CritType = "max" | "min";
export interface Crit { n: string; t: CritType; w: number; min: number; max: number }
export interface RowS { n: string; v: number[] }
export interface St {
  preset: string; name?: string;
  crit: Crit[]; alts: RowS[]; classes: string[]; lim: RowS[]; cen: RowS[];
  variant: "B" | "C"; mode: "artigo" | "par"; delta: "comum" | "literal"; shift: number;
}

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const fmt = (v: number, d = 3) => Number.isFinite(v) ? v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–";
export const fmtN = (v: number) => Number.isFinite(v) ? v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "–";
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

/* ---------- problemas pré-carregados (os mesmos de backend/app/presets.py) ---------- */
export const H = {
  crit: [
    { n: "Segurança do paciente", t: "max", w: .4, min: 0, max: 100 },
    { n: "Disponibilidade de leitos", t: "max", w: .3, min: 0, max: 100 },
    { n: "Qualidade da equipe", t: "max", w: .3, min: 0, max: 100 },
  ] as Crit[],
  alts: ([["H1", 85, 80, 90], ["H2", 95, 15, 95], ["H3", 60, 65, 50], ["H4", 45, 30, 40]] as [string, ...number[]][]).map((r) => ({ n: r[0], v: r.slice(1) as number[] })),
  classes: ["Alta qualidade", "Média qualidade", "Baixa qualidade"],
  lim: [{ n: "p1", v: [70, 70, 70] }, { n: "p2", v: [40, 40, 40] }],
  cen: [{ n: "p1", v: [85, 85, 85] }, { n: "p2", v: [55, 55, 55] }, { n: "p3", v: [25, 25, 25] }],
};
interface PresetDef { variant: "B" | "C"; name: string; note: string; crit: Crit[]; alts: RowS[]; classes: string[]; lim: RowS[]; cen: RowS[] }
export const PRESETS: Record<string, PresetDef> = {
  "hospitais-b": { ...clone(H), variant: "B", name: "Hospitais (Sort-B)", note: "Exemplo numérico da equipe (slides 13–17). Esperado: H1 em C1, H2 e H3 em C2, H4 em C3." },
  "hospitais-c": { ...clone(H), variant: "C", name: "Hospitais (Sort-C)", note: "Mesmos hospitais com perfis centrais 85, 55 e 25 (apêndice C)." },
  "fornecedores": {
    variant: "B", name: "Fornecedores", note: "Exemplo fictício com critérios de custo: 12 fornecedores, 5 critérios com domínios diferentes.",
    crit: [
      { n: "Preço (R$/un)", t: "min", w: .3, min: 20, max: 80 }, { n: "Prazo (dias)", t: "min", w: .2, min: 1, max: 30 },
      { n: "Qualidade", t: "max", w: .25, min: 0, max: 100 }, { n: "Confiabilidade (%)", t: "max", w: .15, min: 50, max: 100 },
      { n: "Sustentabilidade", t: "max", w: .1, min: 0, max: 10 },
    ],
    alts: ([["F01", 42, 7, 88, 96, 7], ["F02", 38, 12, 75, 90, 5], ["F03", 55, 5, 92, 98, 9], ["F04", 35, 15, 62, 82, 4], ["F05", 47, 9, 80, 93, 6], ["F06", 60, 4, 95, 99, 8], ["F07", 40, 10, 70, 88, 3], ["F08", 33, 20, 55, 75, 2], ["F09", 45, 6, 85, 95, 8], ["F10", 50, 8, 78, 91, 7], ["F11", 36, 14, 68, 85, 6], ["F12", 58, 11, 72, 89, 4]] as [string, ...number[]][]).map((r) => ({ n: r[0], v: r.slice(1) as number[] })),
    classes: ["Preferencial", "Aceitável", "Não recomendado"],
    lim: [{ n: "p1", v: [42, 8, 84, 94, 7] }, { n: "p2", v: [48, 12, 70, 87, 4] }],
    cen: [{ n: "p1", v: [40, 6, 90, 97, 8] }, { n: "p2", v: [45, 10, 76, 90, 5] }, { n: "p3", v: [52, 16, 60, 80, 3] }],
  },
  "startups": {
    variant: "B", name: "Startups (aceleração)", note: "16 startups fictícias em 6 critérios (benefício e custo) e 4 classes. Mostra divergência entre a regra do artigo e a par a par.",
    crit: [
      { n: "Receita mensal (R$ mil)", t: "max", w: 3, min: 0, max: 500 },
      { n: "Crescimento mensal (%)", t: "max", w: 2, min: 0, max: 30 },
      { n: "Custo de aquisição de cliente (R$)", t: "min", w: 2, min: 50, max: 1500 },
      { n: "Cancelamento mensal (%)", t: "min", w: 2, min: 0, max: 15 },
      { n: "Maturidade tecnológica (TRL)", t: "max", w: 1.5, min: 1, max: 9 },
      { n: "Impacto social (0-10)", t: "max", w: 1, min: 0, max: 10 },
    ],
    alts: ([
      ["Jangada Pagamentos", 420, 18, 280, 2.1, 8, 6],
      ["Caatinga Agro", 310, 12, 450, 3.5, 7, 9],
      ["Frevo Educação", 95, 26, 380, 4.2, 6, 10],
      ["Ponte Logística", 360, 4, 900, 8.5, 8, 3],
      ["Coqueiral Saúde", 150, 14, 520, 3.9, 7, 8],
      ["Maracatu Games", 60, 21, 1200, 11, 5, 4],
      ["Recife Antigo Turismo", 45, 6, 700, 9.5, 4, 6],
      ["Sertão Solar", 210, 9, 610, 5, 6, 9],
      ["Bacamarte Segurança", 280, 7, 820, 6, 7, 2],
      ["Capibaribe Água", 30, 2.5, 1350, 13, 3, 9],
      ["Olinda Moda Circular", 75, 11, 560, 6.8, 4, 8],
      ["Manguezal Biotech", 15, 28, 1400, 2.5, 4, 10],
      ["Baobá Crédito", 190, 16, 480, 7.5, 6, 5],
      ["Boa Viagem Imóveis", 480, 1.5, 1450, 4.5, 5, 1],
      ["Ciranda Mobilidade", 120, 8, 800, 7, 5, 5],
      ["Pajeú Laticínios", 55, 3, 1050, 12.5, 2, 4],
    ] as [string, ...number[]][]).map((r) => ({ n: r[0], v: r.slice(1) as number[] })),
    classes: ["Acelerar agora", "Acelerar com mentoria", "Acompanhar", "Não selecionar"],
    lim: [{ n: "p1", v: [250, 15, 500, 4, 7, 7] }, { n: "p2", v: [120, 8, 800, 7, 5, 5] }, { n: "p3", v: [40, 3, 1100, 10, 3, 3] }],
    cen: [{ n: "p1", v: [380, 22, 300, 2, 8, 8.5] }, { n: "p2", v: [180, 11, 650, 5.5, 6, 6] }, { n: "p3", v: [80, 5, 950, 8.5, 4, 4] }, { n: "p4", v: [20, 1.5, 1300, 12, 2, 2] }],
  },
};
const LEGACY_PRESETS: Record<string, string> = { hosB: "hospitais-b", hosC: "hospitais-c", forn: "fornecedores" };
export const migratePresetId = (id: string) => LEGACY_PRESETS[id] ?? id;
export const fresh = (k: string): St => {
  const id = migratePresetId(k);
  const p = clone(PRESETS[id] ?? PRESETS["hospitais-b"]);
  return { preset: id in PRESETS ? id : "hospitais-b", crit: p.crit, alts: p.alts, classes: p.classes, lim: p.lim, cen: p.cen, variant: p.variant, mode: "artigo", delta: "comum", shift: 0 };
};
export const profs = (st: St) => st.variant === "B" ? st.lim : st.cen;
export const pname = (st: St) => st.preset in PRESETS ? PRESETS[st.preset].name : (st.name || "Meus dados");
export const presetNote = (st: St) => st.preset in PRESETS ? PRESETS[st.preset].note
  : st.name ? `Importado de ${st.name}; edições ficam neste navegador.` : "Dados editados ou importados por você.";

/* cores das classes: tinta → cinza */
export const cc = (h: number, n: number) => {
  const t = n <= 1 ? 1 : 1 - .78 * h / (n - 1);
  return { c: `color-mix(in srgb,var(--ink) ${Math.round(t * 100)}%,var(--grey))`, t: t > .55 ? "var(--bg)" : "var(--ink)", tt: t };
};
/* tons fixos para a folha impressa */
export const paperC = (h: number, n: number) => {
  const t = n <= 1 ? 1 : 1 - .78 * h / (n - 1), a = [35, 31, 32], b = [224, 225, 224], rgb = a.map((x, i) => Math.round(b[i] + (x - b[i]) * t));
  return { rgb, css: `rgb(${rgb.join(",")})`, txt: t > .55 ? "#fff" : "#231F20" };
};

export const MAX_ALTERNATIVES = 300;
export const MAX_CRITERIA = 30;
export const MAX_CLASSES = 8;

/* ---------- perfis ---------- */
export function genProfiles(st: St, only?: "lim" | "cen") {
  const n = st.classes.length;
  const at = (q: number) => st.crit.map((c) => {
    const d = c.max - c.min;
    const raw = c.t === "max" ? c.min + d * q : c.max - d * q;
    const dec = d > 0 ? Math.max(0, 3 - Math.floor(Math.log10(d))) : 0;
    return +raw.toFixed(dec);
  });
  if (only !== "cen") st.lim = [...Array(n - 1)].map((_, h) => ({ n: "p" + (h + 1), v: at(1 - (h + 1) / n) }));
  if (only !== "lim") st.cen = [...Array(n)].map((_, h) => ({ n: "p" + (h + 1), v: at(1 - (h + .5) / n) }));
}
/* refaz só o conjunto de perfis que não bate com o número de classes, para não perder perfis importados */
export function syncProfiles(st: St) {
  const n = st.classes.length;
  if (st.lim.length !== n - 1) genProfiles(st, "lim");
  if (st.cen.length !== n) genProfiles(st, "cen");
}

/* ---------- validação (igual à do protótipo) ---------- */
export const normW = (crit: Crit[]) => {
  const s = crit.reduce((a, c) => a + Math.max(0, +c.w || 0), 0);
  return crit.map((c) => s > 0 ? Math.max(0, +c.w || 0) / s : 1 / crit.length);
};
export const normRow = (v: number[], crit: Crit[]) => v.map((x, j) => {
  const c = crit[j], d = c.max - c.min;
  const r = d > 0 ? (c.t === "max" ? (x - c.min) / d : (c.max - x) / d) : .5;
  return Math.min(1, Math.max(0, r));
});
export function isValidStoredState(s: unknown): s is St {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  const isRowArr = (a: unknown): a is RowS[] => Array.isArray(a) && a.every((r) => r && typeof r === "object" && typeof (r as RowS).n === "string" && Array.isArray((r as RowS).v));
  const isCritArr = (a: unknown): a is Crit[] => Array.isArray(a) && a.length >= 1 && a.every((c) => c && typeof c === "object" && typeof (c as Crit).n === "string" && ((c as Crit).t === "max" || (c as Crit).t === "min"));
  return (
    isCritArr(x.crit) &&
    isRowArr(x.alts) && x.alts.length >= 1 &&
    Array.isArray(x.classes) && x.classes.length >= 2 && x.classes.every((c) => typeof c === "string") &&
    isRowArr(x.lim) && isRowArr(x.cen) &&
    (x.variant === "B" || x.variant === "C") &&
    (x.mode === "artigo" || x.mode === "par") &&
    (x.delta === "comum" || x.delta === "literal") &&
    typeof x.shift === "number" && Number.isFinite(x.shift)
  );
}

export function validate(st: St) {
  const e: string[] = [], w: string[] = [];
  if (st.crit.length < 1) e.push("Use pelo menos 1 critério.");
  if (st.crit.length > MAX_CRITERIA) e.push(`Use no máximo ${MAX_CRITERIA} critérios.`);
  if (st.alts.length < 1) e.push("Use pelo menos 1 alternativa.");
  if (st.alts.length > MAX_ALTERNATIVES) e.push(`Use no máximo ${MAX_ALTERNATIVES} alternativas.`);
  if (st.classes.length < 2) e.push("Use pelo menos 2 classes.");
  if (st.classes.length > MAX_CLASSES) e.push(`Use no máximo ${MAX_CLASSES} classes.`);
  const P = profs(st), rows = [...st.alts.map((a) => a.v), ...P.map((p) => p.v)];
  if (rows.some((r) => r.length < st.crit.length || r.some((v) => v === null || v === undefined || !Number.isFinite(v)))) e.push("Há células vazias ou não numéricas.");
  st.crit.forEach((c) => { if (!(c.max > c.min)) e.push(`O domínio de “${c.n}” precisa ter máximo maior que o mínimo.`); });
  if (e.length) return { e, w };
  if (rows.some((r) => r.some((v, j) => v < st.crit[j].min || v > st.crit[j].max))) w.push("Alguns valores estão fora do domínio e foram cortados no limite.");
  const bad: string[] = [];
  for (let h = 1; h < P.length; h++) if (P[h].v.some((v, j) => st.crit[j].t === "max" ? v > P[h - 1].v[j] : v < P[h - 1].v[j])) bad.push(P[h - 1].n + " e " + P[h].n);
  if (bad.length) w.push(`Suposição 5 violada: o perfil de uma classe melhor deve ser pelo menos tão bom em todos os critérios (${bad.join(", ")}).`);
  const nw = normW(st.crit);
  const zero = st.alts.filter((a) => normRow(a.v, st.crit).some((r, j) => r === 0 && nw[j] > 0)).map((a) => a.n);
  if (zero.length) w.push(`FMF = 0 para ${zero.slice(0, 4).join(", ")}${zero.length > 4 ? "…" : ""}: um valor no pior extremo do domínio zera o produto.`);
  return { e, w };
}

/* ---------- conversão entre a tela e a API ---------- */
const nonEmpty = (s: string, fallback: string) => { const t = (s || "").trim(); return t || fallback; };
export function toProblem(st: St, over: Partial<Pick<St, "mode" | "shift">> = {}): Problem {
  const mode = over.mode ?? st.mode, shift = over.shift ?? st.shift;
  const row = (r: RowS, i: number, pre: string) => ({ name: nonEmpty(r.n, pre + (i + 1)).slice(0, 80), values: r.v.map(Number) });
  return {
    name: nonEmpty(pname(st), "Meus dados").slice(0, 120),
    criteria: st.crit.map((c, j) => ({ name: nonEmpty(c.n, "Critério " + (j + 1)).slice(0, 80), type: c.t === "max" ? "benefit" : "cost", weight: Number.isFinite(+c.w) ? Math.max(0, +c.w) : 0, min: +c.min, max: +c.max })),
    alternatives: st.alts.map((a, i) => row(a, i, "A")),
    classes: st.classes.map((c, h) => nonEmpty(c, "Classe " + (h + 1)).slice(0, 80)),
    boundary_profiles: st.lim.map((p, h) => row(p, h, "p")),
    central_profiles: st.cen.map((p, h) => row(p, h, "p")),
    options: { variant: st.variant, delta: st.delta === "comum" ? "common" : "literal", rule: mode === "par" ? "pairwise" : "paper", shift: shift / 100 },
  };
}
export function fromProblem(p: Problem, base: St): St {
  return {
    preset: "custom", crit: p.criteria.map((c) => ({ n: c.name, t: c.type === "benefit" ? "max" : "min", w: c.weight, min: c.min, max: c.max })),
    alts: p.alternatives.map((a) => ({ n: a.name, v: a.values })), classes: p.classes,
    lim: p.boundary_profiles.map((r) => ({ n: r.name, v: r.values })), cen: p.central_profiles.map((r) => ({ n: r.name, v: r.values })),
    variant: base.variant, mode: base.mode, delta: base.delta, shift: 0,
  };
}

/* Resultado da API no formato que as telas do protótipo usam (R e R.G). */
export interface Res {
  n: number; w: number[]; dp: number[]; P: RowS[]; cls: number[]; clsPaper: number[]; order: number[];
  pair: { vs: { lens: number[]; wa: number; wb: number }[] }[] | null;
  G: { d: number[]; ds: number[]; pos: number[][]; perLens: number[][]; R: number[][]; L: { y: number[]; z: number[]; u: number[]; ref: number[] } };
  dom: SolveResult["dominance"];
}
export function toRes(s: SolveResult): Res {
  const rows = s.rows;
  return {
    n: s.alternatives.length, w: s.weights, dp: s.profile_deltas, P: s.profiles_used.map((r) => ({ n: r.name, v: r.values })),
    cls: s.alternatives.map((a) => a.class_index), clsPaper: s.alternatives.map((a) => a.class_index_paper), order: s.ranking,
    pair: s.pairwise ? s.pairwise.map((vs) => ({ vs: vs.map((v) => ({ lens: v.lenses, wa: v.wins_alternative, wb: v.wins_profile })) })) : null,
    G: {
      d: rows.map((r) => r.delta), ds: rows.map((r) => r.delta_star),
      pos: [rows.map((r) => r.rank_rs), rows.map((r) => r.rank_rp), rows.map((r) => r.rank_fmf)],
      perLens: [0, 1, 2].map((l) => rows.map((r) => r.delta_star_by_lens[l])),
      R: rows.map((r) => r.normalized), L: { y: rows.map((r) => r.y), z: rows.map((r) => r.z), u: rows.map((r) => r.u), ref: s.reference_point },
    },
    dom: s.dominance,
  };
}

export function encodeScenario(st: St): string {
  const bytes = new TextEncoder().encode(JSON.stringify(st));
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeScenario(raw: string): St | null {
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - b64.length % 4) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (parsed && typeof parsed === "object" && typeof parsed.preset === "string") {
      parsed.preset = migratePresetId(parsed.preset);
    }
    return isValidStoredState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
export interface Rob { changesA: number | null; changesP: number | null; scen: number; list: { how: string; ch: string[] }[]; sens: { shift: number; cnt: number[] }[] }
export function toRob(r: Robustness, st: St): Rob {
  const ra = r.reversal.find((x) => x.rule === "paper"), rp = r.reversal.find((x) => x.rule === "pairwise");
  const groups = new Map<string, string[]>();
  (ra?.details ?? []).forEach((d) => { const g = groups.get(d.scenario) ?? []; g.push(`${d.alternative} C${d.before + 1} → C${d.after + 1}`); groups.set(d.scenario, g); });
  return {
    changesA: r.reversal_skipped ? null : ra?.changes ?? 0, changesP: r.reversal_skipped ? null : rp?.changes ?? 0, scen: ra?.scenarios ?? 0,
    list: [...groups].map(([how, ch]) => ({ how, ch })),
    sens: r.sensitivity.map((s) => ({ shift: Math.round(s.shift * 1000) / 10, cnt: s.class_counts.length ? s.class_counts : st.classes.map(() => 0) })),
  };
}

/* zonas da régua */
export function zonesFor(dp: number[], variant: "B" | "C", n: number, classes: string[], colorOf: (h: number) => { c: string }) {
  const b: [number, number][] = [];
  if (variant === "B") { const cv = [1, ...dp, 0]; for (let h = 0; h < n; h++) b.push([Math.max(0, Math.min(cv[h + 1], cv[h])), cv[h]]); }
  else { const s = dp.map((v, h) => ({ v, h })).sort((x, y) => y.v - x.v); s.forEach((o, i) => { b[o.h] = [i === s.length - 1 ? 0 : (o.v + s[i + 1].v) / 2, i === 0 ? 1 : (o.v + s[i - 1].v) / 2]; }); }
  return b.map(([lo, hi], h) => ({ lo, hi, label: "C" + (h + 1), name: classes[h], bg: `color-mix(in srgb,${colorOf(h).c} ${22 + h % 2 * 6}%,transparent)` }));
}

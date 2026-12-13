"""MULTIMOORA-Sort: motor de cálculo puro, sem I/O.

Implementa o método de Guria, Dutta, Guha e Martínez (2026), Computers & Industrial
Engineering 211, 111598, doi:10.1016/j.cie.2025.111598, como a equipe o reproduziu
nos slides, com três decisões documentadas na especificação:

* normalização min-max com domínio fixo e custo invertido uma única vez (Eq. 11);
* δ em escala comum para alternativas e perfis por padrão (escala literal opcional);
* extensão "par a par" da equipe (Fase 2), em que cada alternativa é comparada com
  cada perfil isoladamente.

Convenções: classes são índices 0..k-1, com 0 = C1 = melhor classe. Perfis vêm
sempre do melhor para o pior.
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace
from math import floor, log10, prod
from random import Random
from typing import Literal, Sequence

TOL = 1e-12

Variant = Literal["B", "C"]
DeltaScale = Literal["common", "literal"]
Rule = Literal["paper", "pairwise"]
Matrix = list[list[int]]


@dataclass(frozen=True)
class Criterion:
    name: str
    type: Literal["benefit", "cost"]
    weight: float
    min: float
    max: float


@dataclass(frozen=True)
class Row:
    name: str
    values: tuple[float, ...]


@dataclass(frozen=True)
class Problem:
    criteria: tuple[Criterion, ...]
    alternatives: tuple[Row, ...]
    profiles: tuple[Row, ...]  # perfis da variante escolhida, do melhor para o pior
    variant: Variant = "B"
    delta: DeltaScale = "common"
    rule: Rule = "paper"
    shift: float = 0.0  # fração do domínio; positivo = perfis mais exigentes


# ---------------------------------------------------------------- passos 1-3
def norm_weights(criteria: Sequence[Criterion]) -> list[float]:
    """Pesos divididos pela soma; negativos viram 0; soma zero vira pesos iguais."""
    if not criteria:
        return []
    w = [max(0.0, float(c.weight or 0.0)) for c in criteria]
    s = sum(w)
    return [x / s for x in w] if s > 0 else [1.0 / len(criteria)] * len(criteria)


def normalize_row(values: Sequence[float], criteria: Sequence[Criterion]) -> list[float]:
    """Eq. 11 com domínio fixo; custo invertido uma única vez; resultado cortado em [0, 1]."""
    out = []
    for x, c in zip(values, criteria):
        d = c.max - c.min
        if d > 0:
            r = (x - c.min) / d if c.type == "benefit" else (c.max - x) / d
        else:
            r = 0.5
        out.append(min(1.0, max(0.0, r)))
    return out


@dataclass
class Lenses:
    ref: list[float]
    y: list[float]  # Sistema de Razão: maior é melhor
    z: list[float]  # Ponto de Referência: menor é melhor
    u: list[float]  # Forma Multiplicativa: maior é melhor


def lenses(R: Sequence[Sequence[float]], w: Sequence[float], ref_fixed: bool = False) -> Lenses:
    n = len(w)
    ref = [1.0] * n if ref_fixed else [max(r[j] for r in R) for j in range(n)]
    y = [sum(w[j] * r[j] for j in range(n)) for r in R]
    z = [max(w[j] * abs(ref[j] - r[j]) for j in range(n)) for r in R]
    u = [prod(r[j] ** w[j] if w[j] > 0 else 1.0 for j in range(n)) for r in R]
    return Lenses(ref, y, z, u)


# ---------------------------------------------------------------- passos 4-6
def ahead(vals: Sequence[float], higher: bool) -> Matrix:
    """M[i][j] = 1 quando i fica estritamente à frente de j; empate vale 0."""
    m = len(vals)
    return [
        [1 if i != j and ((vals[i] - vals[j] > TOL) if higher else (vals[j] - vals[i] > TOL)) else 0 for j in range(m)]
        for i in range(m)
    ]


def rank_of(vals: Sequence[float], higher: bool) -> list[int]:
    """Posição de cada linha (1 = melhor); empates dividem a posição."""
    return [1 + sum(1 for u in vals if ((u - v > TOL) if higher else (v - u > TOL))) for v in vals]


def mat_sq(M: Matrix) -> Matrix:
    m = len(M)
    out = [[0] * m for _ in range(m)]
    for i in range(m):
        mi = M[i]
        oi = out[i]
        for k in range(m):
            vik = mi[k]
            if vik:
                mk = M[k]
                for j in range(m):
                    oi[j] += vik * mk[j]
    return out


@dataclass
class Core:
    R: list[list[float]]
    L: Lenses
    Ms: list[Matrix]          # incidência por lente: RS, RP, FMF
    per_lens: list[list[int]]  # contribuição de cada lente a δ*
    ds: list[int]             # δ*
    d: list[float]            # δ normalizado
    pos: list[list[int]]      # posição em cada lente


def core(R: list[list[float]], w: Sequence[float], n_alt: int, ref_fixed: bool = False,
         delta: DeltaScale = "common") -> Core:
    """Núcleo do método. As n_alt primeiras linhas de R são alternativas; as demais, perfis.

    δ* só precisa das somas de linha de M + M², calculadas em O(m²) sem o produto completo.
    """
    L = lenses(R, w, ref_fixed)
    m = len(R)
    Ms = [ahead(L.y, True), ahead(L.z, False), ahead(L.u, True)]
    per_lens: list[list[int]] = []
    for M in Ms:
        row_all = [sum(r) for r in M]
        row_alt = [sum(r[:n_alt]) for r in M]
        all_ = [row_all[i] + sum(M[i][k] * row_all[k] for k in range(m)) for i in range(m)]
        alt_ = [row_alt[i] + sum(M[i][k] * row_alt[k] for k in range(m)) for i in range(m)]
        per_lens.append([all_[i] if i < n_alt else alt_[i] for i in range(m)])
    ds = [per_lens[0][i] + per_lens[1][i] + per_lens[2][i] for i in range(m)]

    def scale(idx: list[int]) -> list[float]:
        v = [ds[i] for i in idx]
        lo, hi = min(v), max(v)
        return [(ds[i] - lo) / (hi - lo) if hi - lo > TOL else 1.0 for i in idx]

    if delta == "literal":
        alts, profs = list(range(n_alt)), list(range(n_alt, m))
        d = scale(alts) + (scale(profs) if profs else [])
    else:
        d = scale(list(range(m)))
    pos = [rank_of(L.y, True), rank_of(L.z, False), rank_of(L.u, True)]
    return Core(R, L, Ms, per_lens, ds, d, pos)


def full_mu(Ms: list[Matrix]) -> tuple[list[Matrix], Matrix]:
    """T = M + M² por lente e μ = soma das três (para a matriz de dominância da tela)."""
    T = []
    for M in Ms:
        S = mat_sq(M)
        T.append([[M[i][j] + S[i][j] for j in range(len(M))] for i in range(len(M))])
    mu = [[T[0][i][j] + T[1][i][j] + T[2][i][j] for j in range(len(M))] for i in range(len(M))]
    return T, mu


# ---------------------------------------------------------------- passo 7
def classify(da: float, dp: Sequence[float], variant: Variant) -> int:
    """Sort-B: primeiro perfil-limite alcançado. Sort-C: perfil central mais próximo, empate para a pior."""
    if variant == "B":
        for h, p in enumerate(dp):
            if da >= p - TOL:
                return h
        return len(dp)
    best, bd = 0, float("inf")
    for h, p in enumerate(dp):
        dd = abs(da - p)
        if dd < bd - TOL or (abs(dd - bd) <= TOL and h > best):
            bd, best = dd, h
    return best


def shift_profiles(P: Sequence[Row], criteria: Sequence[Criterion], s: float) -> list[Row]:
    """Desloca os perfis s × (máx − mín) no sentido de mais exigente, cortando no domínio."""
    if not s:
        return list(P)
    out = []
    for p in P:
        vals = []
        for x, c in zip(p.values, criteria):
            d = (c.max - c.min) * s
            v = x + d if c.type == "benefit" else x - d
            vals.append(min(c.max, max(c.min, v)))
        out.append(Row(p.name, tuple(vals)))
    return out


def _round_domain(val: float, span: float) -> float:
    if span <= 0:
        return val
    dec = max(0, 3 - floor(log10(span)))
    return round(val, dec)


def generate_profiles(criteria: Sequence[Criterion], k: int) -> tuple[list[Row], list[Row]]:
    """Perfis igualmente espaçados no domínio: k − 1 limites e k centrais, do melhor para o pior."""
    def at(q: float) -> tuple[float, ...]:
        return tuple(
            _round_domain((c.min + (c.max - c.min) * q) if c.type == "benefit" else (c.max - (c.max - c.min) * q),
                          c.max - c.min)
            for c in criteria
        )
    boundary = [Row(f"p{h + 1}", at(1 - (h + 1) / k)) for h in range(k - 1)]
    central = [Row(f"p{h + 1}", at(1 - (h + 0.5) / k)) for h in range(k)]
    return boundary, central


@dataclass
class PairComparison:
    wins_alt: int
    wins_profile: int
    lenses: list[int]  # por lente: 1 alternativa à frente, -1 perfil à frente, 0 empate
    diff_y: float


@dataclass
class Solution:
    w: list[float]
    profiles: list[Row]          # perfis efetivamente usados (após o deslocamento)
    core: Core
    dp: list[float]              # δ dos perfis
    classes: list[int]           # classe final (regra escolhida)
    classes_paper: list[int]     # classe pela regra do artigo, sempre calculada
    pairwise: list[list[PairComparison]] | None
    order: list[int]             # ranking por δ, desempate por δ*
    n: int = field(default=0)


def _pairwise(X: list[list[float]], PR: list[list[float]], w: list[float], variant: Variant):
    comps, classes = [], []
    for x in X:
        vs = []
        for pr in PR:
            L = lenses([x, pr], w, ref_fixed=True)
            a = [L.y[0] - L.y[1] > TOL, L.z[1] - L.z[0] > TOL, L.u[0] - L.u[1] > TOL]
            b = [L.y[1] - L.y[0] > TOL, L.z[0] - L.z[1] > TOL, L.u[1] - L.u[0] > TOL]
            vs.append(PairComparison(sum(a), sum(b), [1 if a[k] else -1 if b[k] else 0 for k in range(3)],
                                     abs(L.y[0] - L.y[1])))
        if variant == "B":
            cl = len(vs)
            for h, v in enumerate(vs):
                if v.wins_alt >= v.wins_profile:
                    cl = h
                    break
        else:
            cl = 0
            for h, v in enumerate(vs):
                c = vs[cl]
                s, cs = abs(v.wins_alt - v.wins_profile), abs(c.wins_alt - c.wins_profile)
                if s < cs or (s == cs and (v.diff_y < c.diff_y - TOL or (abs(v.diff_y - c.diff_y) <= TOL and h > cl))):
                    cl = h
        comps.append(vs)
        classes.append(cl)
    return comps, classes


def solve(p: Problem) -> Solution:
    w = norm_weights(p.criteria)
    P = shift_profiles(p.profiles, p.criteria, p.shift)
    X = [normalize_row(a.values, p.criteria) for a in p.alternatives]
    PR = [normalize_row(r.values, p.criteria) for r in P]
    n = len(X)
    G = core(X + PR, w, n, delta=p.delta)
    dp = G.d[n:]
    cls_paper = [classify(G.d[i], dp, p.variant) for i in range(n)]
    pair = None
    cls = cls_paper
    if p.rule == "pairwise":
        pair, cls = _pairwise(X, PR, w, p.variant)
    order = sorted(range(n), key=lambda i: (-G.d[i], -G.ds[i]))
    return Solution(w, P, G, dp, cls, cls_paper, pair, order, n)


def _classes_only(p: Problem) -> list[int]:
    """Atalho para testes de robustez/contrafactual: evita core() O(m²) no modo par a par."""
    if p.rule == "pairwise":
        w = norm_weights(p.criteria)
        P = shift_profiles(p.profiles, p.criteria, p.shift)
        X = [normalize_row(a.values, p.criteria) for a in p.alternatives]
        PR = [normalize_row(r.values, p.criteria) for r in P]
        return _pairwise(X, PR, w, p.variant)[1]
    return solve(p).classes


# ---------------------------------------------------------------- robustez e explicação
@dataclass
class ReversalChange:
    scenario: str
    changes: list[tuple[int, int, int]]  # (alternativa, classe antes, classe depois)


@dataclass
class Reversal:
    changes: int
    scenarios: int
    details: list[ReversalChange]


def reversal(p: Problem) -> Reversal:
    """Remove cada alternativa e inclui uma ideal e uma anti-ideal; conta classes que mudaram."""
    base = _classes_only(p)
    out = Reversal(0, 0, [])
    for r, a in enumerate(p.alternatives):
        alts = tuple(x for i, x in enumerate(p.alternatives) if i != r)
        if not alts:
            continue
        c = _classes_only(replace(p, alternatives=alts))
        out.scenarios += 1
        idx = [i for i in range(len(p.alternatives)) if i != r]
        ch = [(i, base[i], c[k]) for k, i in enumerate(idx) if base[i] != c[k]]
        if ch:
            out.changes += len(ch)
            out.details.append(ReversalChange(f"sem {a.name}", ch))
    for label, pick in (("ideal", lambda c: c.max if c.type == "benefit" else c.min),
                        ("anti-ideal", lambda c: c.min if c.type == "benefit" else c.max)):
        extra = Row(label, tuple(pick(c) for c in p.criteria))
        c = _classes_only(replace(p, alternatives=p.alternatives + (extra,)))
        out.scenarios += 1
        ch = [(i, base[i], c[i]) for i in range(len(p.alternatives)) if base[i] != c[i]]
        if ch:
            out.changes += len(ch)
            out.details.append(ReversalChange(f"com alternativa {label}", ch))
    return out


SHIFT_STEPS = (-0.10, -0.075, -0.05, -0.025, 0.0, 0.025, 0.05, 0.075, 0.10)


def sensitivity(p: Problem, steps: Sequence[float] = SHIFT_STEPS) -> list[tuple[float, list[int]]]:
    """Contagem de alternativas por classe para cada deslocamento dos perfis."""
    k = len(p.profiles) + 1 if p.variant == "B" else len(p.profiles)
    out = []
    for s in steps:
        cls = _classes_only(replace(p, shift=s))
        out.append((s, [cls.count(h) for h in range(k)]))
    return out


@dataclass
class Counterfactual:
    criterion: int
    target: float | None  # None: mudar só este critério não basta (ou já está no melhor valor)
    target_class: int | None = None


def counterfactual(p: Problem, i: int, iterations: int = 36, base: int | None = None) -> list[Counterfactual] | None:
    """Menor mudança num único critério, dentro do domínio, que leva i à classe melhor vizinha."""
    if base is None:
        base = _classes_only(p)[i]
    if base == 0:
        return None
    pair_ctx = None
    if p.rule == "pairwise":
        w = norm_weights(p.criteria)
        P = shift_profiles(p.profiles, p.criteria, p.shift)
        PR = [normalize_row(r.values, p.criteria) for r in P]
        pair_ctx = (w, PR)
    out = []
    for j, c in enumerate(p.criteria):
        x = p.alternatives[i].values[j]
        lim = c.max if c.type == "benefit" else c.min
        if (lim <= x) if c.type == "benefit" else (lim >= x):
            out.append(Counterfactual(j, None, None))
            continue

        def class_at(v: float) -> int:
            mod_vals = tuple(v if jj == j else q for jj, q in enumerate(p.alternatives[i].values))
            if pair_ctx is not None:
                w, PR = pair_ctx
                return _pairwise([normalize_row(mod_vals, p.criteria)], PR, w, p.variant)[1][0]
            alts = tuple(
                Row(a.name, mod_vals) if k == i else a
                for k, a in enumerate(p.alternatives)
            )
            return _classes_only(replace(p, alternatives=alts))[i]

        if class_at(lim) >= base:
            out.append(Counterfactual(j, None, None))
            continue
        lo, hi = x, lim
        for _ in range(iterations):
            mid = (lo + hi) / 2
            if class_at(mid) < base:
                hi = mid
            else:
                lo = mid
        out.append(Counterfactual(j, hi, class_at(hi)))
    return out


def counterfactual_multi(p: Problem, i: int, iterations: int = 36,
                       base: int | None = None) -> tuple[list[tuple[int, float]], int] | None:
    """Menor mudança conjunta proporcional rumo ao ideal que leva i a uma classe melhor."""
    if base is None:
        base = _classes_only(p)[i]
    if base == 0:
        return None
    w = norm_weights(p.criteria)
    orig = p.alternatives[i].values
    lims = [c.max if c.type == "benefit" else c.min for c in p.criteria]
    eligible = [
        j for j, c in enumerate(p.criteria)
        if w[j] > 0 and ((lims[j] > orig[j]) if c.type == "benefit" else (lims[j] < orig[j]))
    ]
    if not eligible:
        return None
    elig_set = set(eligible)
    pair_ctx = None
    if p.rule == "pairwise":
        P = shift_profiles(p.profiles, p.criteria, p.shift)
        PR = [normalize_row(r.values, p.criteria) for r in P]
        pair_ctx = (w, PR)

    def vals_at(t: float) -> tuple[float, ...]:
        return tuple(orig[j] + t * (lims[j] - orig[j]) if j in elig_set else orig[j] for j in range(len(p.criteria)))

    def class_at(t: float) -> int:
        mod = vals_at(t)
        if pair_ctx is not None:
            pw, PR = pair_ctx
            return _pairwise([normalize_row(mod, p.criteria)], PR, pw, p.variant)[1][0]
        alts = tuple(Row(a.name, mod) if k == i else a for k, a in enumerate(p.alternatives))
        return _classes_only(replace(p, alternatives=alts))[i]

    if class_at(1.0) >= base:
        return None
    lo, hi = 0.0, 1.0
    for _ in range(iterations):
        mid = (lo + hi) / 2
        if class_at(mid) < base:
            hi = mid
        else:
            lo = mid
    final_vals = vals_at(hi)
    return [(j, final_vals[j]) for j in eligible], class_at(hi)


WEIGHT_STEPS = (0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0)


def weight_sensitivity(p: Problem, criterion: int,
                       steps: Sequence[float] = WEIGHT_STEPS) -> list[tuple[float, list[int]]]:
    """Contagem de alternativas por classe ao variar o peso de um critério e renormalizar os demais."""
    k = len(p.profiles) + 1 if p.variant == "B" else len(p.profiles)
    if len(p.criteria) == 1:
        cls = _classes_only(p)
        return [(1.0, [cls.count(h) for h in range(k)])]
    w0 = norm_weights(p.criteria)
    other_sum = sum(w for j, w in enumerate(w0) if j != criterion)
    n_other = len(p.criteria) - 1
    out = []
    for wt in steps:
        rem = max(0.0, 1.0 - wt)
        new_crit = tuple(
            replace(c, weight=(wt if j == criterion else (w0[j] / other_sum * rem if other_sum > 0 else rem / n_other)))
            for j, c in enumerate(p.criteria)
        )
        cls = _classes_only(replace(p, criteria=new_crit))
        out.append((wt, [cls.count(h) for h in range(k)]))
    return out


@dataclass
class PdaResult:
    weights: list[float]
    profiles: list[Row]
    predicted: list[int]
    accuracy: float
    matches: int
    total: int
    baseline_accuracy: float


def pda(p: Problem, assignments: dict[int, int], learn: Literal["weights", "profiles", "both"] = "both",
        generations: int = 36, pop_size: int = 24, seed: int = 42) -> PdaResult:
    """Desagregação de preferências (PDA) via algoritmo evolutivo para ajustar pesos e/ou perfis."""
    if not assignments:
        raise ValueError("informe ao menos 1 alternativa de referência")
    n_crit = len(p.criteria)
    n_prof = len(p.profiles)
    if p.rule == "paper" and len(p.alternatives) > 40:
        generations = min(generations, 18)
        pop_size = min(pop_size, 14)

    base_w = norm_weights(p.criteria)
    base_q = [normalize_row(r.values, p.criteria) for r in p.profiles]
    # garante Suposição 5 decrescente no baseline
    for j in range(n_crit):
        for h in range(1, n_prof):
            if base_q[h][j] > base_q[h - 1][j]:
                base_q[h][j] = base_q[h - 1][j]

    def decode_profiles(q_mat: list[list[float]]) -> tuple[Row, ...]:
        rows = []
        for h, r in enumerate(p.profiles):
            vals = []
            for j, c in enumerate(p.criteria):
                span = c.max - c.min
                q = min(1.0, max(0.0, q_mat[h][j]))
                raw = (c.min + span * q) if c.type == "benefit" else (c.max - span * q)
                vals.append(_round_domain(raw, span))
            rows.append(Row(r.name, tuple(vals)))
        return tuple(rows)

    def normalize_ind(w: list[float], q: list[list[float]]) -> tuple[list[float], list[list[float]]]:
        nw = [max(0.0, x) for x in w]
        sw = sum(nw)
        nw = [x / sw for x in nw] if sw > 0 else [1.0 / n_crit] * n_crit
        nq = [[min(1.0, max(0.0, row[j])) for j in range(n_crit)] for row in q]
        for j in range(n_crit):
            col = sorted((nq[h][j] for h in range(n_prof)), reverse=True)
            for h in range(n_prof):
                nq[h][j] = col[h]
        return nw, nq

    assign_items = list(assignments.items())
    X_all = [normalize_row(a.values, p.criteria) for a in p.alternatives]
    X_sub = [X_all[idx] for idx, _ in assign_items]

    def eval_ind(w: list[float], q: list[list[float]]) -> tuple[int, int]:
        profs = decode_profiles(q)
        if p.rule == "pairwise":
            P_sh = shift_profiles(profs, p.criteria, p.shift)
            PR = [normalize_row(r.values, p.criteria) for r in P_sh]
            pred_sub = _pairwise(X_sub, PR, w, p.variant)[1]
            matches = sum(1 for k_idx, (_, tgt) in enumerate(assign_items) if pred_sub[k_idx] == tgt)
            err = sum(abs(pred_sub[k_idx] - tgt) for k_idx, (_, tgt) in enumerate(assign_items))
            return matches, -err
        crit = tuple(replace(c, weight=w[j]) for j, c in enumerate(p.criteria))
        pred_all = _classes_only(replace(p, criteria=crit, profiles=profs))
        matches = sum(1 for idx, tgt in assign_items if pred_all[idx] == tgt)
        err = sum(abs(pred_all[idx] - tgt) for idx, tgt in assign_items)
        return matches, -err

    base_cls = _classes_only(p)
    base_matches = sum(1 for idx, tgt in assign_items if base_cls[idx] == tgt)
    base_acc = base_matches / len(assign_items)

    rng = Random(seed)
    k_cls = n_prof + 1 if p.variant == "B" else n_prof
    if p.variant == "B":
        spaced_rows, _ = generate_profiles(p.criteria, k_cls)
    else:
        _, spaced_rows = generate_profiles(p.criteria, k_cls)
    spaced_q = [normalize_row(r.values, p.criteria) for r in spaced_rows]

    def rand_ind() -> tuple[list[float], list[list[float]]]:
        w = list(base_w) if learn == "profiles" else [rng.random() + 0.05 for _ in range(n_crit)]
        if learn == "weights":
            q = [list(r) for r in base_q]
        else:
            q = [[rng.uniform(0.05, 0.95) for _ in range(n_crit)] for _ in range(n_prof)]
        return normalize_ind(w, q)

    pop: list[tuple[list[float], list[list[float]]]] = [
        normalize_ind(list(base_w), [list(r) for r in base_q]),
        normalize_ind([1.0 / n_crit] * n_crit if learn != "profiles" else list(base_w),
                      [list(r) for r in spaced_q] if learn != "weights" else [list(r) for r in base_q]),
    ]
    while len(pop) < pop_size:
        pop.append(rand_ind())

    scored = sorted(((eval_ind(w, q), w, q) for w, q in pop), key=lambda t: t[0], reverse=True)
    best_score, best_w, best_q = scored[0]

    for gen in range(generations):
        if best_score[0] == len(assign_items):
            break
        scale = max(0.04, 0.25 * (1.0 - gen / max(1, generations)))
        next_pop: list[tuple[list[float], list[list[float]]]] = [(best_w, best_q)]
        if len(scored) > 1:
            next_pop.append((scored[1][1], scored[1][2]))

        def pick() -> tuple[list[float], list[list[float]]]:
            cand = rng.sample(scored, k=min(3, len(scored)))
            win = max(cand, key=lambda t: t[0])
            return win[1], win[2]

        while len(next_pop) < pop_size:
            w1, q1 = pick()
            w2, q2 = pick()
            alpha = rng.random()
            cw = list(base_w) if learn == "profiles" else [alpha * a + (1.0 - alpha) * b for a, b in zip(w1, w2)]
            if learn == "weights":
                cq = [list(r) for r in base_q]
            else:
                cq = [[alpha * q1[h][j] + (1.0 - alpha) * q2[h][j] for j in range(n_crit)] for h in range(n_prof)]
            if learn != "profiles":
                cw = [max(0.0, x + rng.gauss(0.0, scale)) if rng.random() < 0.6 else x for x in cw]
            if learn != "weights":
                for h in range(n_prof):
                    for j in range(n_crit):
                        if rng.random() < 0.6:
                            cq[h][j] += rng.gauss(0.0, scale)
            next_pop.append(normalize_ind(cw, cq))
        scored = sorted(((eval_ind(w, q), w, q) for w, q in next_pop), key=lambda t: t[0], reverse=True)
        if scored[0][0] > best_score:
            best_score, best_w, best_q = scored[0]

    final_profs = decode_profiles(best_q)
    final_crit = tuple(replace(c, weight=best_w[j]) for j, c in enumerate(p.criteria))
    final_prob = replace(p, criteria=final_crit, profiles=final_profs)
    predicted = _classes_only(final_prob)
    final_matches = sum(1 for idx, tgt in assign_items if predicted[idx] == tgt)
    return PdaResult(
        weights=best_w,
        profiles=list(final_profs),
        predicted=predicted,
        accuracy=final_matches / len(assign_items),
        matches=final_matches,
        total=len(assign_items),
        baseline_accuracy=base_acc,
    )

"""Liga o motor aos contratos da API."""
from __future__ import annotations

from . import engine as E
from .schemas import (AlternativeResult, CounterfactualItem, CounterfactualOut, Dominance, PairComparisonOut,
                      ProblemIn, ReversalChangeOut, ReversalOut, RobustnessOut, RowIn, RowResult,
                      SensitivityStep, SolveOut)

DOMINANCE_MAX_ROWS = 80
REVERSAL_MAX_ALTERNATIVES = 150


def solve(p: ProblemIn) -> tuple[E.Solution, SolveOut]:
    s = E.solve(p.to_problem())
    G, n = s.core, s.n
    names = [a.name for a in p.alternatives] + [r.name for r in s.profiles]
    rows = [
        RowResult(
            name=names[i], kind="alternative" if i < n else "profile", normalized=G.R[i],
            y=G.L.y[i], z=G.L.z[i], u=G.L.u[i],
            rank_rs=G.pos[0][i], rank_rp=G.pos[1][i], rank_fmf=G.pos[2][i],
            delta_star_by_lens=[G.per_lens[0][i], G.per_lens[1][i], G.per_lens[2][i]],
            delta_star=G.ds[i], delta=G.d[i],
        )
        for i in range(len(G.R))
    ]
    position = {i: q + 1 for q, i in enumerate(s.order)}
    alts = [
        AlternativeResult(index=i, name=p.alternatives[i].name, position=position[i], delta=G.d[i],
                          delta_star=G.ds[i], class_index=s.classes[i], class_name=p.classes[s.classes[i]],
                          class_index_paper=s.classes_paper[i])
        for i in range(n)
    ]
    pairwise = None
    if s.pairwise is not None:
        pairwise = [[PairComparisonOut(profile=s.profiles[h].name, wins_alternative=c.wins_alt,
                                       wins_profile=c.wins_profile, lenses=c.lenses, diff_y=c.diff_y)
                     for h, c in enumerate(vs)] for vs in s.pairwise]
    dominance = None
    if len(G.R) <= DOMINANCE_MAX_ROWS:
        T, mu = E.full_mu(G.Ms)
        dominance = Dominance(rs=T[0], rp=T[1], fmf=T[2], mu=mu)
    out = SolveOut(
        weights=s.w, reference_point=G.L.ref,
        profiles_used=[RowIn(name=r.name, values=list(r.values)) for r in s.profiles],
        profile_deltas=s.dp, rows=rows, alternatives=alts, ranking=s.order,
        class_counts=[s.classes.count(h) for h in range(len(p.classes))],
        pairwise=pairwise, dominance=dominance,
    )
    return s, out


def robustness(p: ProblemIn) -> RobustnessOut:
    names = [a.name for a in p.alternatives]
    skipped = len(p.alternatives) > REVERSAL_MAX_ALTERNATIVES
    rev = []
    if not skipped:
        for rule in ("paper", "pairwise"):
            r = E.reversal(p.to_problem(rule=rule))
            rev.append(ReversalOut(rule=rule, changes=r.changes, scenarios=r.scenarios, details=[
                ReversalChangeOut(scenario=d.scenario, alternative=names[i], before=a, after=b)
                for d in r.details for (i, a, b) in d.changes]))
    sens = [SensitivityStep(shift=s, class_counts=c) for s, c in E.sensitivity(p.to_problem())]
    return RobustnessOut(reversal=rev, sensitivity=sens, reversal_skipped=skipped)


def counterfactual(p: ProblemIn, i: int) -> CounterfactualOut:
    if i >= len(p.alternatives):
        raise ValueError(f"alternativa {i} não existe")
    prob = p.to_problem()
    cls = E.solve(prob).classes[i]
    cf = E.counterfactual(prob, i)
    items = [] if cf is None else [
        CounterfactualItem(criterion=p.criteria[c.criterion].name, current=p.alternatives[i].values[c.criterion],
                           target=c.target) for c in cf]
    return CounterfactualOut(alternative=p.alternatives[i].name, class_index=cls, already_best=cf is None, items=items)

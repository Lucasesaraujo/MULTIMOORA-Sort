"""Valores de validação dos slides 13–17 e apêndices B e C (exemplo dos hospitais)."""
import pytest

from app import engine as E

C = [E.Criterion("Segurança", "benefit", 0.4, 0, 100), E.Criterion("Leitos", "benefit", 0.3, 0, 100),
     E.Criterion("Equipe", "benefit", 0.3, 0, 100)]
H = [E.Row("H1", (85, 80, 90)), E.Row("H2", (95, 15, 95)), E.Row("H3", (60, 65, 50)), E.Row("H4", (45, 30, 40))]
LIM = (E.Row("p1", (70, 70, 70)), E.Row("p2", (40, 40, 40)))
CEN = (E.Row("p1", (85, 85, 85)), E.Row("p2", (55, 55, 55)), E.Row("p3", (25, 25, 25)))


def prob(alts=H, prof=LIM, **kw):
    return E.Problem(tuple(C), tuple(alts), tuple(prof), **kw)


def test_lenses_and_delta_star():
    s = E.solve(prob())
    assert [round(v, 3) for v in s.core.L.y] == [0.85, 0.71, 0.585, 0.39, 0.70, 0.40]
    assert s.core.ds == [45, 16, 15, 1, 17, 2]
    assert [round(v, 3) for v in s.core.d] == [1.0, 0.341, 0.318, 0.0, 0.364, 0.023]


def test_sort_b_classes():
    assert E.solve(prob()).classes == [0, 1, 1, 2]


def test_mu_matches_appendix_b_row_sums():
    s = E.solve(prob())
    _, mu = E.full_mu(s.core.Ms)
    assert [sum(r) for r in mu[:4]] == [45, 16, 15, 1]
    assert [sum(r[:4]) for r in mu[4:]] == [17, 2]


def test_property_3_violation_in_paper_rule():
    assert E.solve(prob(alts=H[:3])).classes == [0, 0, 0]
    assert E.solve(prob(alts=H + [E.Row("H5", (100, 100, 100))])).classes == [0, 1, 1, 1, 0]


@pytest.mark.parametrize("delta,expected", [("common", 0), ("literal", 1)])
def test_sort_c_h3(delta, expected):
    assert E.solve(prob(prof=CEN, variant="C", delta=delta)).classes[2] == expected


def test_sort_c_literal_full():
    assert E.solve(prob(prof=CEN, variant="C", delta="literal")).classes == [0, 1, 1, 2]


def test_pairwise_rule():
    assert E.solve(prob(rule="pairwise")).classes == [0, 1, 1, 2]


def test_reversal_counts():
    assert E.reversal(prob()).changes == 4
    assert E.reversal(prob(rule="pairwise")).changes == 0


def test_three_lenses_example():
    c = E.core([[1, 0.2], [0.6, 0.6], [0.5, 1]], [0.5, 0.5], 3)
    assert c.ds == [0, 4, 6]


def test_cost_inverted_once():
    c = E.Criterion("Preço", "cost", 1, 20, 80)
    assert E.normalize_row([20], [c]) == [1.0]
    assert E.normalize_row([80], [c]) == [0.0]


def test_weights_normalized_and_zero_fallback():
    assert E.norm_weights([E.Criterion("a", "benefit", 3, 0, 1), E.Criterion("b", "benefit", 1, 0, 1)]) == [0.75, 0.25]
    assert E.norm_weights([E.Criterion("a", "benefit", 0, 0, 1), E.Criterion("b", "benefit", 0, 0, 1)]) == [0.5, 0.5]


def test_tie_with_profile_goes_up_in_sort_b():
    s = E.solve(prob(alts=H + [E.Row("igual-p1", (70, 70, 70))]))
    assert s.classes[-1] == 0


def test_counterfactual_h2():
    cf = E.counterfactual(prob(), 1)
    assert cf[0].target is None and cf[2].target is None
    assert cf[1].target == pytest.approx(18.538, abs=1e-3)
    assert E.counterfactual(prob(), 0) is None


def test_sensitivity_has_nine_steps_and_baseline():
    sens = E.sensitivity(prob())
    assert len(sens) == 9 and sens[4] == (0.0, [1, 2, 1])

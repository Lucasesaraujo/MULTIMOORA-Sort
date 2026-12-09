"""O motor Python reproduz o motor do protótipo (prototipo/engine.js) em 60 problemas aleatórios.

Para regenerar: node backend/tests/fixtures/gen_golden.js
"""
import json
from pathlib import Path

import pytest

from app import engine as E

CASES = json.loads((Path(__file__).parent / "fixtures" / "golden.json").read_text())


def to_problem(cfg) -> E.Problem:
    crit = tuple(E.Criterion(c["n"], "benefit" if c["t"] == "max" else "cost", c["w"], c["min"], c["max"]) for c in cfg["crit"])
    rows = lambda rs: tuple(E.Row(r["n"], tuple(r["v"])) for r in rs)
    return E.Problem(crit, rows(cfg["alts"]), rows(cfg["prof"]), variant=cfg["variant"],
                     delta="common" if cfg["delta"] == "comum" else "literal",
                     rule="paper" if cfg["mode"] == "artigo" else "pairwise", shift=cfg["shift"])


@pytest.mark.parametrize("case", CASES, ids=[f"caso{i}" for i in range(len(CASES))])
def test_parity(case):
    p, out = to_problem(case["cfg"]), case["out"]
    s = E.solve(p)
    assert s.core.ds == out["ds"]
    assert s.core.d == pytest.approx(out["d"], abs=1e-9)
    assert s.core.L.y == pytest.approx(out["y"], abs=1e-12)
    assert s.core.L.z == pytest.approx(out["z"], abs=1e-12)
    assert s.core.L.u == pytest.approx(out["u"], abs=1e-12)
    assert s.classes == out["cls"]
    assert s.classes_paper == out["clsArtigo"]
    assert s.order == out["order"]
    r = E.reversal(p)
    assert (r.changes, r.scenarios) == (out["reversal"], out["scen"])
    cf = E.counterfactual(p, out["cfIndex"])
    if out["cf"] is None:
        assert cf is None
    else:
        assert len(cf) == len(out["cf"])
        for got, exp in zip((c.target for c in cf), out["cf"]):
            assert (got is None) == (exp is None)
            if exp is not None:
                assert got == pytest.approx(exp, abs=1e-6)

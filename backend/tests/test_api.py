from fastapi.testclient import TestClient

from app.main import app
from conftest import EXAMPLES

client = TestClient(app)


def hosp():
    return client.get("/api/presets/hospitais-b").json()


def test_health_and_presets():
    assert client.get("/api/health").json()["status"] == "ok"
    ids = [p["id"] for p in client.get("/api/presets").json()]
    assert ids == ["hospitais-b", "hospitais-c", "fornecedores"]
    assert client.get("/api/presets/nao-existe").status_code == 404


def test_solve_hospitals():
    r = client.post("/api/solve", json=hosp())
    assert r.status_code == 200
    j = r.json()
    assert [a["class_index"] for a in j["alternatives"]] == [0, 1, 1, 2]
    assert j["class_counts"] == [1, 2, 1]
    assert [round(d, 3) for d in j["profile_deltas"]] == [0.364, 0.023]
    assert j["dominance"]["mu"][0][1] >= 0 and len(j["rows"]) == 6


def test_solve_pairwise_includes_comparisons():
    p = hosp()
    p["options"]["rule"] = "pairwise"
    j = client.post("/api/solve", json=p).json()
    assert len(j["pairwise"]) == 4 and len(j["pairwise"][0]) == 2
    assert [a["class_index"] for a in j["alternatives"]] == [0, 1, 1, 2]


def test_validation_errors_are_422():
    p = hosp()
    p["alternatives"][0]["values"] = [1, 2]
    assert client.post("/api/solve", json=p).status_code == 422
    p = hosp()
    p["criteria"][0]["max"] = -1
    assert client.post("/api/solve", json=p).status_code == 422
    p = hosp()
    p["boundary_profiles"] = p["boundary_profiles"][:1]
    assert client.post("/api/solve", json=p).status_code == 422


def test_profiles_generated_when_missing():
    p = hosp()
    p["boundary_profiles"], p["central_profiles"] = [], []
    j = client.post("/api/solve", json=p).json()
    assert len(j["profiles_used"]) == 2


def test_robustness_and_counterfactual():
    j = client.post("/api/robustness", json=hosp()).json()
    assert [(r["rule"], r["changes"]) for r in j["reversal"]] == [("paper", 4), ("pairwise", 0)]
    assert len(j["sensitivity"]) == 9
    cf = client.post("/api/counterfactual", json={"problem": hosp(), "alternative": 1}).json()
    assert cf["alternative"] == "H2" and cf["items"][1]["target"] is not None
    assert client.post("/api/counterfactual", json={"problem": hosp(), "alternative": 9}).status_code == 422


def test_csv_parse_both_separators_give_same_problem():
    out = []
    for f in ("startups-aceleracao.csv", "startups-aceleracao-excel.csv"):
        with open(EXAMPLES / f, "rb") as fh:
            r = client.post("/api/csv/parse", files={"file": (f, fh, "text/csv")})
        assert r.status_code == 200, r.text
        j = r.json()
        out.append((j["problem"]["criteria"], j["problem"]["alternatives"], j["problem"]["boundary_profiles"]))
    assert out[0] == out[1]
    assert len(out[0][1]) == 16


def test_csv_startups_expected_classes():
    with open(EXAMPLES / "startups-aceleracao.csv", "rb") as fh:
        p = client.post("/api/csv/parse", files={"file": ("s.csv", fh, "text/csv")}).json()["problem"]
    j = client.post("/api/solve", json=p).json()
    assert j["class_counts"] == [2, 9, 4, 1]
    names = {a["name"]: a["class_index"] for a in j["alternatives"]}
    assert names["Jangada Pagamentos"] == 0 and names["Capibaribe Água"] == 3 and names["Ciranda Mobilidade"] == 1
    p["options"]["rule"] = "pairwise"
    assert client.post("/api/solve", json=p).json()["class_counts"] == [2, 8, 4, 2]


def test_csv_only_values_infers_domain_and_profiles():
    text = "nome,A,B\nx,1,10\ny,5,20\nz,3,15\n"
    j = client.post("/api/csv/parse", files={"file": ("m.csv", text.encode(), "text/csv")}).json()
    assert j["domain_inferred"] is True and set(j["generated_profiles"]) == {"boundary", "central"}
    assert j["problem"]["criteria"][0]["min"] == 1 and j["problem"]["criteria"][0]["max"] == 5


def test_csv_errors():
    bad = "nome,A\nx,abc\n"
    r = client.post("/api/csv/parse", files={"file": ("b.csv", bad.encode(), "text/csv")})
    assert r.status_code == 422 and "não numéricos" in r.json()["detail"]


def test_csv_roundtrip_input():
    p = hosp()
    text = client.post("/api/export/csv?kind=input", json=p).text
    j = client.post("/api/csv/parse", files={"file": ("h.csv", text.encode("utf-8"), "text/csv")}).json()
    assert [a["values"] for a in j["problem"]["alternatives"]] == [a["values"] for a in p["alternatives"]]


def test_exports():
    r = client.post("/api/export/csv", json=hosp())
    assert r.headers["content-disposition"].endswith('resultados.csv"') and "H1" in r.text
    r = client.post("/api/export/pdf", json=hosp())
    assert r.status_code == 200 and r.content[:4] == b"%PDF" and len(r.content) > 5000

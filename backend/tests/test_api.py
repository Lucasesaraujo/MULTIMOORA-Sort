from fastapi.testclient import TestClient

from app.main import app
from conftest import EXAMPLES

client = TestClient(app)


def hosp():
    return client.get("/api/presets/hospitais-b").json()


def test_health_and_presets():
    assert client.get("/api/health").json()["status"] == "ok"
    ids = [p["id"] for p in client.get("/api/presets").json()]
    assert ids == ["hospitais-b", "hospitais-c", "fornecedores", "startups"]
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


def test_all_presets_solve():
    for preset in client.get("/api/presets").json():
        p = client.get(f"/api/presets/{preset['id']}").json()
        r = client.post("/api/solve", json=p)
        assert r.status_code == 200


def test_whitespace_names_rejected():
    p = hosp()
    p["classes"] = ["   ", "Média", "Baixa"]
    assert client.post("/api/solve", json=p).status_code == 422


def test_pdf_xml_escaping_many_alts_many_criteria_and_pairwise():
    p = hosp()
    p["name"] = "Teste & <para> <b>unclosed"
    p["alternatives"][0]["name"] = "H1 & <font color='red'>X"
    p["classes"][0] = "Alta & <tag>"
    p["options"]["rule"] = "pairwise"
    r = client.post("/api/export/pdf", json=p)
    assert r.status_code == 200 and r.content[:4] == b"%PDF"

    p_many = hosp()
    p_many["alternatives"] = [{"name": f"Alt Longa {i}", "values": [50, 50, 50]} for i in range(60)]
    r_many = client.post("/api/export/pdf", json=p_many)
    assert r_many.status_code == 200 and r_many.content[:4] == b"%PDF"

    p_wide = hosp()
    p_wide["criteria"] = [{"name": f"C{j}", "type": "benefit", "weight": 1, "min": 0, "max": 100} for j in range(30)]
    p_wide["alternatives"] = [{"name": f"A{i}", "values": [50] * 30} for i in range(3)]
    p_wide["boundary_profiles"] = []
    p_wide["central_profiles"] = []
    r_wide = client.post("/api/export/pdf", json=p_wide)
    assert r_wide.status_code == 200 and r_wide.content[:4] == b"%PDF"


def test_csv_edge_cases_and_sanitization():
    for bad_csv in (
        "nome,A,B\n#limite:p1,10,abc\n#limite:p2,5,5\nx,1,2\n",
        "nome,A,B\n#min,0,0\n#max,10,10\nx,inf,2\n",
        "nome,A,B\n#min,10,0\n#max,5,10\nx,6,2\n",
        "nome,A,B\n#classes,Unica\nx,1,2\n",
    ):
        r = client.post("/api/csv/parse", files={"file": ("bad.csv", bad_csv.encode(), "text/csv")})
        assert r.status_code == 422

    # Semicolon with dot decimal should not multiply by 10
    semi_dot = "nome;A;B\n#peso;0.4;0.6\nx;10;20\n"
    r_semi = client.post("/api/csv/parse", files={"file": ("sd.csv", semi_dot.encode(), "text/csv")})
    assert r_semi.status_code == 200
    assert r_semi.json()["problem"]["criteria"][0]["weight"] == 0.4

    # Quoted multiline name + Latin-1 encoding
    multiline = 'nome,A,B\n"Linha 1\nLinha 2",10,20\n"Café",30,40\n'.encode("latin-1")
    r_lat = client.post("/api/csv/parse", files={"file": ("lat.csv", multiline, "text/csv")})
    assert r_lat.status_code == 200 and len(r_lat.json()["problem"]["alternatives"]) == 2

    # >1 MB returns 413
    big = ("nome,A\n" + "x,1\n" * 260_000).encode()
    assert len(big) > 1_000_000
    assert client.post("/api/csv/parse", files={"file": ("big.csv", big, "text/csv")}).status_code == 413

    # Formula injection neutralized on export (without altering negative numbers)
    p = hosp()
    p["alternatives"][0]["name"] = "=CMD|'/C calc'!A0"
    p["alternatives"][1]["name"] = "+1+1"
    csv_in = client.post("/api/export/csv?kind=input", json=p).text
    csv_res = client.post("/api/export/csv?kind=results", json=p).text
    assert "'=CMD" in csv_in and "'+1+1" in csv_in
    assert "'=CMD" in csv_res and "'+1+1" in csv_res


def test_csv_pydantic_limit_clean_error():
    many = "nome,A\n" + "".join(f"A{i},{i}\n" for i in range(305))
    r = client.post("/api/csv/parse", files={"file": ("many.csv", many.encode(), "text/csv")})
    assert r.status_code == 422
    assert "errors.pydantic.dev" not in r.json()["detail"]


def test_dominance_and_reversal_thresholds():
    p24 = hosp()
    p24["alternatives"] = [{"name": f"A{i}", "values": [i % 100, (i * 3) % 100, 50]} for i in range(24)]
    assert client.post("/api/solve", json=p24).json()["dominance"] is not None  # 24 + 2 = 26 rows

    p25 = hosp()
    p25["alternatives"] = [{"name": f"A{i}", "values": [i % 100, (i * 3) % 100, 50]} for i in range(25)]
    assert client.post("/api/solve", json=p25).json()["dominance"] is None      # 25 + 2 = 27 rows

    p151 = hosp()
    p151["alternatives"] = [{"name": f"A{i}", "values": [i % 100, 50, 50]} for i in range(151)]
    rob = client.post("/api/robustness", json=p151).json()
    assert rob["reversal_skipped"] is True and rob["reversal"] == []
    assert client.post("/api/counterfactual", json={"problem": p151, "alternative": 0}).status_code == 422


def test_weight_sensitivity_pda_and_combined_counterfactual():
    p = hosp()
    ws = client.post("/api/weight-sensitivity", json={"problem": p, "criterion": 0})
    assert ws.status_code == 200 and len(ws.json()["steps"]) == 11
    assert client.post("/api/weight-sensitivity", json={"problem": p, "criterion": 9}).status_code == 422

    pda_res = client.post("/api/pda", json={
        "problem": p,
        "assignments": [{"alternative": 0, "class_index": 0}, {"alternative": 1, "class_index": 1},
                        {"alternative": 2, "class_index": 0}, {"alternative": 3, "class_index": 2}],
        "learn": "both",
    })
    assert pda_res.status_code == 200
    j = pda_res.json()
    assert j["accuracy"] >= j["baseline_accuracy"] and len(j["confusion"]) == 3

    p_multi = {
        "name": "Multi",
        "criteria": [{"name": "C1", "type": "benefit", "weight": 0.5, "min": 0, "max": 100},
                     {"name": "C2", "type": "benefit", "weight": 0.5, "min": 0, "max": 100}],
        "alternatives": [{"name": "A1", "values": [10, 10]}, {"name": "A2", "values": [90, 90]}],
        "classes": ["Boa", "Ruim"],
        "boundary_profiles": [{"name": "p1", "values": [80, 80]}],
        "central_profiles": [{"name": "p1", "values": [85, 85]}, {"name": "p2", "values": [15, 15]}],
        "options": {"variant": "B", "rule": "pairwise"},
    }
    cf = client.post("/api/counterfactual", json={"problem": p_multi, "alternative": 0}).json()
    assert cf["combined"] is not None and cf["combined_class"] == 0

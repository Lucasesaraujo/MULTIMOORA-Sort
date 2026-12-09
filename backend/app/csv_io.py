"""Leitura e escrita de CSV no mesmo formato do protótipo.

Linhas que começam com # configuram o problema; as outras são alternativas:

    nome,Segurança,Leitos,Equipe
    #tipo,beneficio,beneficio,beneficio      (beneficio | custo)
    #peso,0.4,0.3,0.3
    #min,0,0,0                               (sem #min/#max o domínio sai dos dados)
    #max,100,100,100
    #classes,Alta,Média,Baixa                (da melhor para a pior)
    #limite:p1,70,70,70                      (k − 1 perfis-limite, do mais alto para o mais baixo)
    #central:p1,85,85,85                     (k perfis centrais)
    H1,85,80,90

Separador: vírgula, ponto e vírgula (com vírgula decimal, padrão do Excel em português) ou tabulação.
"""
from __future__ import annotations

import csv
import io
import math
import re

from . import engine as E
from .schemas import CriterionIn, CsvParseOut, Options, ProblemIn, RowIn, SolveOut


class CsvError(ValueError):
    pass


def _split(line: str, dl: str) -> list[str]:
    return [c.strip() for c in next(csv.reader([line], delimiter=dl, quotechar='"'))]


def parse(text: str, name: str = "Meus dados", options: Options | None = None) -> CsvParseOut:
    lines = [ln for ln in text.lstrip("﻿").splitlines() if ln.strip()]
    if len(lines) < 2:
        raise CsvError("o arquivo precisa de cabeçalho e de pelo menos 1 alternativa")
    head = lines[0]
    dl = ";" if ";" in head else ("\t" if "\t" in head else ",")

    def num(s: str) -> float:
        t = re.sub(r"\s", "", s or "")
        if dl == ";":
            t = t.replace(".", "").replace(",", ".")
        try:
            return float(t) if t else math.nan
        except ValueError:
            return math.nan

    names = _split(head, dl)[1:]
    n = len(names)
    if n < 1:
        raise CsvError("não encontrei colunas de critérios")
    crit = [{"name": nm or f"Critério {j + 1}", "type": "benefit", "weight": 1.0, "min": math.nan, "max": math.nan}
            for j, nm in enumerate(names)]
    alts, lim, cen, classes = [], [], [], None
    for ln in lines[1:]:
        c = _split(ln, dl)
        key, vals = c[0].lower(), (c[1:n + 1] + [""] * n)[:n]
        if key == "#tipo":
            for j, v in enumerate(vals):
                crit[j]["type"] = "cost" if re.match(r"^(min|custo|cost)", v, re.I) else "benefit"
        elif key == "#peso":
            for j, v in enumerate(vals):
                crit[j]["weight"] = num(v)
        elif key in ("#min", "#max"):
            for j, v in enumerate(vals):
                crit[j][key[1:]] = num(v)
        elif key == "#classes":
            classes = [x for x in c[1:] if x]
        elif key.startswith("#limite"):
            lim.append(RowIn(name=c[0].split(":", 1)[1] if ":" in c[0] else f"p{len(lim) + 1}", values=[num(v) for v in vals]))
        elif key.startswith("#central"):
            cen.append(RowIn(name=c[0].split(":", 1)[1] if ":" in c[0] else f"p{len(cen) + 1}", values=[num(v) for v in vals]))
        elif key.startswith("#"):
            continue
        else:
            alts.append({"name": c[0] or f"A{len(alts) + 1}", "values": [num(v) for v in vals]})
    if not alts:
        raise CsvError("nenhuma alternativa encontrada")
    bad = [a["name"] for a in alts if any(math.isnan(v) for v in a["values"])]
    if bad:
        raise CsvError("há alternativas com valores faltando ou não numéricos: " + ", ".join(bad[:5]))
    inferred = False
    for j, c in enumerate(crit):
        col = [r["values"][j] for r in alts] + [r.values[j] for r in lim + cen if not math.isnan(r.values[j])]
        if math.isnan(c["min"]):
            c["min"], inferred = min(col), True
        if math.isnan(c["max"]):
            c["max"], inferred = max(col), True
        if c["max"] <= c["min"]:
            c["max"] = c["min"] + 1
        if math.isnan(c["weight"]):
            c["weight"] = 1.0
    classes = classes if classes and len(classes) >= 2 else ["Boa", "Média", "Ruim"]
    k = len(classes)
    generated = []
    if len(lim) != k - 1:
        lim, generated = [], generated + ["boundary"]
    if len(cen) != k:
        cen, generated = [], generated + ["central"]
    opts = (options or Options()).model_copy()
    if "boundary" in generated and "central" not in generated:
        opts.variant = "C"
    elif "central" in generated and "boundary" not in generated:
        opts.variant = "B"
    problem = ProblemIn(name=name, criteria=[CriterionIn(**c) for c in crit],
                        alternatives=[RowIn(**a) for a in alts], classes=classes,
                        boundary_profiles=lim, central_profiles=cen, options=opts)
    return CsvParseOut(problem=problem, domain_inferred=inferred, generated_profiles=generated)


def _w(rows: list[list]) -> str:
    buf = io.StringIO()
    csv.writer(buf, lineterminator="\n").writerows(rows)
    return "﻿" + buf.getvalue()


def _n(v: float) -> str:
    return "" if v is None or not math.isfinite(v) else f"{v:.6g}" if abs(v) >= 1e6 else str(round(v, 6))


def input_csv(p: ProblemIn) -> str:
    rows = [["nome", *[c.name for c in p.criteria]],
            ["#tipo", *["beneficio" if c.type == "benefit" else "custo" for c in p.criteria]],
            ["#peso", *[_n(c.weight) for c in p.criteria]],
            ["#min", *[_n(c.min) for c in p.criteria]],
            ["#max", *[_n(c.max) for c in p.criteria]],
            ["#classes", *p.classes]]
    rows += [[f"#limite:{r.name}", *[_n(v) for v in r.values]] for r in p.boundary_profiles]
    rows += [[f"#central:{r.name}", *[_n(v) for v in r.values]] for r in p.central_profiles]
    rows += [[a.name, *[_n(v) for v in a.values]] for a in p.alternatives]
    return _w(rows)


def results_csv(p: ProblemIn, out: SolveOut) -> str:
    o = p.options
    rows = [["posicao", "alternativa", "y_RS", "z_RP", "u_FMF", "pos_RS", "pos_RP", "pos_FMF", "delta_estrela", "delta",
             "classe", "nome_classe", "variante", "regra", "escala_delta"]]
    for q, i in enumerate(out.ranking):
        r, a = out.rows[i], out.alternatives[i]
        rows.append([q + 1, r.name, _n(r.y), _n(r.z), _n(r.u), r.rank_rs, r.rank_rp, r.rank_fmf, r.delta_star, _n(r.delta),
                     f"C{a.class_index + 1}", a.class_name, f"Sort-{o.variant}",
                     "par a par" if o.rule == "pairwise" else "artigo", "comum" if o.delta == "common" else "literal"])
    for r in out.rows[len(out.alternatives):]:
        rows.append(["perfil", r.name, _n(r.y), _n(r.z), _n(r.u), r.rank_rs, r.rank_rp, r.rank_fmf, r.delta_star,
                     _n(r.delta), "", "", "", "", ""])
    return _w(rows)

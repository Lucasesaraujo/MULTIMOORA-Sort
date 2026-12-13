"""API do MULTIMOORA-Sort. Documentação interativa em /docs (Swagger) e /redoc."""
from __future__ import annotations

import os

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import ValidationError

from . import csv_io, presets, report_pdf, service
from .schemas import (CounterfactualIn, CounterfactualOut, CsvParseOut, PdaIn, PdaOut, PresetInfo, ProblemIn,
                      RobustnessOut, SolveOut, WeightSensitivityIn, WeightSensitivityOut)

ARTICLE_DOI = "https://doi.org/10.1016/j.cie.2025.111598"

app = FastAPI(
    title="MULTIMOORA-Sort API",
    version="1.0.0",
    description=("Classificação multicritério ordenada pelo MULTIMOORA-Sort (Guria et al., 2026, "
                 f"[{ARTICLE_DOI}]({ARTICLE_DOI})). CIN0192 Sistemas de Apoio à Decisão, CIn-UFPE."),
)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
                   allow_methods=["GET", "POST"], allow_headers=["*"], expose_headers=["Content-Disposition"])

MAX_CSV_BYTES = 1_000_000


@app.get("/api/health", tags=["sistema"])
def health() -> dict:
    return {"status": "ok", "article": ARTICLE_DOI}


@app.get("/api/presets", tags=["exemplos"])
def list_presets() -> list[PresetInfo]:
    return presets.list_presets()


@app.get("/api/presets/{preset_id}", tags=["exemplos"])
def get_preset(preset_id: str) -> ProblemIn:
    if preset_id not in presets.PRESETS:
        raise HTTPException(404, f"exemplo '{preset_id}' não existe")
    return presets.get_preset(preset_id)


@app.post("/api/solve", tags=["método"])
def solve(problem: ProblemIn) -> SolveOut:
    """Classifica as alternativas e devolve tudo o que as telas Resultado, Explicação e Cálculo desenham."""
    return service.solve(problem)[1]


@app.post("/api/robustness", tags=["método"])
def robustness(problem: ProblemIn) -> RobustnessOut:
    """Testes de reversão (regra do artigo e par a par) e sensibilidade ao deslocamento dos perfis."""
    return service.robustness(problem)


@app.post("/api/counterfactual", tags=["método"])
def counterfactual(body: CounterfactualIn) -> CounterfactualOut:
    """Menor mudança num único critério que leva a alternativa à classe melhor vizinha."""
    try:
        return service.counterfactual(body.problem, body.alternative)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@app.post("/api/weight-sensitivity", tags=["método"])
def weight_sensitivity(body: WeightSensitivityIn) -> WeightSensitivityOut:
    """Distribuição das classes ao variar o peso de um critério de 0% a 100%."""
    try:
        return service.weight_sensitivity(body.problem, body.criterion)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@app.post("/api/pda", tags=["método"])
def pda(body: PdaIn) -> PdaOut:
    """Desagregação de preferências (PDA): ajusta pesos e/ou perfis a partir de exemplos classificados."""
    try:
        return service.pda(body.problem, body.assignments, body.learn)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@app.post("/api/csv/parse", tags=["arquivos"])
async def parse_csv(file: UploadFile = File(...), name: str | None = Form(None)) -> CsvParseOut:
    """Lê um CSV no formato do sistema e devolve o problema pronto para /api/solve."""
    raw = await file.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise HTTPException(413, "arquivo maior que 1 MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")
    label = (name or (file.filename or "Meus dados").rsplit(".", 1)[0]).strip()[:120] or "Meus dados"
    try:
        return csv_io.parse(text, name=label)
    except ValidationError as e:
        msg = e.errors()[0]["msg"].removeprefix("Value error, ")
        raise HTTPException(422, f"Não foi possível importar: {msg}.") from e
    except ValueError as e:
        raise HTTPException(422, f"Não foi possível importar: {e}.") from e


def _download(content: bytes | str, filename: str, media: str) -> Response:
    return Response(content, media_type=media, headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@app.post("/api/export/csv", tags=["arquivos"])
def export_csv(problem: ProblemIn, kind: str = Query("results", pattern="^(results|input)$")) -> Response:
    if kind == "input":
        return _download(csv_io.input_csv(problem), "multimoora-sort-entrada.csv", "text/csv; charset=utf-8")
    out = service.solve(problem)[1]
    return _download(csv_io.results_csv(problem, out), "multimoora-sort-resultados.csv", "text/csv; charset=utf-8")


@app.post("/api/export/pdf", tags=["arquivos"])
def export_pdf(problem: ProblemIn) -> Response:
    """PDF no modelo Relatório completo."""
    out = service.solve(problem)[1]
    rob = service.robustness(problem)
    return _download(report_pdf.build(problem, out, rob=rob), "multimoora-sort-relatorio-completo.pdf",
                     "application/pdf")

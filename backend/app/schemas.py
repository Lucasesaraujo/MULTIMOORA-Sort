"""Contratos da API (Pydantic v2). Chaves em inglês no código; textos para o usuário em português."""
from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from . import engine as E

MAX_ALTERNATIVES = 300
MAX_CRITERIA = 30
MAX_CLASSES = 8

FiniteFloat = Annotated[float, Field(allow_inf_nan=False)]
NonNegativeFiniteFloat = Annotated[float, Field(ge=0, allow_inf_nan=False)]
ShortName = Annotated[str, Field(min_length=1, max_length=80)]


class CriterionIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: ShortName
    type: Literal["benefit", "cost"] = "benefit"
    weight: NonNegativeFiniteFloat = 1
    min: FiniteFloat
    max: FiniteFloat

    @model_validator(mode="after")
    def _domain(self):
        if self.max <= self.min:
            raise ValueError(f"o domínio de '{self.name}' precisa ter máximo maior que mínimo")
        return self


class RowIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: ShortName
    values: list[FiniteFloat]


class Options(BaseModel):
    variant: Literal["B", "C"] = "B"
    delta: Literal["common", "literal"] = "common"
    rule: Literal["paper", "pairwise"] = "paper"
    shift: float = Field(default=0, ge=-0.25, le=0.25, allow_inf_nan=False, description="Fração do domínio; positivo = perfis mais exigentes")


class ProblemIn(BaseModel):
    """Um problema completo, como a tela Resolver o monta e como o CSV o descreve."""
    model_config = ConfigDict(str_strip_whitespace=True, json_schema_extra={"example": {
        "name": "Hospitais",
        "criteria": [{"name": "Segurança do paciente", "type": "benefit", "weight": 0.4, "min": 0, "max": 100},
                     {"name": "Disponibilidade de leitos", "type": "benefit", "weight": 0.3, "min": 0, "max": 100},
                     {"name": "Qualidade da equipe", "type": "benefit", "weight": 0.3, "min": 0, "max": 100}],
        "alternatives": [{"name": "H1", "values": [85, 80, 90]}, {"name": "H2", "values": [95, 15, 95]},
                         {"name": "H3", "values": [60, 65, 50]}, {"name": "H4", "values": [45, 30, 40]}],
        "classes": ["Alta qualidade", "Média qualidade", "Baixa qualidade"],
        "boundary_profiles": [{"name": "p1", "values": [70, 70, 70]}, {"name": "p2", "values": [40, 40, 40]}],
        "central_profiles": [{"name": "p1", "values": [85, 85, 85]}, {"name": "p2", "values": [55, 55, 55]},
                             {"name": "p3", "values": [25, 25, 25]}],
        "options": {"variant": "B", "delta": "common", "rule": "paper", "shift": 0}}})

    name: str = Field(default="Meus dados", min_length=1, max_length=120)
    criteria: list[CriterionIn] = Field(min_length=1, max_length=MAX_CRITERIA)
    alternatives: list[RowIn] = Field(min_length=1, max_length=MAX_ALTERNATIVES)
    classes: list[ShortName] = Field(min_length=2, max_length=MAX_CLASSES)
    boundary_profiles: list[RowIn] = Field(default_factory=list, description="k − 1 perfis-limite, do melhor para o pior")
    central_profiles: list[RowIn] = Field(default_factory=list, description="k perfis centrais, do melhor para o pior")
    options: Options = Options()

    @model_validator(mode="after")
    def _shape(self):
        n, k = len(self.criteria), len(self.classes)
        for kind, rows in (("alternativa", self.alternatives), ("perfil-limite", self.boundary_profiles),
                           ("perfil central", self.central_profiles)):
            for r in rows:
                if len(r.values) != n:
                    raise ValueError(f"{kind} '{r.name}' tem {len(r.values)} valores; esperado {n}")
        boundary, central = E.generate_profiles(self.to_criteria(), k)
        if not self.boundary_profiles:
            self.boundary_profiles = [RowIn(name=r.name, values=list(r.values)) for r in boundary]
        if not self.central_profiles:
            self.central_profiles = [RowIn(name=r.name, values=list(r.values)) for r in central]
        if len(self.boundary_profiles) != k - 1:
            raise ValueError(f"Sort-B precisa de {k - 1} perfis-limite para {k} classes")
        if len(self.central_profiles) != k:
            raise ValueError(f"Sort-C precisa de {k} perfis centrais para {k} classes")
        return self

    def to_criteria(self) -> tuple[E.Criterion, ...]:
        return tuple(E.Criterion(c.name, c.type, c.weight, c.min, c.max) for c in self.criteria)

    def to_problem(self, **override) -> E.Problem:
        o = self.options.model_copy(update=override)
        prof = self.boundary_profiles if o.variant == "B" else self.central_profiles
        return E.Problem(
            criteria=self.to_criteria(),
            alternatives=tuple(E.Row(a.name, tuple(a.values)) for a in self.alternatives),
            profiles=tuple(E.Row(p.name, tuple(p.values)) for p in prof),
            variant=o.variant, delta=o.delta, rule=o.rule, shift=o.shift,
        )


# ------------------------------------------------------------------ respostas
class RowResult(BaseModel):
    name: str
    kind: Literal["alternative", "profile"]
    normalized: list[float]
    y: float
    z: float
    u: float
    rank_rs: int
    rank_rp: int
    rank_fmf: int
    delta_star_by_lens: list[int] = Field(description="Contribuição de RS, RP e FMF para δ*")
    delta_star: int
    delta: float


class AlternativeResult(BaseModel):
    index: int
    name: str
    position: int
    delta: float
    delta_star: int
    class_index: int = Field(description="0 = C1, a melhor classe")
    class_name: str
    class_index_paper: int = Field(description="Classe pela regra do artigo, para comparar com a par a par")


class PairComparisonOut(BaseModel):
    profile: str
    wins_alternative: int
    wins_profile: int
    lenses: list[int] = Field(description="RS, RP, FMF: 1 alternativa à frente, -1 perfil à frente, 0 empate")
    diff_y: float


class Dominance(BaseModel):
    rs: list[list[int]]
    rp: list[list[int]]
    fmf: list[list[int]]
    mu: list[list[int]]


class SolveOut(BaseModel):
    weights: list[float]
    reference_point: list[float]
    profiles_used: list[RowIn]
    profile_deltas: list[float]
    rows: list[RowResult] = Field(description="Linhas de V = [X ; P], alternativas primeiro")
    alternatives: list[AlternativeResult]
    ranking: list[int] = Field(description="Índices das alternativas por δ decrescente")
    class_counts: list[int]
    pairwise: list[list[PairComparisonOut]] | None = None
    dominance: Dominance | None = Field(None, description="T por lente e μ; omitido acima de 26 linhas")


class ReversalChangeOut(BaseModel):
    scenario: str
    alternative: str
    before: int
    after: int


class ReversalOut(BaseModel):
    rule: Literal["paper", "pairwise"]
    changes: int
    scenarios: int
    details: list[ReversalChangeOut]


class SensitivityStep(BaseModel):
    shift: float
    class_counts: list[int]


class RobustnessOut(BaseModel):
    reversal: list[ReversalOut] = Field(description="Regra do artigo e regra par a par")
    sensitivity: list[SensitivityStep]
    reversal_skipped: bool = Field(False, description="Verdadeiro acima de 150 alternativas")


class CounterfactualItem(BaseModel):
    criterion: str
    current: float
    target: float | None = Field(description="Valor que leva à classe melhor vizinha; nulo se mudar só este critério não basta")
    target_class: int | None = Field(default=None, description="Índice da classe alcançada (0 = C1); nulo se não houver melhora")


class CounterfactualOut(BaseModel):
    alternative: str
    class_index: int
    already_best: bool
    items: list[CounterfactualItem]
    combined: list[CounterfactualItem] | None = None
    combined_class: int | None = None


class CounterfactualIn(BaseModel):
    problem: ProblemIn
    alternative: int = Field(ge=0)


class WeightSensitivityIn(BaseModel):
    problem: ProblemIn
    criterion: int = Field(ge=0)


class WeightSensitivityStep(BaseModel):
    weight: float
    class_counts: list[int]


class WeightSensitivityOut(BaseModel):
    criterion: str
    current_weight: float
    steps: list[WeightSensitivityStep]


class PdaAssignment(BaseModel):
    alternative: int = Field(ge=0)
    class_index: int = Field(ge=0)


class PdaIn(BaseModel):
    problem: ProblemIn
    assignments: list[PdaAssignment] = Field(min_length=1)
    learn: Literal["weights", "profiles", "both"] = "both"


class PdaOut(BaseModel):
    weights: list[float]
    profiles: list[RowIn]
    predicted: list[int]
    accuracy: float
    baseline_accuracy: float
    matches: int
    total: int
    confusion: list[list[int]]


class CsvParseOut(BaseModel):
    problem: ProblemIn
    domain_inferred: bool
    generated_profiles: list[Literal["boundary", "central"]]


class PresetInfo(BaseModel):
    id: str
    name: str
    note: str

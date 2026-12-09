"""Problemas pré-carregados. Hospitais = exemplo numérico da equipe (slides 13–17); os demais são fictícios."""
from __future__ import annotations

from .schemas import PresetInfo, ProblemIn


def _rows(data):
    return [{"name": r[0], "values": list(r[1:])} for r in data]


_HOSP = {
    "criteria": [{"name": "Segurança do paciente", "type": "benefit", "weight": 0.4, "min": 0, "max": 100},
                 {"name": "Disponibilidade de leitos", "type": "benefit", "weight": 0.3, "min": 0, "max": 100},
                 {"name": "Qualidade da equipe", "type": "benefit", "weight": 0.3, "min": 0, "max": 100}],
    "alternatives": _rows([("H1", 85, 80, 90), ("H2", 95, 15, 95), ("H3", 60, 65, 50), ("H4", 45, 30, 40)]),
    "classes": ["Alta qualidade", "Média qualidade", "Baixa qualidade"],
    "boundary_profiles": _rows([("p1", 70, 70, 70), ("p2", 40, 40, 40)]),
    "central_profiles": _rows([("p1", 85, 85, 85), ("p2", 55, 55, 55), ("p3", 25, 25, 25)]),
}

PRESETS: dict[str, tuple[PresetInfo, dict]] = {
    "hospitais-b": (PresetInfo(id="hospitais-b", name="Hospitais (Sort-B)",
                               note="Exemplo numérico da equipe (slides 13–17). Esperado: H1 em C1, H2 e H3 em C2, H4 em C3."),
                    {**_HOSP, "name": "Hospitais (Sort-B)", "options": {"variant": "B"}}),
    "hospitais-c": (PresetInfo(id="hospitais-c", name="Hospitais (Sort-C)",
                               note="Mesmos hospitais com perfis centrais 85, 55 e 25 (apêndice C)."),
                    {**_HOSP, "name": "Hospitais (Sort-C)", "options": {"variant": "C"}}),
    "fornecedores": (PresetInfo(id="fornecedores", name="Fornecedores",
                                note="Exemplo fictício com critérios de custo: 12 fornecedores, 5 critérios com domínios diferentes."),
                     {"name": "Fornecedores",
                      "criteria": [{"name": "Preço (R$/un)", "type": "cost", "weight": 0.3, "min": 20, "max": 80},
                                   {"name": "Prazo (dias)", "type": "cost", "weight": 0.2, "min": 1, "max": 30},
                                   {"name": "Qualidade", "type": "benefit", "weight": 0.25, "min": 0, "max": 100},
                                   {"name": "Confiabilidade (%)", "type": "benefit", "weight": 0.15, "min": 50, "max": 100},
                                   {"name": "Sustentabilidade", "type": "benefit", "weight": 0.1, "min": 0, "max": 10}],
                      "alternatives": _rows([("F01", 42, 7, 88, 96, 7), ("F02", 38, 12, 75, 90, 5), ("F03", 55, 5, 92, 98, 9),
                                             ("F04", 35, 15, 62, 82, 4), ("F05", 47, 9, 80, 93, 6), ("F06", 60, 4, 95, 99, 8),
                                             ("F07", 40, 10, 70, 88, 3), ("F08", 33, 20, 55, 75, 2), ("F09", 45, 6, 85, 95, 8),
                                             ("F10", 50, 8, 78, 91, 7), ("F11", 36, 14, 68, 85, 6), ("F12", 58, 11, 72, 89, 4)]),
                      "classes": ["Preferencial", "Aceitável", "Não recomendado"],
                      "boundary_profiles": _rows([("p1", 42, 8, 84, 94, 7), ("p2", 48, 12, 70, 87, 4)]),
                      "central_profiles": _rows([("p1", 40, 6, 90, 97, 8), ("p2", 45, 10, 76, 90, 5), ("p3", 52, 16, 60, 80, 3)]),
                      "options": {"variant": "B"}}),
}


def list_presets() -> list[PresetInfo]:
    return [info for info, _ in PRESETS.values()]


def get_preset(pid: str) -> ProblemIn:
    return ProblemIn.model_validate(PRESETS[pid][1])

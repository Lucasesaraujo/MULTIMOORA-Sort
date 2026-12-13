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
    "startups": (PresetInfo(id="startups", name="Startups (aceleração)",
                            note="16 startups fictícias em 6 critérios (benefício e custo) e 4 classes. Mostra divergência entre a regra do artigo e a par a par."),
                 {"name": "Startups (aceleração)",
                  "criteria": [{"name": "Receita mensal (R$ mil)", "type": "benefit", "weight": 3, "min": 0, "max": 500},
                               {"name": "Crescimento mensal (%)", "type": "benefit", "weight": 2, "min": 0, "max": 30},
                               {"name": "Custo de aquisição de cliente (R$)", "type": "cost", "weight": 2, "min": 50, "max": 1500},
                               {"name": "Cancelamento mensal (%)", "type": "cost", "weight": 2, "min": 0, "max": 15},
                               {"name": "Maturidade tecnológica (TRL)", "type": "benefit", "weight": 1.5, "min": 1, "max": 9},
                               {"name": "Impacto social (0-10)", "type": "benefit", "weight": 1, "min": 0, "max": 10}],
                  "alternatives": _rows([
                      ("Jangada Pagamentos", 420, 18, 280, 2.1, 8, 6),
                      ("Caatinga Agro", 310, 12, 450, 3.5, 7, 9),
                      ("Frevo Educação", 95, 26, 380, 4.2, 6, 10),
                      ("Ponte Logística", 360, 4, 900, 8.5, 8, 3),
                      ("Coqueiral Saúde", 150, 14, 520, 3.9, 7, 8),
                      ("Maracatu Games", 60, 21, 1200, 11, 5, 4),
                      ("Recife Antigo Turismo", 45, 6, 700, 9.5, 4, 6),
                      ("Sertão Solar", 210, 9, 610, 5, 6, 9),
                      ("Bacamarte Segurança", 280, 7, 820, 6, 7, 2),
                      ("Capibaribe Água", 30, 2.5, 1350, 13, 3, 9),
                      ("Olinda Moda Circular", 75, 11, 560, 6.8, 4, 8),
                      ("Manguezal Biotech", 15, 28, 1400, 2.5, 4, 10),
                      ("Baobá Crédito", 190, 16, 480, 7.5, 6, 5),
                      ("Boa Viagem Imóveis", 480, 1.5, 1450, 4.5, 5, 1),
                      ("Ciranda Mobilidade", 120, 8, 800, 7, 5, 5),
                      ("Pajeú Laticínios", 55, 3, 1050, 12.5, 2, 4),
                  ]),
                  "classes": ["Acelerar agora", "Acelerar com mentoria", "Acompanhar", "Não selecionar"],
                  "boundary_profiles": _rows([("p1", 250, 15, 500, 4, 7, 7), ("p2", 120, 8, 800, 7, 5, 5), ("p3", 40, 3, 1100, 10, 3, 3)]),
                  "central_profiles": _rows([("p1", 380, 22, 300, 2, 8, 8.5), ("p2", 180, 11, 650, 5.5, 6, 6),
                                             ("p3", 80, 5, 950, 8.5, 4, 4), ("p4", 20, 1.5, 1300, 12, 2, 2)]),
                  "options": {"variant": "B"}}),
}


def list_presets() -> list[PresetInfo]:
    return [info for info, _ in PRESETS.values()]


def get_preset(pid: str) -> ProblemIn:
    return ProblemIn.model_validate(PRESETS[pid][1])

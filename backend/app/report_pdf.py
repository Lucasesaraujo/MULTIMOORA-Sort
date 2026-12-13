"""PDF no modelo "Relatório completo", escolhido pela equipe (espelha a prévia do protótipo).

Embute DejaVu Sans (app/fonts, licença livre) para ter acentos, δ e μ em qualquer leitor de PDF,
sem depender das fontes instaladas no servidor.
"""
from __future__ import annotations

import io
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape as _xml_escape
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.fonts import addMapping
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (Flowable, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle)

from .schemas import ProblemIn, RobustnessOut, SolveOut

INK = colors.HexColor("#231F20")
RED = colors.HexColor("#DB1E2F")
GREY = colors.HexColor("#E0E1E0")
MUTED = colors.HexColor("#5F595A")
W, H = A4
M = 14 * mm
FONTS = Path(__file__).parent / "fonts"
LOGO_H = Path(__file__).parent / "assets" / "cin-horizontal-branca.png"
pdfmetrics.registerFont(TTFont("DejaVu", str(FONTS / "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(FONTS / "DejaVuSans-Bold.ttf")))
for bold, italic, face in ((0, 0, "DejaVu"), (1, 0, "DejaVu-Bold"), (0, 1, "DejaVu"), (1, 1, "DejaVu-Bold")):
    addMapping("DejaVu", bold, italic, face)
REG, BOLD = "DejaVu", "DejaVu-Bold"
DELTA = "δ"

ST = {
    "title": ParagraphStyle("title", fontName=BOLD, fontSize=20, leading=24, textColor=INK),
    "meta": ParagraphStyle("meta", fontName=REG, fontSize=8.5, leading=11, textColor=MUTED),
    "h2": ParagraphStyle("h2", fontName=BOLD, fontSize=11.5, leading=14, textColor=INK, spaceBefore=8, spaceAfter=4),
    "p": ParagraphStyle("p", fontName=REG, fontSize=9, leading=12.5, textColor=INK),
    "small": ParagraphStyle("small", fontName=REG, fontSize=8, leading=11, textColor=INK, spaceAfter=3),
    "th": ParagraphStyle("th", fontName=BOLD, fontSize=8, leading=10, textColor=MUTED),
    "td": ParagraphStyle("td", fontName=REG, fontSize=8.5, leading=10.5, textColor=INK),
    "td_red": ParagraphStyle("td_red", fontName=REG, fontSize=8.5, leading=10.5, textColor=RED),
}


def _esc(v: object) -> str:
    return _xml_escape(str(v))


def _fit_text(text: str, font: str, size: float, max_w: float) -> str:
    if stringWidth(text, font, size) <= max_w:
        return text
    ell = "…"
    lo, hi = 0, len(text)
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if stringWidth(text[:mid] + ell, font, size) <= max_w:
            lo = mid
        else:
            hi = mid - 1
    return (text[:lo] + ell) if lo > 0 else ell


def fmt(v: float, d: int = 3) -> str:
    return f"{v:.{d}f}".replace(".", ",")


def fmt_n(v: float) -> str:
    return (f"{v:.4g}" if abs(v) < 1e5 else f"{v:.0f}").replace(".", ",")


def class_rgb(h: int, k: int) -> tuple[colors.Color, colors.Color]:
    """Mesmo degradê do protótipo: C1 escura, última classe clara."""
    t = 1 if k <= 1 else 1 - 0.78 * h / (k - 1)
    a, b = (35, 31, 32), (224, 225, 224)
    rgb = [round(b[i] + (a[i] - b[i]) * t) / 255 for i in range(3)]
    return colors.Color(*rgb), (colors.white if t > 0.55 else INK)


class NumberedCanvas(rl_canvas.Canvas):
    """Desenha cabeçalho e rodapé depois de saber o total de páginas."""

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self._pages = []

    def showPage(self):
        self._pages.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._pages)
        for state in self._pages:
            self.__dict__.update(state)
            self._chrome(total)
            super().showPage()
        super().save()

    def _chrome(self, total: int):
        c = self
        c.setFillColor(INK); c.rect(0, H - 15 * mm, W, 15 * mm, stroke=0, fill=1)
        c.setFillColor(RED); c.rect(0, H - 16.4 * mm, W, 1.4 * mm, stroke=0, fill=1)
        c.drawImage(str(LOGO_H), M, H - 11.5 * mm, width=26.2 * mm, height=8 * mm, mask="auto", preserveAspectRatio=True)
        c.setFillColor(colors.HexColor("#BDB8B9")); c.setFont(REG, 9)
        c.drawRightString(W - M, H - 8.6 * mm, "CIN0192 Sistemas de Apoio à Decisão")
        c.setStrokeColor(GREY); c.setLineWidth(0.6); c.line(M, 13 * mm, W - M, 13 * mm)
        c.setFillColor(colors.HexColor("#8A8486")); c.setFont(REG, 7.5)
        c.drawString(M, 9 * mm, "MULTIMOORA-Sort · Guria, Dutta, Guha e Martínez (2026)")
        c.drawRightString(W - M, 9 * mm, f"{self._pageNumber} de {total}")


class ClassBoxes(Flowable):
    def __init__(self, classes: list[str], counts: list[int], width: float):
        super().__init__()
        self.classes, self.counts, self.width, self.height = classes, counts, width, 16 * mm

    def draw(self):
        k, gap = len(self.classes), 3 * mm
        w = (self.width - gap * (k - 1)) / k
        for h, name in enumerate(self.classes):
            bg, fg = class_rgb(h, k)
            x = h * (w + gap)
            self.canv.setFillColor(bg); self.canv.roundRect(x, 0, w, self.height, 2 * mm, stroke=0, fill=1)
            self.canv.setFillColor(fg); self.canv.setFont(BOLD, 7.5)
            lbl = _fit_text(f"C{h + 1} · {name}", BOLD, 7.5, max(4 * mm, w - 6 * mm))
            self.canv.drawString(x + 3 * mm, self.height - 5 * mm, lbl)
            self.canv.setFont(BOLD, 18); self.canv.drawString(x + 3 * mm, 3 * mm, str(self.counts[h]))


class DeltaRuler(Flowable):
    """Régua δ: alternativas como etiquetas empilhadas sem sobreposição; perfis como linhas vermelhas tracejadas."""

    MAX_ROWS = 16

    def __init__(self, items: list[tuple[str, float]], cuts: list[tuple[str, float]], width: float):
        super().__init__()
        self.width, self.cuts, self.items = width, cuts, items
        fs, rows = 7.5, []
        max_lbl_w = max(18 * mm, width * 0.42)
        placed = []
        for raw_name, d in sorted(items, key=lambda t: t[1]):
            name = _fit_text(raw_name, REG, fs, max_lbl_w)
            w = min(width, stringWidth(name, REG, fs) + 5 * mm)
            x = d * width
            left = max(0, min(width - w, x - w / 2))
            r = 0
            while r < len(rows) and rows[r] > left - 1.5 * mm:
                r += 1
            if r == len(rows):
                rows.append(0)
            rows[r] = left + w
            placed.append((name, x, left, w, r))
        self.overflow = len(rows) > self.MAX_ROWS
        if self.overflow:
            self.placed = []
            self.height = 28 * mm
        else:
            self.placed, self.nrows = placed, max(1, len(rows))
            self.height = self.nrows * 6 * mm + 16 * mm

    def draw(self):
        c, rowh = self.canv, 6 * mm
        axis = 10 * mm
        top = self.height
        c.setDash(2, 2); c.setStrokeColor(RED); c.setLineWidth(0.8)
        c.setFillColor(RED); c.setFont(BOLD, 7.5)
        for name, d in self.cuts:
            x = d * self.width
            c.line(x, axis - 4 * mm, x, top)
            lbl = f"{name} {fmt(d, 2)}"
            if x + stringWidth(lbl, BOLD, 7.5) + 1 * mm > self.width:
                c.drawRightString(x - 1 * mm, axis - 7 * mm, lbl)
            else:
                c.drawString(x + 1 * mm, axis - 7 * mm, lbl)
        c.setDash()
        c.setStrokeColor(INK); c.setLineWidth(1.2); c.line(0, axis, self.width, axis)
        if self.overflow:
            c.setFillColor(MUTED); c.setFont(REG, 8)
            c.drawString(0, top - 5 * mm,
                         f"Etiquetas omitidas na régua ({len(self.items)} alternativas); consulte o ranking abaixo.")
            c.setFillColor(RED)
            for _, d in self.items:
                c.circle(d * self.width, axis, 0.9 * mm, stroke=0, fill=1)
            return
        c.setFont(REG, 7.5)
        for name, x, left, w, r in self.placed:
            ty = top - (r + 1) * rowh
            c.setStrokeColor(INK); c.setLineWidth(0.5); c.line(x, ty, x, axis)
            c.setFillColor(colors.white); c.roundRect(left, ty, w, 4.6 * mm, 2.3 * mm, stroke=1, fill=1)
            c.setFillColor(INK); c.drawString(left + 2.5 * mm, ty + 1.4 * mm, name)
            c.setFillColor(RED); c.circle(x, axis, 1 * mm, stroke=0, fill=1)


def _table(head: list, body: list[list], widths: list[float] | None = None, red_rows: tuple[int, ...] = ()) -> Table:
    def cell(v, style):
        return v if isinstance(v, Flowable) else Paragraph(_esc(v), style)
    red_set = set(red_rows)
    data = [[cell(h, ST["th"]) for h in head]] + [
        [cell(v, ST["td_red"] if r_idx in red_set else ST["td"]) for v in r]
        for r_idx, r in enumerate(body)
    ]
    t = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    style = [("LINEBELOW", (0, 0), (-1, 0), 0.9, INK), ("LINEBELOW", (0, 1), (-1, -1), 0.3, GREY),
             ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("TOPPADDING", (0, 0), (-1, -1), 3),
             ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 3)]
    t.setStyle(TableStyle(style))
    return t


def build(p: ProblemIn, out: SolveOut, now: datetime | None = None, rob: RobustnessOut | None = None) -> bytes:
    now = now or datetime.now(ZoneInfo("America/Recife"))
    o, k, n = p.options, len(p.classes), len(p.alternatives)
    cfg = (f"Sort-{o.variant} · regra {'par a par (extensão)' if o.rule == 'pairwise' else 'do artigo'} · "
           f"{DELTA} {'—' if o.rule == 'pairwise' else 'escala comum' if o.delta == 'common' else 'literal'}"
           + (f" · perfis {o.shift * 100:+.1f}%".replace(".", ",") if o.shift else ""))
    cw = W - 2 * M
    best = out.class_counts[0]
    best_verb = "alternativa ficou" if best == 1 else "alternativas ficaram"
    story = [Paragraph("Relatório de classificação multicritério", ST["title"]), Spacer(1, 2 * mm),
             Paragraph(f"{_esc(p.name)} · {now:%d/%m/%Y} · {_esc(cfg)}", ST["meta"]),
             Paragraph("1. Resumo", ST["h2"]),
             Paragraph(f"{n} alternativas avaliadas em {len(p.criteria)} critérios e classificadas em {k} classes pelo "
                       f"MULTIMOORA-Sort. {best} {best_verb} na melhor classe ({_esc(p.classes[0])}).", ST["p"]),
             Spacer(1, 3 * mm), ClassBoxes(p.classes, out.class_counts, cw),
             Paragraph(f"Régua de dominância {DELTA}", ST["h2"]),
             DeltaRuler([(a.name, a.delta) for a in out.alternatives],
                        [(r.name, d) for r, d in zip(out.profiles_used, out.profile_deltas)], cw),
             Paragraph("2. Resultado", ST["h2"])]
    head = ["#", "Alternativa", "y RS", "z RP", "u FMF", Paragraph(f"{DELTA}*", ST["th"]), Paragraph(DELTA, ST["th"]), "Classe"]
    body = []
    for q, i in enumerate(out.ranking):
        r, a = out.rows[i], out.alternatives[i]
        body.append([q + 1, Paragraph(f"<b>{_esc(r.name)}</b>", ST["td"]), fmt(r.y), fmt(r.z), fmt(r.u),
                     r.delta_star, Paragraph(f"<b>{fmt(r.delta)}</b>", ST["td"]),
                     f"C{a.class_index + 1} {a.class_name}"])
    story += [_table(head, body, [8 * mm, 42 * mm, 17 * mm, 17 * mm, 17 * mm, 13 * mm, 15 * mm, None]), PageBreak()]

    if len(p.criteria) <= 8:
        crit_w = (cw - 36 * mm) / max(1, len(p.criteria))
        prof_table = _table(
            ["Perfil", *[c.name for c in p.criteria], Paragraph(DELTA, ST["th"])],
            [[Paragraph(f"<b>{_esc(r.name)}</b>", ST["td"]), *[fmt_n(v) for v in r.values], fmt(d)]
             for r, d in zip(out.profiles_used, out.profile_deltas)],
            [18 * mm, *([crit_w] * len(p.criteria)), 18 * mm],
        )
    else:
        prof_w = (cw - 48 * mm) / max(1, len(out.profiles_used))
        prof_rows = [
            [c.name, *[fmt_n(r.values[j]) for r in out.profiles_used]]
            for j, c in enumerate(p.criteria)
        ] + [[Paragraph(DELTA, ST["td"]), *[fmt(d) for d in out.profile_deltas]]]
        prof_table = _table(
            ["Critério", *[r.name for r in out.profiles_used]],
            prof_rows,
            [48 * mm, *([prof_w] * len(out.profiles_used))],
        )

    story += [Paragraph("3. Dados de entrada", ST["h2"]),
              _table(["Critério", "Sentido", "Peso", "Domínio"],
                     [[c.name, "Benefício" if c.type == "benefit" else "Custo", fmt(out.weights[j]),
                       f"{fmt_n(c.min)} – {fmt_n(c.max)}"] for j, c in enumerate(p.criteria)],
                     [80 * mm, 30 * mm, 25 * mm, None]),
              Paragraph("Perfis-limite" if o.variant == "B" else "Perfis centrais", ST["h2"]),
              prof_table,
              Paragraph("4. Cálculo (V = [X ; P])", ST["h2"]),
              _table(["Linha", "Normalizado", "Posições RS · RP · FMF", Paragraph(f"{DELTA}*", ST["th"]), Paragraph(DELTA, ST["th"])],
                     [[Paragraph(f"<b>{_esc(r.name)}</b>" + (" (perfil)" if r.kind == "profile" else ""),
                                 ST["td_red"] if r.kind == "profile" else ST["td"]),
                       " · ".join(fmt(v, 2) for v in r.normalized), f"{r.rank_rs} · {r.rank_rp} · {r.rank_fmf}",
                       r.delta_star, fmt(r.delta)] for r in out.rows],
                     [40 * mm, None, 38 * mm, 14 * mm, 16 * mm], red_rows=tuple(range(n, len(out.rows))))]
    method = (f"Alternativas e perfis formam V = [X ; P]. Os valores são normalizados por mín–máx com domínio fixo "
              f"(custo invertido uma vez). Três lentes ordenam as linhas: Sistema de Razão (soma ponderada), Ponto de "
              f"Referência (pior desvio ponderado ao ideal) e Forma Multiplicativa (produto ponderado). Em cada lente, M "
              f"marca quem fica à frente de quem e M² conta vitórias indiretas; μ soma M + M² "
              f"nas três lentes. {DELTA}* de uma alternativa soma a linha inteira de μ; o de um "
              f"perfil, só as colunas das alternativas. {DELTA} normaliza {DELTA}*. Sort-B: classe do primeiro perfil-limite "
              f"cujo {DELTA} a alternativa alcança. Sort-C: classe do perfil central de {DELTA} mais próximo.")
    if o.rule == "pairwise":
        method += (" Na extensão par a par, cada alternativa é comparada diretamente com cada perfil de referência, "
                   "sem depender das demais alternativas.")

    sec = 5
    if rob is not None:
        story.append(Paragraph(f"{sec}. Robustez", ST["h2"]))
        sec += 1
        if rob.reversal_skipped:
            story.append(Paragraph("Teste de reversão omitido acima de 150 alternativas.", ST["p"]))
        else:
            rev_rows = [
                ["Regra do artigo" if r.rule == "paper" else "Regra par a par (extensão)", r.scenarios, r.changes]
                for r in rob.reversal
            ]
            story.append(_table(["Regra", "Cenários", "Mudanças de classe"], rev_rows, [86 * mm, 38 * mm, None]))
            paper_rev = next((r for r in rob.reversal if r.rule == "paper"), None)
            if paper_rev and paper_rev.details:
                grouped: dict[str, list[str]] = {}
                for d in paper_rev.details:
                    grouped.setdefault(d.scenario, []).append(f"{d.alternative} (C{d.before + 1}→C{d.after + 1})")
                ex_lines = [f"{sc}: {', '.join(chs[:4])}" for sc, chs in list(grouped.items())[:5]]
                story.append(Spacer(1, 2 * mm))
                story.append(Paragraph("Exemplos na regra do artigo: " + _esc("; ".join(ex_lines)) + ".", ST["small"]))
        story.append(Paragraph("Sensibilidade ao deslocamento dos perfis", ST["h2"]))
        cls_w = (cw - 24 * mm) / max(1, k)
        sens_head = ["Desloc.", *[f"C{h + 1}" for h in range(k)]]
        sens_rows = []
        for s_step in rob.sensitivity:
            pct = f"{s_step.shift * 100:+.1f}%".replace(".", ",")
            is_base = abs(s_step.shift) < 1e-9
            lbl = Paragraph(f"<b>{pct}</b>", ST["td"]) if is_base else pct
            cnts = [Paragraph(f"<b>{c}</b>", ST["td"]) if is_base else c for c in s_step.class_counts]
            sens_rows.append([lbl, *cnts])
        story.append(_table(sens_head, sens_rows, [24 * mm, *([cls_w] * k)]))

    refs = ["Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework "
            "integrating criteria interactions, explanations, and preference disaggregation. <i>Computers &amp; Industrial "
            "Engineering</i>, 211, 111598. doi:10.1016/j.cie.2025.111598",
            "de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic "
            "profiles. <i>Computers &amp; Industrial Engineering</i>, 141, 106328.",
            "Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition "
            "economies. <i>Technological and Economic Development of Economy</i>, 16(1), 5–24."]
    story += [KeepTogether([Paragraph(f"{sec}. Método", ST["h2"]), Paragraph(method, ST["p"])]),
              Paragraph("Referências", ST["h2"]), *[Paragraph(r, ST["small"]) for r in refs],
              Paragraph("Equipe", ST["h2"]),
              Paragraph("Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena. CIN0192 · "
                        "Prof. Adiel Almeida Filho · CIn-UFPE.", ST["small"])]
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=24 * mm, bottomMargin=18 * mm,
                            title=f"Relatório MULTIMOORA-Sort · {p.name}", author="MULTIMOORA-Sort · CIn-UFPE")
    doc.build(story, canvasmaker=NumberedCanvas)
    return buf.getvalue()

"""PDF no modelo "Relatório completo", escolhido pela equipe (espelha a prévia do protótipo).

Embute DejaVu Sans (app/fonts, licença livre) para ter acentos, δ e μ em qualquer leitor de PDF,
sem depender das fontes instaladas no servidor.
"""
from __future__ import annotations

import io
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.fonts import addMapping
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (Flowable, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle)

from .schemas import ProblemIn, SolveOut

INK = colors.HexColor("#231F20")
RED = colors.HexColor("#DB1E2F")
GREY = colors.HexColor("#E0E1E0")
MUTED = colors.HexColor("#5F595A")
W, H = A4
M = 14 * mm
FONTS = Path(__file__).parent / "fonts"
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
}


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
        c.rect(M, H - 9.8 * mm, 4 * mm, 4 * mm, stroke=0, fill=1)
        c.setFillColor(colors.white); c.setFont(BOLD, 9); c.drawString(M + 7 * mm, H - 8.6 * mm, "CIn · UFPE")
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
            self.canv.drawString(x + 3 * mm, self.height - 5 * mm, f"C{h + 1} · {name}"[:30])
            self.canv.setFont(BOLD, 18); self.canv.drawString(x + 3 * mm, 3 * mm, str(self.counts[h]))


class DeltaRuler(Flowable):
    """Régua δ: alternativas como etiquetas empilhadas sem sobreposição; perfis como linhas vermelhas tracejadas."""

    def __init__(self, items: list[tuple[str, float]], cuts: list[tuple[str, float]], width: float):
        super().__init__()
        self.width, self.cuts = width, cuts
        fs, rows = 7.5, []
        from reportlab.pdfbase.pdfmetrics import stringWidth
        placed = []
        for name, d in sorted(items, key=lambda t: t[1]):
            w = stringWidth(name, REG, fs) + 5 * mm / 2 * 2
            x = d * width
            left = max(0, min(width - w, x - w / 2))
            r = 0
            while r < len(rows) and rows[r] > left - 1.5 * mm:
                r += 1
            if r == len(rows):
                rows.append(0)
            rows[r] = left + w
            placed.append((name, x, left, w, r))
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
            c.drawString(x + 1 * mm, axis - 7 * mm, f"{name} {fmt(d, 2)}")
        c.setDash()
        c.setStrokeColor(INK); c.setLineWidth(1.2); c.line(0, axis, self.width, axis)
        c.setFont(REG, 7.5)
        for name, x, left, w, r in self.placed:
            ty = top - (r + 1) * rowh
            c.setStrokeColor(INK); c.setLineWidth(0.5); c.line(x, ty, x, axis)
            c.setFillColor(colors.white); c.roundRect(left, ty, w, 4.6 * mm, 2.3 * mm, stroke=1, fill=1)
            c.setFillColor(INK); c.drawString(left + 2.5 * mm, ty + 1.4 * mm, name)
            c.setFillColor(RED); c.circle(x, axis, 1 * mm, stroke=0, fill=1)


def _table(head: list, body: list[list], widths: list[float] | None = None, red_rows: tuple[int, ...] = ()) -> Table:
    def cell(v, style):
        return v if isinstance(v, Flowable) else Paragraph(str(v), style)
    data = [[cell(h, ST["th"]) for h in head]] + [[cell(v, ST["td"]) for v in r] for r in body]
    t = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    style = [("LINEBELOW", (0, 0), (-1, 0), 0.9, INK), ("LINEBELOW", (0, 1), (-1, -1), 0.3, GREY),
             ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("TOPPADDING", (0, 0), (-1, -1), 3),
             ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 3)]
    for r in red_rows:
        style.append(("TEXTCOLOR", (0, r + 1), (-1, r + 1), RED))
    t.setStyle(TableStyle(style))
    return t


def build(p: ProblemIn, out: SolveOut, now: datetime | None = None) -> bytes:
    now = now or datetime.now(ZoneInfo("America/Recife"))
    o, k, n = p.options, len(p.classes), len(p.alternatives)
    cfg = (f"Sort-{o.variant} · regra {'par a par (extensão)' if o.rule == 'pairwise' else 'do artigo'} · "
           f"{DELTA} {'—' if o.rule == 'pairwise' else 'escala comum' if o.delta == 'common' else 'literal'}"
           + (f" · perfis {o.shift * 100:+.1f}%".replace(".", ",") if o.shift else ""))
    cw = W - 2 * M
    story = [Paragraph("Relatório de classificação multicritério", ST["title"]), Spacer(1, 2 * mm),
             Paragraph(f"{p.name} · {now:%d/%m/%Y} · {cfg}", ST["meta"]),
             Paragraph("1. Resumo", ST["h2"]),
             Paragraph(f"{n} alternativas avaliadas em {len(p.criteria)} critérios e classificadas em {k} classes pelo "
                       f"MULTIMOORA-Sort. {out.class_counts[0]} na melhor classe ({p.classes[0]}).", ST["p"]),
             Spacer(1, 3 * mm), ClassBoxes(p.classes, out.class_counts, cw),
             Paragraph(f"Régua de dominância {DELTA}", ST["h2"]),
             DeltaRuler([(a.name, a.delta) for a in out.alternatives],
                        [(r.name, d) for r, d in zip(out.profiles_used, out.profile_deltas)], cw),
             Paragraph("2. Resultado", ST["h2"])]
    head = ["#", "Alternativa", "y RS", "z RP", "u FMF", Paragraph(f"{DELTA}*", ST["th"]), Paragraph(DELTA, ST["th"]), "Classe"]
    body = []
    for q, i in enumerate(out.ranking):
        r, a = out.rows[i], out.alternatives[i]
        body.append([q + 1, f"<b>{r.name}</b>", fmt(r.y), fmt(r.z), fmt(r.u), r.delta_star, f"<b>{fmt(r.delta)}</b>",
                     f"C{a.class_index + 1} {a.class_name}"])
    story += [_table(head, body, [8 * mm, 42 * mm, 17 * mm, 17 * mm, 17 * mm, 13 * mm, 15 * mm, None]), PageBreak()]

    story += [Paragraph("3. Dados de entrada", ST["h2"]),
              _table(["Critério", "Sentido", "Peso", "Domínio"],
                     [[c.name, "Benefício" if c.type == "benefit" else "Custo", fmt(out.weights[j]),
                       f"{fmt_n(c.min)} – {fmt_n(c.max)}"] for j, c in enumerate(p.criteria)],
                     [80 * mm, 30 * mm, 25 * mm, None]),
              Paragraph("Perfis-limite" if o.variant == "B" else "Perfis centrais", ST["h2"]),
              _table(["Perfil", *[c.name for c in p.criteria], Paragraph(DELTA, ST["th"])],
                     [[f"<b>{r.name}</b>", *[fmt_n(v) for v in r.values], fmt(d)]
                      for r, d in zip(out.profiles_used, out.profile_deltas)]),
              Paragraph("4. Cálculo (V = [X ; P])", ST["h2"]),
              _table(["Linha", "Normalizado", "Posições RS · RP · FMF", Paragraph(f"{DELTA}*", ST["th"]), Paragraph(DELTA, ST["th"])],
                     [[f"<b>{r.name}</b>" + (" (perfil)" if r.kind == "profile" else ""),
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
    refs = ["Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework "
            "integrating criteria interactions, explanations, and preference disaggregation. <i>Computers &amp; Industrial "
            "Engineering</i>, 211, 111598. doi:10.1016/j.cie.2025.111598",
            "de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic "
            "profiles. <i>Computers &amp; Industrial Engineering</i>, 141, 106328.",
            "Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition "
            "economies. <i>Technological and Economic Development of Economy</i>, 16(1), 5–24."]
    story += [KeepTogether([Paragraph("5. Método", ST["h2"]), Paragraph(method, ST["p"])]),
              Paragraph("Referências", ST["h2"]), *[Paragraph(r, ST["small"]) for r in refs],
              Paragraph("Equipe", ST["h2"]),
              Paragraph("Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena. CIN0192 · "
                        "Prof. Adiel Almeida Filho · CIn-UFPE.", ST["small"])]
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=24 * mm, bottomMargin=18 * mm,
                            title=f"Relatório MULTIMOORA-Sort · {p.name}", author="MULTIMOORA-Sort · CIn-UFPE")
    doc.build(story, canvasmaker=NumberedCanvas)
    return buf.getvalue()

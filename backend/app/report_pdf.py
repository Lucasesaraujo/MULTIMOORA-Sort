"""PDF no modelo "Relatório completo", com tipografia Montserrat + Bitter e gráficos vetoriais.

Embute Montserrat, Bitter e DejaVu Sans (app/fonts, licenças livres) para garantir
fidelidade visual com a aplicação web e suporte completo a acentos e símbolos (δ, μ).
"""
from __future__ import annotations

import io
import re
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape as _xml_escape
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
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
PANEL = colors.HexColor("#F5F4F4")
ZEBRA = colors.HexColor("#FAFAFA")
MUTED = colors.HexColor("#5F595A")

W, H = A4
M = 15 * mm
FONTS = Path(__file__).parent / "fonts"
LOGO_H = Path(__file__).parent / "assets" / "cin-horizontal-branca.png"

pdfmetrics.registerFont(TTFont("Montserrat", str(FONTS / "Montserrat-Regular.ttf")))
pdfmetrics.registerFont(TTFont("Montserrat-Bold", str(FONTS / "Montserrat-Bold.ttf")))
pdfmetrics.registerFont(TTFont("Montserrat-Italic", str(FONTS / "Montserrat-Italic.ttf")))
pdfmetrics.registerFont(TTFont("Bitter-Bold", str(FONTS / "Bitter-Bold.ttf")))
pdfmetrics.registerFont(TTFont("DejaVu", str(FONTS / "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(FONTS / "DejaVuSans-Bold.ttf")))
for bold, italic, face in (
    (0, 0, "Montserrat"),
    (1, 0, "Montserrat-Bold"),
    (0, 1, "Montserrat-Italic"),
    (1, 1, "Montserrat-Bold"),
):
    addMapping("Montserrat", bold, italic, face)
for bold, italic, face in ((0, 0, "DejaVu"), (1, 0, "DejaVu-Bold"), (0, 1, "DejaVu"), (1, 1, "DejaVu-Bold")):
    addMapping("DejaVu", bold, italic, face)

REG, BOLD, SERIF = "Montserrat", "Montserrat-Bold", "Bitter-Bold"
SYM, SYM_BOLD = "DejaVu", "DejaVu-Bold"
DELTA = "δ"
_SYM_RE = re.compile(r"([δμ→≥≤≠−]+)")

ST = {
    "kicker": ParagraphStyle("kicker", fontName=BOLD, fontSize=7.5, leading=10, textColor=RED, spaceAfter=2),
    "title": ParagraphStyle("title", fontName=BOLD, fontSize=18, leading=22, textColor=INK),
    "meta": ParagraphStyle("meta", fontName=REG, fontSize=8, leading=11, textColor=MUTED),
    "p": ParagraphStyle("p", fontName=REG, fontSize=8.8, leading=12.5, textColor=INK),
    "small": ParagraphStyle("small", fontName=REG, fontSize=7.8, leading=11, textColor=MUTED, spaceAfter=3),
    "ref": ParagraphStyle("ref", fontName=REG, fontSize=8, leading=11.5, textColor=INK, spaceAfter=4),
    "th": ParagraphStyle("th", fontName=BOLD, fontSize=7.5, leading=10, textColor=MUTED),
    "th_r": ParagraphStyle("th_r", fontName=BOLD, fontSize=7.5, leading=10, textColor=MUTED, alignment=TA_RIGHT),
    "td": ParagraphStyle("td", fontName=REG, fontSize=8.2, leading=10.5, textColor=INK),
    "td_r": ParagraphStyle("td_r", fontName=REG, fontSize=8.2, leading=10.5, textColor=INK, alignment=TA_RIGHT),
    "td_red": ParagraphStyle("td_red", fontName=REG, fontSize=8.2, leading=10.5, textColor=RED),
    "td_red_r": ParagraphStyle("td_red_r", fontName=REG, fontSize=8.2, leading=10.5, textColor=RED, alignment=TA_RIGHT),
}


def _esc(v: object) -> str:
    return _xml_escape(str(v))


def _rich(v: object, bold: bool = False) -> str:
    """Escapa XML e aplica fallback de fonte DejaVu apenas nos símbolos matemáticos/gregos."""
    s = _esc(v)
    f = SYM_BOLD if bold else SYM
    return _SYM_RE.sub(lambda m: f'<font name="{f}">{m.group(1)}</font>', s)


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


def tint_white(col: colors.Color, alpha: float) -> colors.Color:
    return colors.Color(1 - alpha * (1 - col.red), 1 - alpha * (1 - col.green), 1 - alpha * (1 - col.blue))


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
        c.setFillColor(colors.HexColor("#BDB8B9")); c.setFont(REG, 8.5)
        c.drawRightString(W - M, H - 8.6 * mm, "CIN0192 · Sistemas de Apoio à Decisão")
        c.setStrokeColor(GREY); c.setLineWidth(0.6); c.line(M, 13.5 * mm, W - M, 13.5 * mm)
        c.setFillColor(colors.HexColor("#787273")); c.setFont(REG, 7.2)
        c.drawString(M, 9.2 * mm, "MULTIMOORA-Sort · Guria, Dutta, Guha e Martínez (2026)")
        c.drawRightString(W - M, 9.2 * mm, f"Página {self._pageNumber} de {total}")


class SectionHeader(Flowable):
    """Título de seção numerado com destaque em vermelho e fio divisório."""

    def __init__(self, num: str | None, title: str, width: float):
        super().__init__()
        self.num, self.title, self.width = num, title, width
        self.height = 9.5 * mm
        self.spaceBefore = 5
        self.spaceAfter = 4
        self.keepWithNext = True

    def draw(self):
        c = self.canv
        y = 3.2 * mm
        x = 0.0
        if self.num:
            c.setFillColor(RED); c.setFont(BOLD, 11)
            prefix = f"{self.num}. "
            c.drawString(x, y, prefix)
            x += stringWidth(prefix, BOLD, 11)
        c.setFillColor(INK); c.setFont(BOLD, 11)
        c.drawString(x, y, self.title)
        c.setStrokeColor(GREY); c.setLineWidth(0.7); c.line(0, 0.8 * mm, self.width, 0.8 * mm)


class ClassBoxes(Flowable):
    def __init__(self, classes: list[str], counts: list[int], width: float):
        super().__init__()
        self.classes, self.counts, self.width, self.height = classes, counts, width, 19 * mm
        self.total = max(1, sum(counts))

    def draw(self):
        k, gap = len(self.classes), 3 * mm
        w = (self.width - gap * (k - 1)) / k
        for h, name in enumerate(self.classes):
            bg, fg = class_rgb(h, k)
            x = h * (w + gap)
            self.canv.setFillColor(bg); self.canv.roundRect(x, 0, w, self.height, 2.5 * mm, stroke=0, fill=1)
            self.canv.setFillColor(fg); self.canv.setFont(BOLD, 7.2)
            lbl = _fit_text(f"C{h + 1} · {name}", BOLD, 7.2, max(4 * mm, w - 6 * mm))
            self.canv.drawString(x + 3 * mm, self.height - 5.2 * mm, lbl)
            self.canv.setFont(SERIF, 20); self.canv.drawString(x + 3 * mm, 3.2 * mm, str(self.counts[h]))
            pct = f"{round(self.counts[h] / self.total * 100)}%"
            self.canv.setFont(REG, 7.2)
            self.canv.drawRightString(x + w - 3 * mm, 3.6 * mm, pct)


class ClassPill(Flowable):
    """Badge colorido C1..Ck + nome da classe para a tabela de Resultado."""

    def __init__(self, h: int, k: int, name: str, paper_h: int | None = None, width: float = 34 * mm):
        super().__init__()
        self.h, self.k, self.name, self.paper_h, self.width = h, k, name, paper_h, width
        self.height = 5.2 * mm

    def wrap(self, availWidth, availHeight):
        if availWidth > 0:
            self.width = availWidth
        return self.width, self.height

    def draw(self):
        c = self.canv
        bg, fg = class_rgb(self.h, self.k)
        tag = f"C{self.h + 1}"
        pw = stringWidth(tag, BOLD, 6.8) + 4.4 * mm
        c.setFillColor(bg); c.roundRect(0, 0.5 * mm, pw, 4.2 * mm, 2.1 * mm, stroke=0, fill=1)
        c.setFillColor(fg); c.setFont(BOLD, 6.8)
        c.drawCentredString(pw / 2, 1.7 * mm, tag)
        tx = pw + 2 * mm
        rem = max(4 * mm, self.width - tx)
        suffix = f" (art. C{self.paper_h + 1})" if self.paper_h is not None else ""
        if suffix:
            sw = stringWidth(suffix, BOLD, 6.8)
            nm = _fit_text(self.name, REG, 7.8, max(4 * mm, rem - sw))
            c.setFillColor(INK); c.setFont(REG, 7.8); c.drawString(tx, 1.5 * mm, nm)
            c.setFillColor(RED); c.setFont(BOLD, 6.8); c.drawString(tx + stringWidth(nm, REG, 7.8), 1.6 * mm, suffix)
        else:
            nm = _fit_text(self.name, REG, 7.8, rem)
            c.setFillColor(INK); c.setFont(REG, 7.8); c.drawString(tx, 1.5 * mm, nm)


class DeltaRuler(Flowable):
    """Régua δ com zonas de classe, graduação 0..1, cortes de perfil e etiquetas empilhadas."""

    MAX_ROWS = 16

    def __init__(self, items: list[tuple[str, float]], cuts: list[tuple[str, float]],
                 zones: list[tuple[float, float, int]], k: int, width: float):
        super().__init__()
        self.width, self.cuts, self.items, self.zones, self.k = width, cuts, items, zones, k
        fs, rows = 7.2, []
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
            self.height = 30 * mm
        else:
            self.placed, self.nrows = placed, max(1, len(rows))
            self.height = self.nrows * 6 * mm + 18 * mm

    def draw(self):
        c, rowh = self.canv, 6 * mm
        axis = 12 * mm
        top = self.height
        # Zonas coloridas sutis atrás dos cortes
        for lo, hi, h in self.zones:
            if hi <= lo:
                continue
            bg, _ = class_rgb(h, self.k)
            c.setFillColor(tint_white(bg, 0.14))
            zx, zw = lo * self.width, (hi - lo) * self.width
            c.rect(zx, axis, zw, top - axis, stroke=0, fill=1)
            if zw >= 10 * mm:
                c.setFillColor(MUTED); c.setFont(BOLD, 6.5)
                c.drawString(zx + 1.5 * mm, axis + 1.5 * mm, f"C{h + 1}")
        # Marcações do eixo 0 .. 1
        c.setFont(REG, 6.5); c.setFillColor(MUTED); c.setStrokeColor(GREY); c.setLineWidth(0.6)
        for t in (0.0, 0.25, 0.5, 0.75, 1.0):
            tx = t * self.width
            c.line(tx, axis - 1.6 * mm, tx, axis)
            lbl_t = "0" if t == 0 else "1" if t == 1 else str(t).replace(".", ",")
            if t == 0:
                c.drawString(tx, axis - 4.4 * mm, lbl_t)
            elif t == 1:
                c.drawRightString(tx, axis - 4.4 * mm, lbl_t)
            else:
                c.drawCentredString(tx, axis - 4.4 * mm, lbl_t)
        # Cortes dos perfis
        c.setDash(2.5, 2); c.setStrokeColor(RED); c.setLineWidth(0.9)
        c.setFillColor(RED); c.setFont(BOLD, 7.2)
        for name, d in self.cuts:
            x = d * self.width
            c.line(x, axis - 6 * mm, x, top)
            lbl = f"{name} · {fmt(d, 2)}"
            if x + stringWidth(lbl, BOLD, 7.2) + 1.5 * mm > self.width:
                c.drawRightString(x - 1.5 * mm, axis - 9.2 * mm, lbl)
            else:
                c.drawString(x + 1.5 * mm, axis - 9.2 * mm, lbl)
        c.setDash()
        c.setStrokeColor(INK); c.setLineWidth(1.3); c.line(0, axis, self.width, axis)
        if self.overflow:
            c.setFillColor(MUTED); c.setFont(REG, 7.8)
            c.drawString(0, top - 5 * mm,
                         f"Etiquetas omitidas na régua ({len(self.items)} alternativas); consulte o ranking abaixo.")
            c.setFillColor(RED)
            for _, d in self.items:
                c.circle(d * self.width, axis, 0.9 * mm, stroke=0, fill=1)
            return
        c.setFont(REG, 7.2)
        for name, x, left, w, r in self.placed:
            ty = top - (r + 1) * rowh
            c.setStrokeColor(INK); c.setLineWidth(0.5); c.line(x, ty, x, axis)
            c.setFillColor(colors.white); c.roundRect(left, ty, w, 4.6 * mm, 2.3 * mm, stroke=1, fill=1)
            c.setFillColor(INK); c.drawString(left + 2.5 * mm, ty + 1.3 * mm, name)
            c.setFillColor(RED); c.circle(x, axis, 1 * mm, stroke=0, fill=1)


class KpiCards(Flowable):
    """Dois cards de destaque para o teste de reversão na seção Robustez."""

    def __init__(self, left_val: str, left_lbl: str, right_val: str, right_lbl: str, width: float):
        super().__init__()
        self.lv, self.ll, self.rv, self.rl, self.width = left_val, left_lbl, right_val, right_lbl, width
        self.height = 20 * mm

    def draw(self):
        c = self.canv
        gap = 4 * mm
        cw = (self.width - gap) / 2
        for idx, (val, lbl, hot) in enumerate(((self.lv, self.ll, True), (self.rv, self.rl, False))):
            x = idx * (cw + gap)
            c.setFillColor(PANEL); c.roundRect(x, 0, cw, self.height, 2.5 * mm, stroke=0, fill=1)
            if hot:
                c.setFillColor(RED); c.rect(x, 2 * mm, 1.1 * mm, self.height - 4 * mm, stroke=0, fill=1)
            c.setFillColor(RED if hot else INK); c.setFont(SERIF, 22)
            c.drawString(x + 4.5 * mm, self.height - 10 * mm, val)
            c.setFillColor(MUTED); c.setFont(REG, 7.5)
            c.drawString(x + 4.5 * mm, 3.2 * mm, _fit_text(lbl, REG, 7.5, cw - 8 * mm))


class SensitivityChart(Flowable):
    """Gráfico vetorial de barras horizontais empilhadas para deslocamento de perfis."""

    def __init__(self, steps: list[tuple[float, list[int]]], classes: list[str], total: int, width: float):
        super().__init__()
        self.steps, self.classes, self.total, self.width = steps, classes, max(1, total), width
        self.row_h = 6.2 * mm
        self.height = len(steps) * self.row_h + 7 * mm

    def draw(self):
        c = self.canv
        k = len(self.classes)
        lbl_w = 14 * mm
        bar_w = self.width - lbl_w
        y = self.height - self.row_h
        for shift, counts in self.steps:
            pct = f"{shift * 100:+.1f}%".replace(".", ",")
            is_base = abs(shift) < 1e-9
            c.setFillColor(RED if is_base else MUTED)
            c.setFont(BOLD if is_base else REG, 7.3)
            c.drawRightString(lbl_w - 2.5 * mm, y + 1.8 * mm, pct)
            bx = lbl_w
            bar_h = 4.4 * mm
            by = y + 0.9 * mm
            c.setFillColor(GREY); c.roundRect(bx, by, bar_w, bar_h, 1.2 * mm, stroke=0, fill=1)
            cur_x = bx
            for h in range(k - 1, -1, -1):
                cnt = counts[h] if h < len(counts) else 0
                if not cnt:
                    continue
                seg_w = bar_w * (cnt / self.total)
                bg, fg = class_rgb(h, k)
                c.setFillColor(bg); c.rect(cur_x, by, seg_w, bar_h, stroke=0, fill=1)
                if seg_w >= 11 * mm:
                    c.setFillColor(fg); c.setFont(BOLD, 6.5)
                    c.drawCentredString(cur_x + seg_w / 2, by + 1.3 * mm, f"C{h + 1} · {cnt}")
                cur_x += seg_w
            y -= self.row_h
        # Legenda abaixo das barras
        lx = lbl_w
        c.setFont(REG, 6.8)
        for h, name in enumerate(self.classes):
            bg, _ = class_rgb(h, k)
            c.setFillColor(bg); c.roundRect(lx, 1.2 * mm, 2.8 * mm, 2.8 * mm, 0.6 * mm, stroke=0, fill=1)
            txt = f"C{h + 1} · {_fit_text(name, REG, 6.8, 22 * mm)}"
            c.setFillColor(MUTED); c.drawString(lx + 4 * mm, 1.5 * mm, txt)
            lx += stringWidth(txt, REG, 6.8) + 7 * mm
            if lx > self.width - 15 * mm:
                break


def _table(head: list, body: list[list], widths: list[float] | None = None,
           right_cols: tuple[int, ...] = (), red_rows: tuple[int, ...] = ()) -> Table:
    rcols, rrows = set(right_cols), set(red_rows)

    def cell(v, c_idx: int, is_head: bool, is_red: bool):
        if isinstance(v, Flowable):
            return v
        if is_head:
            st = ST["th_r"] if c_idx in rcols else ST["th"]
            return Paragraph(_rich(v, bold=True), st)
        if is_red:
            st = ST["td_red_r"] if c_idx in rcols else ST["td_red"]
        else:
            st = ST["td_r"] if c_idx in rcols else ST["td"]
        return Paragraph(_rich(v), st)

    data = [[cell(h, j, True, False) for j, h in enumerate(head)]] + [
        [cell(v, j, False, r_idx in rrows) for j, v in enumerate(r)]
        for r_idx, r in enumerate(body)
    ]
    t = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), PANEL),
        ("LINEABOVE", (0, 0), (-1, 0), 0.6, GREY),
        ("LINEBELOW", (0, 0), (-1, 0), 1.0, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.35, GREY),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]
    for r_idx in range(len(body)):
        if r_idx % 2 == 1:
            style.append(("BACKGROUND", (0, r_idx + 1), (-1, r_idx + 1), ZEBRA))
    t.setStyle(TableStyle(style))
    return t


def _zones(dp: list[float], variant: str, k: int) -> list[tuple[float, float, int]]:
    if variant == "B":
        cv = [1.0, *dp, 0.0]
        return [(max(0.0, min(cv[h + 1], cv[h])), cv[h], h) for h in range(k)]
    ordered = sorted(((v, h) for h, v in enumerate(dp)), key=lambda t: -t[0])
    out = [(0.0, 1.0, 0)] * k
    for idx, (val, h) in enumerate(ordered):
        lo = 0.0 if idx == len(ordered) - 1 else (val + ordered[idx + 1][0]) / 2
        hi = 1.0 if idx == 0 else (val + ordered[idx - 1][0]) / 2
        out[h] = (lo, hi, h)
    return out


def build(p: ProblemIn, out: SolveOut, now: datetime | None = None, rob: RobustnessOut | None = None) -> bytes:
    now = now or datetime.now(ZoneInfo("America/Recife"))
    o, k, n = p.options, len(p.classes), len(p.alternatives)
    cfg = (f"Sort-{o.variant} · regra {'par a par (extensão)' if o.rule == 'pairwise' else 'do artigo'} · "
           f"{DELTA} {'—' if o.rule == 'pairwise' else 'escala comum' if o.delta == 'common' else 'literal'}"
           + (f" · perfis {o.shift * 100:+.1f}%".replace(".", ",") if o.shift else ""))
    cw = W - 2 * M
    best = out.class_counts[0]
    best_verb = "alternativa ficou" if best == 1 else "alternativas ficaram"

    summary_box = Table(
        [[Paragraph(
            f"<b>{_rich(p.name, bold=True)}</b> — {n} alternativas avaliadas em {len(p.criteria)} critérios e "
            f"classificadas em {k} classes pelo MULTIMOORA-Sort. <b>{best}</b> {best_verb} na melhor classe "
            f"(<b>{_rich(p.classes[0], bold=True)}</b>).",
            ST["p"],
        )]],
        colWidths=[cw],
    )
    summary_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PANEL),
        ("LINEBEFORE", (0, 0), (0, -1), 2.5, RED),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))

    story = [
        Paragraph("RELATÓRIO DE CLASSIFICAÇÃO MULTICRITÉRIO", ST["kicker"]),
        Paragraph(_rich(p.name, bold=True), ST["title"]),
        Spacer(1, 1.5 * mm),
        Paragraph(_rich(f"Gerado em {now:%d/%m/%Y} · {cfg}"), ST["meta"]),
        Spacer(1, 3.5 * mm),
        summary_box,
        KeepTogether([
            SectionHeader("1", "Resumo por classe", cw),
            ClassBoxes(p.classes, out.class_counts, cw),
        ]),
        KeepTogether([
            SectionHeader(None, f"Régua de dominância {DELTA}", cw),
            DeltaRuler(
                [(a.name, a.delta) for a in out.alternatives],
                [(r.name, d) for r, d in zip(out.profiles_used, out.profile_deltas)],
                _zones(out.profile_deltas, o.variant, k),
                k,
                cw,
            ),
        ]),
    ]

    head = ["#", "Alternativa", "y RS", "z RP", "u FMF", f"{DELTA}*", DELTA, "Classe"]
    body = []
    for q, i in enumerate(out.ranking):
        r, a = out.rows[i], out.alternatives[i]
        paper_diff = a.class_index_paper if (o.rule == "pairwise" and a.class_index != a.class_index_paper) else None
        body.append([
            q + 1,
            Paragraph(f"<b>{_rich(r.name, bold=True)}</b>", ST["td"]),
            fmt(r.y),
            fmt(r.z),
            fmt(r.u),
            r.delta_star,
            Paragraph(f"<b>{fmt(r.delta)}</b>", ST["td_r"]),
            ClassPill(a.class_index, k, a.class_name, paper_h=paper_diff),
        ])
    story.append(SectionHeader("2", "Resultado e ranking", cw))
    story.append(_table(head, body, [8 * mm, 38 * mm, 15 * mm, 15 * mm, 15 * mm, 11 * mm, 14 * mm, None],
                        right_cols=(0, 2, 3, 4, 5, 6)))
    story.append(PageBreak())

    if len(p.criteria) <= 8:
        crit_w = (cw - 36 * mm) / max(1, len(p.criteria))
        prof_table = _table(
            ["Perfil", *[c.name for c in p.criteria], DELTA],
            [[Paragraph(f"<b>{_rich(r.name, bold=True)}</b>", ST["td"]), *[fmt_n(v) for v in r.values], fmt(d)]
             for r, d in zip(out.profiles_used, out.profile_deltas)],
            [18 * mm, *([crit_w] * len(p.criteria)), 18 * mm],
            right_cols=tuple(range(1, len(p.criteria) + 2)),
        )
    else:
        prof_w = (cw - 48 * mm) / max(1, len(out.profiles_used))
        prof_rows = [
            [c.name, *[fmt_n(r.values[j]) for r in out.profiles_used]]
            for j, c in enumerate(p.criteria)
        ] + [[DELTA, *[fmt(d) for d in out.profile_deltas]]]
        prof_table = _table(
            ["Critério", *[r.name for r in out.profiles_used]],
            prof_rows,
            [48 * mm, *([prof_w] * len(out.profiles_used))],
            right_cols=tuple(range(1, len(out.profiles_used) + 1)),
        )

    story += [
        SectionHeader("3", "Dados de entrada", cw),
        _table(["Critério", "Sentido", "Peso", "Domínio"],
               [[c.name, "Benefício" if c.type == "benefit" else "Custo", fmt(out.weights[j]),
                 f"{fmt_n(c.min)} – {fmt_n(c.max)}"] for j, c in enumerate(p.criteria)],
               [78 * mm, 30 * mm, 24 * mm, None], right_cols=(2, 3)),
        SectionHeader(None, "Perfis-limite" if o.variant == "B" else "Perfis centrais", cw),
        prof_table,
        SectionHeader("4", "Cálculo (V = [X ; P])", cw),
        _table(["Linha", "Normalizado", "Posições RS · RP · FMF", f"{DELTA}*", DELTA],
               [[Paragraph(f"<b>{_rich(r.name, bold=True)}</b>" + (" (perfil)" if r.kind == "profile" else ""),
                           ST["td_red"] if r.kind == "profile" else ST["td"]),
                 " · ".join(fmt(v, 2) for v in r.normalized), f"{r.rank_rs} · {r.rank_rp} · {r.rank_fmf}",
                 r.delta_star, fmt(r.delta)] for r in out.rows],
               [38 * mm, None, 38 * mm, 13 * mm, 15 * mm],
               right_cols=(2, 3, 4), red_rows=tuple(range(n, len(out.rows)))),
    ]

    method = (f"Alternativas e perfis formam V = [X ; P]. Os valores são normalizados por mín–máx com domínio fixo "
              f"(custo invertido uma única vez). Três lentes ordenam as linhas: Sistema de Razão (soma ponderada), Ponto de "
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
        rob_head = SectionHeader(str(sec), "Robustez e sensibilidade", cw)
        sec += 1
        if rob.reversal_skipped:
            story.append(KeepTogether([
                rob_head,
                Paragraph("Teste de reversão omitido acima de 150 alternativas.", ST["p"]),
            ]))
        else:
            paper_rev = next((r for r in rob.reversal if r.rule == "paper"), None)
            pair_rev = next((r for r in rob.reversal if r.rule == "pairwise"), None)
            p_chg = str(paper_rev.changes if paper_rev else 0)
            p_sc = paper_rev.scenarios if paper_rev else 0
            pw_chg = str(pair_rev.changes if pair_rev else 0)
            pw_sc = pair_rev.scenarios if pair_rev else 0
            story.append(KeepTogether([
                rob_head,
                KpiCards(p_chg, f"mudanças · regra do artigo ({p_sc} cenários)",
                         pw_chg, f"mudanças · regra par a par ({pw_sc} cenários)", cw),
            ]))
            if paper_rev and paper_rev.details:
                grouped: dict[str, list[str]] = {}
                for d in paper_rev.details:
                    grouped.setdefault(d.scenario, []).append(f"{d.alternative} (C{d.before + 1}→C{d.after + 1})")
                ex_lines = [f"{sc}: {', '.join(chs[:4])}" for sc, chs in list(grouped.items())[:5]]
                story.append(Spacer(1, 2 * mm))
                story.append(Paragraph(_rich("Exemplos na regra do artigo: " + "; ".join(ex_lines) + "."), ST["small"]))
        story.append(KeepTogether([
            SectionHeader(None, "Sensibilidade ao deslocamento dos perfis", cw),
            SensitivityChart([(s.shift, s.class_counts) for s in rob.sensitivity], p.classes, n, cw),
        ]))

    refs = [
        "Guria, S.; Dutta, B.; Guha, D.; Martínez, L. (2026). MULTIMOORA-Sort: A multi-criteria sorting framework "
        "integrating criteria interactions, explanations, and preference disaggregation. <i>Computers &amp; Industrial "
        "Engineering</i>, 211, 111598. doi:10.1016/j.cie.2025.111598",
        "de Lima Silva, D. F.; de Almeida Filho, A. T. (2020). Sorting with TOPSIS through boundary and characteristic "
        "profiles. <i>Computers &amp; Industrial Engineering</i>, 141, 106328.",
        "Brauers, W. K. M.; Zavadskas, E. K. (2010). Project management by MULTIMOORA as an instrument for transition "
        "economies. <i>Technological and Economic Development of Economy</i>, 16(1), 5–24.",
    ]
    story += [
        KeepTogether([SectionHeader(str(sec), "Método", cw), Paragraph(_rich(method), ST["p"])]),
        KeepTogether([
            SectionHeader(None, "Referências", cw),
            *[Paragraph(_rich(r), ST["ref"]) for r in refs],
        ]),
        KeepTogether([
            SectionHeader(None, "Equipe", cw),
            Paragraph("Felipe Berardo · Gabriel Menezes · Lucas Francisco · Vinícius Pena. CIN0192 · "
                      "Prof. Adiel Almeida Filho · CIn-UFPE.", ST["small"]),
        ]),
    ]
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=23 * mm, bottomMargin=18 * mm,
                            title=f"Relatório MULTIMOORA-Sort · {p.name}", author="MULTIMOORA-Sort · CIn-UFPE")
    doc.build(story, canvasmaker=NumberedCanvas)
    return buf.getvalue()

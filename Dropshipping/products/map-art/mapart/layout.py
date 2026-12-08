"""Poster style (brand kit), composition and typography (Pillow).

The visual rules come from brands/swiss-map-art-pod/poster-palettes.json (the brand
kit): palettes, line weights in mm per size, margins, title block, fonts, number
formats and credit wording. If that file is missing, presets/poster-style.default.json
(same schema, neutral) is used instead.

Positions are millimetres from the top-left corner of the trimmed poster; the canvas
adds the bleed on every side. Layout and type sizes are fractions of the short side S.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent.parent  # Dropshipping/
BRAND_DIR = REPO / "brands" / "swiss-map-art-pod"
BRAND_STYLE = BRAND_DIR / "poster-palettes.json"
DEFAULT_STYLE = ROOT / "presets" / "poster-style.default.json"

FONT_SOURCES = {  # pinned OFL fallback fonts from github.com/google/fonts (commit 1179807)
    name: "https://raw.githubusercontent.com/google/fonts/1179807583d55291a13604e30b6affd988d08bb4/" + path
    for name, path in {
        "jost__Jost[wght].ttf": "ofl/jost/Jost%5Bwght%5D.ttf",
        "jost__OFL.txt": "ofl/jost/OFL.txt",
        "ibmplexmono__IBMPlexMono-Regular.ttf": "ofl/ibmplexmono/IBMPlexMono-Regular.ttf",
        "ibmplexmono__IBMPlexMono-Light.ttf": "ofl/ibmplexmono/IBMPlexMono-Light.ttf",
        "ibmplexmono__OFL.txt": "ofl/ibmplexmono/OFL.txt",
    }.items()
}


# --------------------------------------------------------------------------
# style (brand kit)
# --------------------------------------------------------------------------
class Style:
    def __init__(self, path: Path | None = None):
        if path is None:
            path = BRAND_STYLE if BRAND_STYLE.exists() else DEFAULT_STYLE
        self.path = path
        self.base = path.parent
        self.raw = json.loads(path.read_text(encoding="utf-8"))
        self.brand = self.raw.get("brand", "")
        self.palettes = {p["id"]: p for p in self.raw["palettes"]}
        self.default_palette = next((p["id"] for p in self.raw["palettes"] if p.get("default")),
                                    self.raw["palettes"][0]["id"])
        self.typo = self.raw["typography"]
        self.layout = self.raw.get("layout", {})
        self.lines_raw = self.raw["lines"]

    @property
    def origin(self) -> str:
        return str(self.path.relative_to(REPO)).replace("\\", "/")

    def font_path(self, role: str) -> Path:
        f = self.typo[role]["font_file"]
        for cand in (self.base / f, ROOT / "cache" / "fonts" / Path(f).name):
            if cand.exists():
                return cand
        raise FileNotFoundError(f"font {f!r} not found; run: python generate.py fetch-fonts")

    def font_spec(self, role: str):
        return (str(self.font_path(role)), self.typo[role].get("weight"))

    def lines(self, size: str, palette: dict) -> dict:
        lr = self.lines_raw
        boost = 0.03 if palette.get("ink_coverage") == "full" else 0.0  # light lines on dark paper lose weight
        return {
            "minor": lr["contour_minor_mm"][size] + boost,
            "index": lr["contour_index_mm"][size] + boost,
            "index_every": lr.get("index_every", 5),
            "shore": lr["shoreline_mm"][size],
            "depth": lr["depth_contour_mm"][size] + boost,
            "neat": lr["neatline_mm"][size],
            "min_gap": lr.get("min_gap_between_lines_mm", 0.6),
            "boost_mm": boost,
        }

    def flat_palette(self, pid: str) -> dict:
        """Brand palette -> flat dict used by the renderer."""
        bp = self.palettes[pid]
        rel = bp.get("relief", {})
        txt = bp.get("text", {})
        ramp = bp.get("depth_ramp") or ["#E3ECF2", "#132F48"]
        n = len(ramp)
        return {
            "id": pid,
            "paper": bp["paper"]["color"],
            "paper_screen": bp["paper"].get("screen_preview", bp["paper"]["color"]),
            "ink_coverage": bp["paper"].get("ink_coverage", "none"),
            "ink": bp["ink"],
            "contour": bp.get("contour_minor") or bp["ink"],
            "contour_index": bp.get("contour_index") or bp["ink"],
            "elevation_ramp": bp.get("elevation_ramp"),
            "shore": bp.get("shoreline", bp["ink"]),
            "water": bp.get("water", "#DCE7EE"),
            "depth": [[i / (n - 1), c] for i, c in enumerate(ramp)],
            "isobath": bp.get("depth_contour", {}).get("color", "#FFFFFF"),
            "isobath_alpha": bp.get("depth_contour", {}).get("opacity", 0.55),
            "relief_light": rel.get("highlight", "#FFFFFF"),
            "relief_shadow": rel.get("shadow", bp["ink"]),
            "shadow_opacity": rel.get("shadow_opacity", 0.55),
            "light_az": rel.get("light_azimuth_deg", 315),
            "light_alt": rel.get("light_altitude_deg", 40),
            "title": txt.get("title", bp["ink"]),
            "secondary": txt.get("secondary", bp["ink"]),
            "credit": txt.get("credit", bp["ink"]),
            "accent": bp.get("accent", "#C8502A"),
            "print_risk": bp.get("print_risk"),
        }


_font_cache: dict = {}


def load_font(spec, size_px: float) -> ImageFont.FreeTypeFont:
    path, weight = spec
    key = (path, weight, round(size_px, 2))
    if key not in _font_cache:
        f = ImageFont.truetype(path, size=max(1, int(round(size_px))))
        if weight is not None:
            try:
                f.set_variation_by_axes([weight])
            except OSError:
                pass  # static font
        _font_cache[key] = f
    return _font_cache[key]


# --------------------------------------------------------------------------
# canvas
# --------------------------------------------------------------------------
@dataclass
class Poster:
    trim_w_mm: float
    trim_h_mm: float
    bleed_mm: float
    dpi: int
    paper: str

    def __post_init__(self):
        self.ppm = self.dpi / 25.4
        self.W = int(round((self.trim_w_mm + 2 * self.bleed_mm) * self.ppm))
        self.H = int(round((self.trim_h_mm + 2 * self.bleed_mm) * self.ppm))
        self.img = Image.new("RGB", (self.W, self.H), self.paper)
        self.draw = ImageDraw.Draw(self.img)
        self.S = min(self.trim_w_mm, self.trim_h_mm)

    def px(self, mm: float) -> float:
        return mm * self.ppm

    def X(self, mm: float) -> float:
        return (mm + self.bleed_mm) * self.ppm

    def Y(self, mm: float) -> float:
        return (mm + self.bleed_mm) * self.ppm

    def paste_map(self, img: Image.Image, x_mm: float, y_mm: float):
        self.img.paste(img, (int(round(self.X(x_mm))), int(round(self.Y(y_mm)))))

    def rect(self, x_mm, y_mm, w_mm, h_mm, color, width_mm):
        """Neatline drawn just outside the map field edge."""
        w = max(1, int(round(self.px(width_mm))))
        x0, y0 = round(self.X(x_mm)), round(self.Y(y_mm))
        x1, y1 = round(self.X(x_mm + w_mm)), round(self.Y(y_mm + h_mm))
        self.draw.rectangle([x0 - w, y0 - w, x1 + w - 1, y1 + w - 1], outline=color, width=w)

    def dot(self, x_px, y_px, diameter_mm, color):
        """Anti-aliased filled circle (the brand's single 'Fixpunkt')."""
        s = 4
        d = self.px(diameter_mm)
        size = int(d * s) + 4
        layer = Image.new("L", (size, size), 0)
        ImageDraw.Draw(layer).ellipse([2, 2, size - 2, size - 2], fill=255)
        layer = layer.resize((max(1, size // s), max(1, size // s)), Image.Resampling.LANCZOS)
        self.img.paste(Image.new("RGB", layer.size, color),
                       (int(round(x_px - layer.width / 2)), int(round(y_px - layer.height / 2))), layer)

    @staticmethod
    def _tracked_width(text, f, track_px):
        if not text:
            return 0.0
        return sum(f.getlength(ch) for ch in text) + track_px * (len(text) - 1)

    def text_width_mm(self, text, spec, size_mm, tracking_em=0.0) -> float:
        f = load_font(spec, self.px(size_mm))
        return self._tracked_width(text, f, tracking_em * self.px(size_mm)) / self.ppm

    def text(self, text, x_mm, y_mm, spec, size_mm, color, align="left", tracking_em=0.0):
        """Letter-spaced text; y_mm is the baseline. Returns the width in mm."""
        f = load_font(spec, self.px(size_mm))
        track = tracking_em * self.px(size_mm)
        w = self._tracked_width(text, f, track)
        x = self.X(x_mm)
        if align == "center":
            x -= w / 2
        elif align == "right":
            x -= w
        y = self.Y(y_mm)
        if track == 0:
            self.draw.text((x, y), text, font=f, fill=color, anchor="ls")
        else:
            for ch in text:
                self.draw.text((x, y), ch, font=f, fill=color, anchor="ls")
                x += f.getlength(ch) + track
        return w / self.ppm

    def wrap(self, text, spec, size_mm, max_w_mm, tracking_em=0.0) -> list[str]:
        words, lines, cur = text.split(" "), [], ""
        for wd in words:
            cand = (cur + " " + wd).strip()
            if self.text_width_mm(cand, spec, size_mm, tracking_em) <= max_w_mm or not cur:
                cur = cand
            else:
                lines.append(cur)
                cur = wd
        if cur:
            lines.append(cur)
        return lines

    def trimmed(self) -> Image.Image:
        b = int(round(self.px(self.bleed_mm)))
        return self.img.crop((b, b, self.W - b, self.H - b))


def layout_boxes(style: Style, trim_w, trim_h) -> dict:
    """Map field and title block (mm): portrait, north up, margin and block from the brand kit."""
    S = min(trim_w, trim_h)
    m = style.layout.get("margin", 0.08) * S
    block = style.layout.get("title_block", 0.17) * S
    return {"margin": m, "S": S,
            "map": (m, m, trim_w - 2 * m, trim_h - 2 * m - block),
            "block": (m, trim_h - m - block, trim_w - 2 * m, block)}


def fmt_num(v: float) -> str:
    """Whole number; Swiss apostrophe from 10000 upward (brand number rule)."""
    n = int(round(v))
    s = str(abs(n))
    if abs(n) >= 10000:
        parts = []
        while s:
            parts.insert(0, s[-3:])
            s = s[:-3]
        s = "’".join(parts)
    return ("-" if n < 0 else "") + s


def draw_title_block(p: Poster, style: Style, box, pal: dict, title: str, data_line: str, secondary: str,
                     credit: str, credit_extra: str = "") -> dict:
    """Left-aligned editorial block: title, data line, secondary line; the credit right-aligned on the
    baseline of the last line. A long mandatory source reference (credit_extra) is set below it."""
    x, y, w, h = box
    S = p.S
    ty, dl, sl, cr = (style.typo[k] for k in ("title", "data_line", "secondary_line", "credit"))
    f_title, f_data, f_sec, f_cred = (style.font_spec(k) for k in ("title", "data_line", "secondary_line", "credit"))
    if ty.get("case") == "upper":
        title = title.upper()
    t_size = ty["size"] * S
    tw = p.text_width_mm(title, f_title, t_size, ty["tracking_em"])
    if tw > w:
        t_size *= w / tw
    c_size = max(cr["size"] * S, cr.get("min_size_pt", 6) * 25.4 / 72)
    # long mandatory source reference (credit_extra): a left-aligned footnote across the block,
    # smaller than the credit but never below the minimum size
    e_size = max(0.0056 * S, cr.get("min_size_pt", 6) * 25.4 / 72) if credit_extra else 0.0
    lines = p.wrap(credit_extra, f_cred, e_size, w, 0.0) if credit_extra else []
    # bottom-aligned: the last baseline sits on the block's bottom edge (= bottom margin)
    last_base = y + h - 0.004 * S
    sec_base = last_base - ((len(lines) - 1) * 1.45 * e_size + 0.020 * S if lines else 0.0)
    data_base = sec_base - 0.022 * S
    title_base = data_base - 0.030 * S
    p.text(title, x, title_base, f_title, t_size, pal["title"], tracking_em=ty["tracking_em"])
    p.text(data_line, x, data_base, f_data, dl["size"] * S, pal["title"], tracking_em=dl["tracking_em"])
    sec_w = p.text(secondary, x, sec_base, f_sec, sl["size"] * S, pal["secondary"], tracking_em=sl["tracking_em"])
    cred_w = p.text(credit, x + w, sec_base, f_cred, c_size, pal["credit"], align="right",
                    tracking_em=cr["tracking_em"])
    y_end = sec_base
    for i, ln in enumerate(lines):
        y_end = sec_base + 0.020 * S + i * 1.45 * e_size
        p.text(ln, x, y_end, f_cred, e_size, pal["credit"])
    return {"title_size_mm": round(t_size, 2), "title_baseline_mm": round(title_base, 2),
            "data_baseline_mm": round(data_base, 2), "secondary_baseline_mm": round(sec_base, 2),
            "credit_size_mm": round(c_size, 2), "credit_size_pt": round(c_size * 72 / 25.4, 1),
            "credit_extra_lines": len(lines), "credit_extra_size_pt": round(e_size * 72 / 25.4, 1),
            "secondary_credit_overlap": bool(sec_w + 5 > w - cred_w),
            "block_bottom_mm": round(y_end, 2), "block_limit_mm": round(y + h, 2),
            "title_cap_top_mm": round(title_base - 0.72 * t_size, 2), "block_top_mm": round(y, 2)}


def screen_tone(img: Image.Image, pal: dict) -> Image.Image:
    """Unprinted paper is #FFFFFF in the print file; on screen show it as the paper tone (multiply)."""
    if pal.get("ink_coverage") == "none" and pal.get("paper_screen", "#FFFFFF").upper() != "#FFFFFF":
        return ImageChops.multiply(img, Image.new("RGB", img.size, pal["paper_screen"]))
    return img


def flat_render(trimmed: Image.Image, pal: dict, canvas=(900, 1200), height_frac=0.88, bg="#E8ECEA") -> Image.Image:
    """Flat render of the print file lying on the brand's 'Nebel' colour (--shadow-poster)."""
    img = screen_tone(trimmed, pal)
    cw, ch = canvas
    ph = int(round(ch * height_frac))
    pw = int(round(ph * img.width / img.height))
    if pw > cw * 0.9:
        pw = int(cw * 0.9)
        ph = int(round(pw * img.height / img.width))
    small = img.resize((pw, ph), Image.Resampling.LANCZOS)
    out = Image.new("RGB", canvas, bg)
    x0, y0 = (cw - pw) // 2, (ch - ph) // 2
    dark = Image.new("RGB", canvas, (19, 27, 35))
    soft = Image.new("L", canvas, 0)
    ImageDraw.Draw(soft).rectangle([x0, y0 + 6, x0 + pw, y0 + ph + 6], fill=int(255 * 0.10))
    out = Image.composite(dark, out, soft.filter(ImageFilter.GaussianBlur(12)))
    tight = Image.new("L", canvas, 0)
    ImageDraw.Draw(tight).rectangle([x0, y0 + 1, x0 + pw, y0 + ph + 1], fill=int(255 * 0.06))
    out = Image.composite(dark, out, tight.filter(ImageFilter.GaussianBlur(1)))
    out.paste(small, (x0, y0))
    return out

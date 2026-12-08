#!/usr/bin/env python
"""Static Pinterest pins for the Niton store: 1000x1500 px (2:3), JPEG, under 400 kB.

Run from Dropshipping/ with the map-art venv (Pillow, numpy):
    products/map-art/.venv/Scripts/python marketing/niton_pins.py            # all pins
    products/map-art/.venv/Scripts/python marketing/niton_pins.py --only p6  # one pin

Inputs:
- The real print files products/map-art/out/<design>_<size>.png (git-ignored; run
  'generate.py all' first). Each must match the PNG checksum in its sidecar
  (products/map-art/previews/<design>_<size>.json), otherwise the script stops.
- Posters are prepared exactly as 'generate.py export-web' does: the 4 mm bleed
  (generate.BLEED_MM, 47 px) is trimmed, unprinted paper is shown in its screen tone
  (mapart.layout.screen_tone), then a Lanczos resize. No recolouring, cropping or retouching.
- Brand fonts, colours and logo from brands/swiss-map-art-pod/ (tokens.json).

Output: marketing/assets/niton/pins/<pin>.jpg. Deterministic: same inputs, same bytes.
Rules: German, "du"; prices only as in data/catalog/niton.json; place names only generic
noun first; "Daten: © swisstopo" on every pin that shows map data; flat renders labelled.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent  # Dropshipping/
MAPART = ROOT / "products" / "map-art"
sys.path.insert(0, str(MAPART))
import generate as G  # noqa: E402  (map-art generator: BLEED_MM, DPI, OUT, PREVIEWS)
from mapart import layout as ML  # noqa: E402

BRAND = ROOT / "brands" / "swiss-map-art-pod"
FONTS = BRAND / "fonts"
DEST = ROOT / "marketing" / "assets" / "niton" / "pins"
CATALOG = ROOT / "data" / "catalog" / "niton.json"
W, H = 1000, 1500
MAX_BYTES = 400_000
MARGIN = 64

TOK = json.loads((BRAND / "tokens.json").read_text(encoding="utf-8"))["color"]["light"]
BG, NEBEL, TEXT, MUTED = TOK["bg"], TOK["surface-2"], TOK["text"], TOK["muted"]
BORDER_STRONG, SIGNAL, ACCENT = TOK["border-strong"], TOK["signal"], TOK["accent"]
NBSP = " "


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


SEMIBOLD, MEDIUM, REGULAR = "Barlow-SemiBold.ttf", "Barlow-Medium.ttf", "Barlow-Regular.ttf"
MONO, MONO_MED, MONO_LIGHT = "DMMono-Regular.ttf", "DMMono-Medium.ttf", "DMMono-Light.ttf"


# --------------------------------------------------------------------------
# posters from the print files (export-web method)
# --------------------------------------------------------------------------
def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def poster(design: str, size: str) -> Image.Image:
    png, side = G.OUT / f"{design}_{size}.png", G.PREVIEWS / f"{design}_{size}.json"
    if not png.exists():
        raise SystemExit(f"missing {png}: run 'generate.py all --only {design}' in products/map-art first")
    meta = json.loads(side.read_text(encoding="utf-8"))
    if sha256_file(png) != meta["outputs"]["print_png"]["sha256"]:
        raise SystemExit(f"{png.name} differs from the checksum in {side.name}: re-render the print file")
    pal = ML.Style().flat_palette(meta["look"]["palette"])
    b = int(round(G.BLEED_MM / 25.4 * G.DPI))
    with Image.open(png) as im:
        return ML.screen_tone(im.convert("RGB").crop((b, b, im.width - b, im.height - b)), pal)


def fit_width(img: Image.Image, w: int) -> Image.Image:
    return img.resize((w, int(round(w * img.height / img.width))), Image.Resampling.LANCZOS)


# --------------------------------------------------------------------------
# canvas helpers
# --------------------------------------------------------------------------
class Pin:
    def __init__(self, bg: str):
        self.img = Image.new("RGB", (W, H), bg)
        self.d = ImageDraw.Draw(self.img)

    def text(self, s: str, x: float, y: float, name: str, size: int, fill: str, tracking: float = 0.0,
             anchor: str = "la") -> float:
        """Draw s with its top-left (anchor 'la') or another PIL anchor at (x, y); tracking in em.
        Returns the drawn width."""
        f = font(name, size)
        s = s.replace(NBSP, " ")
        if not tracking:
            self.d.text((x, y), s, font=f, fill=fill, anchor=anchor)
            return self.d.textlength(s, font=f)
        tw = sum(self.d.textlength(ch, font=f) for ch in s) + tracking * size * (len(s) - 1)
        if anchor[0] == "m":
            x -= tw / 2
        elif anchor[0] == "r":
            x -= tw
        for ch in s:
            self.d.text((x, y), ch, font=f, fill=fill, anchor="l" + anchor[1])
            x += self.d.textlength(ch, font=f) + tracking * size
        return tw

    def width(self, s: str, name: str, size: int, tracking: float = 0.0) -> float:
        f = font(name, size)
        s = s.replace(NBSP, " ")
        return self.d.textlength(s, font=f) + (tracking * size * (len(s) - 1) if tracking else 0.0)

    def wrap(self, s: str, name: str, size: int, max_w: float) -> list[str]:
        """Greedy wrap at normal spaces; a no-break space never breaks."""
        lines, cur = [], ""
        for word in s.split(" "):
            t = f"{cur} {word}" if cur else word
            if cur and self.width(t, name, size) > max_w:
                lines.append(cur)
                cur = word
            else:
                cur = t
        return lines + ([cur] if cur else [])

    def headline(self, s: str, y: float, size: int, max_w: float = W - 2 * MARGIN, x: float = MARGIN,
                 fill: str = TEXT, name: str = SEMIBOLD, leading: float = 1.08) -> float:
        lines = self.wrap(s, name, size, max_w)
        for i, ln in enumerate(lines):
            self.text(ln, x, y + i * size * leading, name, size, fill)
        return y + len(lines) * size * leading

    def eyebrow(self, s: str, y: float, x: float = MARGIN) -> float:
        """DM Mono caps at 0.14 em with the brand's single orange Fixpunkt in front."""
        size = 22
        r = 6
        self.dot(x + r, y + size / 2 + 2, r, SIGNAL)
        self.text(s.upper(), x + 2 * r + 14, y, MONO_MED, size, MUTED, tracking=0.14)
        return y + size

    def dot(self, cx: float, cy: float, r: float, fill: str):
        """Anti-aliased filled circle (drawn 8x larger, then reduced)."""
        k = 8
        box = int(2 * r + 4)
        m = Image.new("L", (box * k, box * k), 0)
        c = box * k / 2
        ImageDraw.Draw(m).ellipse([c - r * k, c - r * k, c + r * k, c + r * k], fill=255)
        m = m.resize((box, box), Image.Resampling.LANCZOS)
        x0, y0 = int(round(cx - box / 2)), int(round(cy - box / 2))
        self.img.paste(Image.new("RGB", (box, box), fill), (x0, y0), m)

    def place(self, im: Image.Image, x: int, y: int, shadow: bool = True):
        """Paste a poster with the brand poster shadow (tokens.json shadow.poster, as in flat_render)."""
        if shadow:
            w, h = im.size
            for dy, blur, alpha in ((6, 12, 0.10), (1, 1, 0.06)):
                m = Image.new("L", (W, H), 0)
                ImageDraw.Draw(m).rectangle([x, y + dy, x + w, y + h + dy], fill=int(255 * alpha))
                self.img = Image.composite(Image.new("RGB", (W, H), (19, 27, 35)), self.img, m.filter(ImageFilter.GaussianBlur(blur)))
            self.d = ImageDraw.Draw(self.img)
        self.img.paste(im, (x, y))

    def footer(self, credit: str):
        """NITON wordmark bottom left, data credit bottom right, on one baseline."""
        with Image.open(BRAND / "logo.png") as lg:
            lg = lg.convert("RGBA")
            lw = 150
            lg = lg.resize((lw, int(round(lw * lg.height / lg.width))), Image.Resampling.LANCZOS)
        y = H - MARGIN - lg.height
        self.img.paste(lg, (MARGIN, y), lg)
        self.d = ImageDraw.Draw(self.img)
        self.text(credit, W - MARGIN, H - MARGIN, MONO, 19, MUTED, anchor="rs")

    def save(self, name: str) -> Path:
        DEST.mkdir(parents=True, exist_ok=True)
        q = 92
        while True:
            b = io.BytesIO()
            self.img.save(b, "JPEG", quality=q, subsampling=0, optimize=True, progressive=False)
            if b.tell() <= MAX_BYTES or q <= 60:
                break
            q -= 2
        out = DEST / f"{name}.jpg"
        out.write_bytes(b.getvalue())
        print(f"{out.relative_to(ROOT)}  {W}x{H}  {b.tell() / 1000:.0f} kB  (JPEG q{q}, 4:4:4)")
        return out


FOOTER_TOP = H - MARGIN - 40  # the wordmark is 34 px high; keep a little air above it


def centred(build, name: str) -> Path:
    """Build once to measure the content, then again so the free space is split evenly
    above the content and between the content and the footer."""
    _, bottom = build(0)
    free = FOOTER_TOP - bottom
    pin, _ = build(int(round(free * 0.45)))
    pin.footer("Daten: © swisstopo")
    return pin.save(name)


def catalog_prices(item: str) -> dict:
    """Variant price per format from the catalog, so the pin never shows a price the store does not."""
    cat = json.loads(CATALOG.read_text(encoding="utf-8"))
    it = next(i for i in cat["items"] if i["id"] == item)
    out = {}
    for v in it["variants"]:
        size = v["id"].split("-")[0]
        p = v.get("price") if v.get("price") is not None else it["price"]["amount"]
        if out.setdefault(size, p) != p:
            raise SystemExit(f"{item}: variants of {size} have different prices")
    return out


def chf(v: float) -> str:
    return f"CHF{NBSP}{v:.2f}"


# --------------------------------------------------------------------------
# P4: the two listed colourways side by side
# --------------------------------------------------------------------------
def pin_p4():
    prices = catalog_prices("hoehenlinien-eiger-moench-jungfrau")

    def build(top):
        p = Pin(NEBEL)
        y = p.eyebrow("Höhenlinien-Poster · zwei Farben", top)
        y = p.headline("Welche Farbe passt zu deinem Wohnzimmer?", y + 32, 78)
        gap = 36
        pw = (W - 2 * MARGIN - gap) // 2
        a = fit_width(poster("eiger-moench-jungfrau-contour", "50x70"), pw)
        b = fit_width(poster("eiger-moench-jungfrau-contour-midnight", "50x70"), pw)
        py = int(y + 56)
        p.place(a, MARGIN, py)
        p.place(b, MARGIN + pw + gap, py)
        ly = py + a.height + 30
        for x, name, sub in ((MARGIN, "Papier", "dunkle Linien auf hellem Grund"),
                             (MARGIN + pw + gap, "Nachtblau", "helle Linien auf dunklem Grund")):
            p.text(name, x, ly, SEMIBOLD, 36, TEXT)
            p.text(sub, x, ly + 48, REGULAR, 24, MUTED)
        ry = ly + 112
        p.d.line([MARGIN, ry, W - MARGIN, ry], fill=BORDER_STRONG, width=1)
        x = MARGIN
        for size, label in (("30x40", "30 × 40 cm"), ("50x70", "50 × 70 cm")):
            x += p.text(label.replace(" × ", f"{NBSP}×{NBSP}"), x, ry + 22, MEDIUM, 28, TEXT) + 14
            x += p.text(chf(prices[size]), x, ry + 25, MONO, 24, TEXT) + 44
        p.text("In beiden Farben. Versand inklusive, ohne Rahmen.", MARGIN, ry + 66, REGULAR, 22, MUTED)
        p.text("Digitale Ansicht der Druckdatei (50 × 70 cm, alle 20 m eine Linie)".replace(" × ", f"{NBSP}×{NBSP}"),
               MARGIN, ry + 104, MONO, 19, MUTED)
        return p, ry + 124

    return centred(build, "p4-eiger-colourways")


# --------------------------------------------------------------------------
# P5: gift, typographic, one real poster
# --------------------------------------------------------------------------
def pin_p5():
    prices = catalog_prices("hoehenlinien-pilatus")

    def build(top):
        p = Pin(NEBEL)
        y = p.eyebrow("Geschenkidee für Wanderer", top)
        y = p.headline("Für alle, die jeden Sommer auf denselben Berg steigen.", y + 32, 70)
        pw = 556
        im = fit_width(poster("pilatus-contour", "50x70"), pw)
        py = int(y + 52)
        p.place(im, MARGIN, py)
        # right-hand column, aligned with the poster's top: what it is, formats and prices
        cx = MARGIN + pw + 40
        cw = W - MARGIN - cx
        ty = py + 2
        for ln in ("Höhenlinien-Poster:", "Pilatus, 2128 m"):
            p.text(ln, cx, ty, SEMIBOLD, 30, TEXT)
            ty += 36
        ty += 18
        for ln in p.wrap("Gezeichnet aus Höhendaten, ohne Wege und Beschriftungen.", REGULAR, 23, cw):
            p.text(ln, cx, ty, REGULAR, 23, MUTED)
            ty += 30
        ty += 34
        for size, label, every in (("30x40", "30 × 40 cm", "alle 20 m eine Linie"),
                                   ("50x70", "50 × 70 cm", "alle 10 m eine Linie")):
            p.d.line([cx, ty, W - MARGIN, ty], fill=BORDER_STRONG, width=1)
            ty += 16
            p.text(label.replace(" × ", f"{NBSP}×{NBSP}"), cx, ty, MEDIUM, 27, TEXT)
            p.text(chf(prices[size]), W - MARGIN, ty + 2, MONO, 22, TEXT, anchor="ra")
            p.text(every, cx, ty + 37, REGULAR, 22, MUTED)
            ty += 80
        p.d.line([cx, ty, W - MARGIN, ty], fill=BORDER_STRONG, width=1)
        ty += 16
        p.text("Versand inklusive,", cx, ty, REGULAR, 22, MUTED)
        p.text("ohne Rahmen.", cx, ty + 29, REGULAR, 22, MUTED)
        cy = py + im.height + 22
        p.text("Digitale Ansicht der Druckdatei (50 × 70 cm)".replace(" × ", f"{NBSP}×{NBSP}"), MARGIN, cy, MONO, 19, MUTED)
        return p, cy + 20

    return centred(build, "p5-gift-pilatus")


# --------------------------------------------------------------------------
# P6: true-to-scale size comparison (flat diagram, no room)
# --------------------------------------------------------------------------
def pin_p6():
    prices = catalog_prices("hoehenlinien-eiger-moench-jungfrau")

    def build(top):
        p = Pin(NEBEL)
        y = p.eyebrow("Grössenvergleich · massstabgetreu", top)
        y = p.headline("Wie gross ist 50 × 70 cm wirklich?".replace(" × ", f"{NBSP}×{NBSP}"), y + 32, 78)
        # objects in cm (width, height), all at one scale so the sizes compare truly
        objs = [("50x70", 50.0, 70.0), ("30x40", 30.0, 40.0), ("A4", 21.0, 29.7)]
        gap_cm = 4.0
        total_cm = sum(o[1] for o in objs) + gap_cm * (len(objs) - 1)
        s = (W - 2 * MARGIN) / max(total_cm, 100.0)  # px per cm; the 1 m bar must fit as well
        base = int(round(y + 64 + 70 * s))  # common bottom edge
        x = MARGIN
        boxes = {}
        for key, wcm, hcm in objs:
            w, h = int(round(wcm * s)), int(round(hcm * s))
            top_ = base - h
            if key == "A4":  # reference sheet: dashed outline, not a product
                p.d.rectangle([x, top_, x + w, base], fill=BG)
                dash, gapd = 8, 6
                for x0 in range(x, x + w, dash + gapd):
                    p.d.line([x0, top_, min(x0 + dash, x + w), top_], fill=BORDER_STRONG, width=2)
                    p.d.line([x0, base, min(x0 + dash, x + w), base], fill=BORDER_STRONG, width=2)
                for y0 in range(top_, base, dash + gapd):
                    p.d.line([x, y0, x, min(y0 + dash, base)], fill=BORDER_STRONG, width=2)
                    p.d.line([x + w, y0, x + w, min(y0 + dash, base)], fill=BORDER_STRONG, width=2)
                p.text("A4", x + w / 2, top_ + h / 2, MONO_MED, 26, MUTED, anchor="mm")
            else:  # the real print file of that size
                p.place(poster("eiger-moench-jungfrau-contour", key).resize((w, h), Image.Resampling.LANCZOS), x, top_)
            boxes[key] = (x, w)
            x += w + int(round(gap_cm * s))
        ly = base + 26
        for key, label, sub in (("50x70", "50 × 70 cm", chf(prices["50x70"])),
                                ("30x40", "30 × 40 cm", chf(prices["30x40"])),
                                ("A4", "A4", f"21{NBSP}×{NBSP}29,7{NBSP}cm")):
            bx, _ = boxes[key]
            ref = key == "A4"
            p.text(label.replace(" × ", f"{NBSP}×{NBSP}"), bx, ly, SEMIBOLD, 28 if ref else 32, MUTED if ref else TEXT)
            p.text(sub, bx, ly + 44, MONO, 22, MUTED if ref else TEXT)
        # 1 m scale bar, cartographic style: alternating 10 cm segments; ticks at 0, 50 cm and 1 m
        by = ly + 118
        bh = 10
        for k in range(10):
            xa, xb = MARGIN + int(round(k * 10 * s)), MARGIN + int(round((k + 1) * 10 * s))
            p.d.rectangle([xa, by, xb, by + bh], fill=TEXT if k % 2 == 0 else BG, outline=TEXT, width=1)
        for cm, lab in ((0, "0"), (50, "50 cm"), (100, "1 m")):
            p.text(lab.replace(" ", NBSP), MARGIN + int(round(cm * s)), by + bh + 12, MONO, 20, TEXT,
                   anchor="ma" if cm else "la")
        ny = by + 80
        p.text("Alle drei im gleichen Massstab gezeichnet.", MARGIN, ny, MEDIUM, 26, TEXT)
        p.text("Beide Posterformate passen in Standardrahmen. Versand inklusive, ohne Rahmen.", MARGIN, ny + 38,
               REGULAR, 22, MUTED)
        p.text("Poster: digitale Ansicht der Druckdateien", MARGIN, ny + 74, MONO, 19, MUTED)
        return p, ny + 94

    return centred(build, "p6-size-comparison")


PINS = {"p4": pin_p4, "p5": pin_p5, "p6": pin_p6}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", nargs="*", choices=list(PINS))
    args = ap.parse_args(argv)
    for k in args.only or PINS:
        PINS[k]()


if __name__ == "__main__":
    main()

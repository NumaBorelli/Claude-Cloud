#!/usr/bin/env python
"""Map-art poster generator: original mountain and lake posters from swisstopo open data.

Usage (from products/map-art/, with the venv active):
    python generate.py list                          # regions, palettes, sizes, designs
    python generate.py all [--only ID ...] [--sizes 50x70] [--no-pdf] [--include-held]
    python generate.py render --id my-niesen --bbox-wgs84 7.60,46.62,7.70,46.68 --style contour \
        --summits Niesen --name Niesen --area "Berner Voralpen" --interval 20
    python generate.py animate --only eiger-moench-jungfrau-contour  # line-drawing video (needs ffmpeg on PATH)
    python generate.py animate --only berner-oberland-relief         # relief: reveal of the print file (run all first)
    python generate.py fetch-fonts                   # fallback fonts (only if the brand kit is missing)

Visual rules (palettes, line weights, layout, fonts, credits) come from the brand kit
brands/swiss-map-art-pod/poster-palettes.json. Outputs:
    out/<id>_<size>.png (+ .pdf)       print files (git-ignored)
    previews/<id>.webp                 flat render of the lead-size print file on #E8ECEA
    previews/<id>_detail.webp          1:1 crop of the print file
    previews/<id>_<size>.json          sidecar: parameters, data sources (STAC items, dates), attribution, checksums
    previews/named/<id>.webp           review only: the same poster with the place name (see title_mode)
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import io
import json
import platform
import shutil
import subprocess
import sys
import urllib.request
from importlib import metadata
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms

from mapart import layout as L
from mapart import render as R
from mapart import sources as S

GENERATOR_VERSION = "1.1.0"
ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
PREVIEWS = ROOT / "previews"
PRESETS = ROOT / "presets"

DPI = 300
BLEED_MM = 4.0  # Gelato PDF spec: "We require a 4 mm bleed area to be provided on all sides" (README)
SIZES = {"50x70": (500.0, 700.0), "30x40": (300.0, 400.0)}  # standard frames only (brand kit)
FIXPUNKT_MM = {"30x40": 1.2, "50x70": 1.8}  # brand kit: accent dot diameter
PREVIEW_MAX_BYTES = 400_000

FONT_SHA256 = {
    "jost__Jost[wght].ttf": "6343b70971000b04c5d401c96ae08ce371086135e999d5e1e1413039c0213076",
    "jost__OFL.txt": "1af3438a4d5f0ed2bdbc5751a5a67ebf6d537334161184b7fbb68503ef0ea0c5",
    "ibmplexmono__IBMPlexMono-Light.ttf": "780bcf65509d72a35ec114b57bcbe220dc6b77d8ea2e9b25e294be3c570c5025",
    "ibmplexmono__IBMPlexMono-Regular.ttf": "6a3412f058c7d8dfd9170c41e85ade48e5156ecb89356110ca57a0a27734af46",
    "ibmplexmono__OFL.txt": "7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da",
}

# Default text templates per style (brand kit number formats). {coords} = "46.5776° N 8.0053° E".
TEMPLATES = {
    "contour": {"data": "{elev} m ü. M. · {coords}", "data_coord_title": "{elev} m ü. M.",
                "secondary": "{area} · Höhenkurven alle {interval} m",
                "secondary_coord_title": "Höhenkurven alle {interval} m"},
    "lake": {"data": "{level} m ü. M. · max. {max_depth} m tief", "data_coord_title": "{level} m ü. M. · max. {max_depth} m tief",
             "secondary": "{area} · Tiefenkurven alle {interval} m",
             "secondary_coord_title": "Seetiefen · Tiefenkurven alle {interval} m"},
    "relief": {"data": "{area_km2} km² · {zmin}–{zmax} m ü. M.", "data_coord_title": "{area_km2} km² · {zmin}–{zmax} m ü. M.",
               "secondary": "{area} · Reliefschattierung, Licht aus {light}",
               "secondary_coord_title": "Reliefschattierung, Licht aus {light}"},
}


def load_json(p: Path) -> dict:
    return json.loads(p.read_text(encoding="utf-8"))


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def fit_bbox(center, min_w, min_h, aspect):
    """bbox (LV95) around center that contains min_w x min_h and has width/height = aspect."""
    w = max(min_w, min_h * aspect)
    h = w / aspect
    cx, cy = center
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)


def pkg_versions() -> dict:
    out = {"python": platform.python_version()}
    for p in ("numpy", "scipy", "matplotlib", "pillow", "tifffile", "imagecodecs", "pyproj"):
        try:
            out[p] = metadata.version(p)
        except metadata.PackageNotFoundError:
            out[p] = None
    return out


def srgb_icc() -> bytes:
    """sRGB ICC profile with a fixed creation date. LittleCMS stamps the current time into the
    header (bytes 24-35), which made every print file differ by a few bytes between runs. The
    profile ID (bytes 84-99) is all zero, so no checksum inside the profile needs updating."""
    icc = bytearray(ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes())
    if any(icc[84:100]):
        raise RuntimeError("sRGB profile carries a profile ID; the fixed date would invalidate it")
    icc[24:36] = (2026).to_bytes(2, "big") + (1).to_bytes(2, "big") + (1).to_bytes(2, "big") + bytes(6)
    return bytes(icc)


def to_map_px(e, n, bbox, wpx, hpx):
    return ((e - bbox[0]) / (bbox[2] - bbox[0]) * wpx, (bbox[3] - n) / (bbox[3] - bbox[1]) * hpx)


WINDS = ["Norden", "Nordnordosten", "Nordosten", "Ostnordosten", "Osten", "Ostsüdosten", "Südosten",
         "Südsüdosten", "Süden", "Südsüdwesten", "Südwesten", "Westsüdwesten", "Westen", "Westnordwesten",
         "Nordwesten", "Nordnordwesten"]


def light_from(azimuth_deg: float) -> str:
    return WINDS[int(round((azimuth_deg % 360) / 22.5)) % 16]


def coords_text(e, n) -> str:
    lon, lat = S.lv95_to_wgs84(e, n)
    return f"{abs(lat):.4f}° {'N' if lat >= 0 else 'S'} {abs(lon):.4f}° {'E' if lon >= 0 else 'W'}"


def save_webp(img: Image.Image, path: Path, max_bytes: int = PREVIEW_MAX_BYTES) -> bytes:
    q = 90
    while True:
        b = io.BytesIO()
        img.save(b, "WEBP", quality=q, method=6)
        if b.tell() <= max_bytes or q <= 40:
            break
        q -= 5
    data = b.getvalue()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return data


# --------------------------------------------------------------------------
# map field (expensive part, shared by the print and the review variants)
# --------------------------------------------------------------------------
def render_map(design, region, style, pal, size, opt):
    tw, th = SIZES[size]
    boxes = L.layout_boxes(style, tw, th)
    mx, my, mw, mh = boxes["map"]
    ppm = DPI / 25.4
    wpx, hpx = int(round(mw * ppm)), int(round(mh * ppm))
    bbox = fit_bbox(region["center"], region["min_w_m"], region["min_h_m"], wpx / hpx)
    pad = 0.03 * (bbox[2] - bbox[0])
    data_bbox = (bbox[0] - pad, bbox[1] - pad, bbox[2] + pad, bbox[3] + pad)
    lines = style.lines(size, pal)
    provenance = []
    dem_src = region.get("dem")
    dem = None
    if dem_src:
        dem, prov = S.load_dem(dem_src, data_bbox, region.get("dem_res", S.DEM_SOURCES[dem_src]["native_res"]))
        provenance.append(prov)
    summits = [h for h in (S.find_name(n, near=region["center"]) for n in region.get("summits", [])) if h]
    if summits:
        provenance.append(S.load_names(bbox)[1])
    cv = R.MapCanvas(bbox, wpx, hpx, DPI, pal["paper"])
    style_id = design["style"]
    fix = None
    if style_id == "contour":
        info = R.style_contour(cv, dem, pal, opt, lines)
        if summits:
            fix = (summits[0]["e"], summits[0]["n"])
    elif style_id == "relief":
        info = R.style_relief(cv, dem, pal, opt, lines)
    elif style_id == "lake":
        bathy, bprov = S.load_bathy(region["lakes"], data_bbox, opt.get("bathy_res", 4.0))
        provenance += bprov
        level = None
        if dem is None and region.get("level_probe"):
            e, n = region["level_probe"]
            g, lprov = S.load_dem("swissalti3d", (e - 500, n - 500, e + 500, n + 500), 4.0)
            vals, counts = np.unique(np.round(g.data[np.isfinite(g.data)], 2), return_counts=True)
            level = float(vals[np.argmax(counts)])  # the flat lake surface is the most frequent value
            provenance.append({**lprov, "use": f"water level read at LV95 {e}/{n}: {level:.2f} m a.s.l."})
        info = R.style_lake(cv, bathy, dem, level, pal, opt, lines)
        fix = tuple(info["deepest_point_lv95"])
    else:
        raise SystemExit(f"unknown style {style_id}")
    img = cv.to_image()
    return {"img": img, "bbox": bbox, "boxes": boxes, "lines": lines, "info": info, "summits": summits,
            "fix": fix, "provenance": provenance, "wpx": wpx, "hpx": hpx, "scale": cv.scale}


def compose(design, region, style, pal, size, m, title_mode) -> tuple[L.Poster, dict, dict]:
    """Poster = map field + neatline + Fixpunkt + title block + credit."""
    tw, th = SIZES[size]
    p = L.Poster(tw, th, BLEED_MM, DPI, pal["paper"])
    mx, my, mw, mh = m["boxes"]["map"]
    p.paste_map(m["img"], mx, my)
    opt = design.get("options", {})
    if opt.get("neatline", design["style"] != "lake"):
        p.rect(mx, my, mw, mh, pal["ink"], m["lines"]["neat"])
    if m["fix"] and opt.get("fixpunkt", True):
        x, y = to_map_px(*m["fix"], m["bbox"], m["wpx"], m["hpx"])
        p.dot(p.X(mx) + x, p.Y(my) + y, FIXPUNKT_MM[size], pal["accent"])
    info, summits = m["info"], m["summits"]
    ref = m["fix"] or ((m["bbox"][0] + m["bbox"][2]) / 2, (m["bbox"][1] + m["bbox"][3]) / 2)
    v = {
        "name": design.get("name", region["name"]), "area": design.get("area", region.get("area", "")),
        "elev": L.fmt_num(summits[0]["height"]) if summits and summits[0].get("height") else "",
        "coords": coords_text(*ref),
        "interval": L.fmt_num(info.get("contour_interval_m") or info.get("isobath_interval_m") or 0),
        "max_depth": L.fmt_num(info["max_depth_m"]) if "max_depth_m" in info else "",
        "level": L.fmt_num(info["water_level_m"]) if info.get("water_level_m") else "",
        "area_km2": L.fmt_num(info["area_km2"]) if "area_km2" in info else "",
        "zmin": L.fmt_num(info["z_min_m"]) if "z_min_m" in info else "",
        "zmax": L.fmt_num(info["z_max_m"]) if "z_max_m" in info else "",
        "light": light_from(pal.get("light_az", 315)),
    }
    tpl = {**TEMPLATES[design["style"]], **design.get("templates", {})}
    if title_mode == "name":
        title, data, sec = v["name"], tpl["data"].format(**v), tpl["secondary"].format(**v)
    else:
        title, data, sec = v["coords"], tpl["data_coord_title"].format(**v), tpl["secondary_coord_title"].format(**v)
    cr = style.typo["credit"]
    swisstopo_text = cr.get("text_swisstopo_lake" if design["style"] == "lake" else "text_swisstopo",
                            "Höhendaten © swisstopo")
    credit = " · ".join(t for t in (swisstopo_text, cr.get("brand", style.brand)) if t)
    extra = ""
    if region.get("dem") == "swissaltiregio":
        extra = "Höhenmodell swissALTIRegio: " + S.DEM_SOURCES["swissaltiregio"]["attribution"]
    tb = L.draw_title_block(p, style, m["boxes"]["block"], pal, title, data, sec, credit, extra)
    texts = {"title_mode": title_mode, "title": title.upper() if style.typo["title"].get("case") == "upper" else title,
             "data_line": data, "secondary_line": sec, "credit": credit, "credit_extra": extra}
    return p, tb, texts


def render(design: dict, size: str, regions: dict, style: L.Style, write_pdf=True, previews=True,
           review_named=True) -> dict:
    did = design["id"]
    region = dict(regions[design["region"]]) if design.get("region") else dict(design["region_inline"])
    pid = design.get("palette") or style.default_palette
    pal = style.flat_palette(pid)
    opt = dict(design.get("options", {}))
    for key in [k for k in opt if k.endswith("_by_size")]:  # e.g. interval_m_by_size: {"30x40": 40}
        per = opt.pop(key)
        if size in per:
            opt[key[: -len("_by_size")]] = per[size]
    cleared = bool(design.get("swissreg_cleared"))
    title_mode = design.get("title_mode") or ("name" if cleared else "coordinates")
    print(f"[{did} {size}] style={design['style']} palette={pid} title_mode={title_mode}")
    m = render_map(design, region, style, pal, size, opt)
    poster, tb, texts = compose(design, region, style, pal, size, m, title_mode)

    OUT.mkdir(exist_ok=True)
    PREVIEWS.mkdir(exist_ok=True)
    stem = f"{did}_{size}"
    buf = io.BytesIO()
    poster.img.save(buf, "PNG", dpi=(DPI, DPI), icc_profile=srgb_icc(), compress_level=6)
    png = buf.getvalue()
    (OUT / f"{stem}.png").write_bytes(png)
    tw, th = SIZES[size]
    outputs = {"print_png": {"path": f"out/{stem}.png", "sha256": sha256_bytes(png), "bytes": len(png),
                             "px": [poster.W, poster.H], "dpi": DPI, "colour": "sRGB IEC61966-2.1 (ICC embedded), 8-bit RGB",
                             "trim_mm": [tw, th], "bleed_mm": BLEED_MM,
                             "with_bleed_mm": [tw + 2 * BLEED_MM, th + 2 * BLEED_MM]}}
    if write_pdf:
        pb = io.BytesIO()
        # fixed metadata (date of the newest data retrieval) so that the PDF bytes are reproducible
        stamp = dt.datetime.fromisoformat(max(p_.get("retrieved", "2026-01-01") for p_ in m["provenance"]))
        poster.img.save(pb, "PDF", resolution=DPI, quality=95, subsampling=0, title=f"{did} {size}",
                        creator=f"products/map-art/generate.py {GENERATOR_VERSION}", producer="Pillow",
                        creationDate=stamp.timetuple(), modDate=stamp.timetuple())
        (OUT / f"{stem}.pdf").write_bytes(pb.getvalue())
        outputs["print_pdf"] = {"path": f"out/{stem}.pdf", "sha256": sha256_bytes(pb.getvalue()),
                                "bytes": len(pb.getvalue()),
                                "note": "raster PDF (JPEG q95, 4:4:4) at 300 dpi incl. bleed; not PDF/X-4; "
                                        "metadata dates = newest data retrieval date (reproducible bytes)"}
    if previews:
        trimmed = poster.trimmed()
        flat = L.flat_render(trimmed, pal)
        fb = save_webp(flat, PREVIEWS / f"{did}.webp")
        outputs["preview"] = {"path": f"previews/{did}.webp", "sha256": sha256_bytes(fb), "bytes": len(fb),
                              "px": list(flat.size), "note": "flat render of the print file on #E8ECEA (Nebel)"}
        mx, my, mw, mh = m["boxes"]["map"]
        focus = (tuple(opt["detail_lv95"]) if opt.get("detail_lv95") else None) or m["fix"] or             (tuple(m["info"]["z_max_lv95"]) if "z_max_lv95" in m["info"] else None)
        if focus:
            fx, fy = to_map_px(*focus, m["bbox"], m["wpx"], m["hpx"])
            cx, cy = poster.X(mx) + fx, poster.Y(my) + fy
        else:
            cx, cy = poster.X(mx + mw * 0.62), poster.Y(my + mh * 0.62)
        half = 600
        cx = int(min(max(cx, poster.X(mx) + half), poster.X(mx + mw) - half))
        cy = int(min(max(cy, poster.Y(my) + half), poster.Y(my + mh) - half))
        crop = L.screen_tone(poster.img.crop((cx - half, cy - half, cx + half, cy + half)), pal)
        db = save_webp(crop, PREVIEWS / f"{did}_detail.webp")
        outputs["detail_preview"] = {"path": f"previews/{did}_detail.webp", "sha256": sha256_bytes(db),
                                     "bytes": len(db), "px": list(crop.size),
                                     "note": f"1:1 crop of the {size} print file (300 dpi, about 10 x 10 cm)"}
        if review_named and title_mode != "name":
            named, _, _ = compose(design, region, style, pal, size, m, "name")
            nb = save_webp(L.flat_render(named.trimmed(), pal), PREVIEWS / "named" / f"{did}.webp")
            outputs["review_named_preview"] = {
                "path": f"previews/named/{did}.webp", "sha256": sha256_bytes(nb), "bytes": len(nb),
                "note": "REVIEW ONLY: shows the place name in the title; do not publish before the Swissreg check"}

    info = m["info"]
    lon_c, lat_c = S.lv95_to_wgs84((m["bbox"][0] + m["bbox"][2]) / 2, (m["bbox"][1] + m["bbox"][3]) / 2)
    sidecar = {
        "design_id": did, "product": design.get("product"), "size": size, "orientation": "portrait",
        "style": design["style"], "status": "hold" if design.get("hold") else "draft",
        "swissreg_cleared": cleared, "title_mode": title_mode,
        "generator": {"name": "products/map-art/generate.py", "version": GENERATOR_VERSION, "packages": pkg_versions()},
        "region": {"id": design.get("region"), "name": region["name"], "area": region.get("area"),
                   "bbox_lv95": [round(v, 1) for v in m["bbox"]], "center_wgs84": [round(lon_c, 5), round(lat_c, 5)],
                   "map_scale": f"1:{L.fmt_num(round(m['scale'], -2))}", "note": region.get("note")},
        "summits": [{"name": s["name"], "height_m": s.get("height"), "lv95": [s["e"], s["n"]],
                     "source": "swissNAMES3D 2026 (official name and height), © swisstopo"} for s in m["summits"]],
        "fixpunkt_lv95": list(m["fix"]) if m["fix"] else None,
        "render": {k: (round(v, 3) if isinstance(v, float) else v) for k, v in info.items()},
        "options": opt,
        "look": {"source": style.origin, "palette": pid, "palette_name": style.palettes[pid].get("name_de"), "palette_values": pal, "lines_mm": m["lines"],
                  "fonts": {role: {"file": str(style.font_path(role).relative_to(L.REPO)).replace("\\", "/"),
                                   "licence": "SIL Open Font License 1.1"}
                            for role in ("title", "data_line", "secondary_line", "credit")}},
        "text": texts,
        "attribution": {"on_print": (texts["credit"] + (" " + texts["credit_extra"] if texts["credit_extra"] else "")),
                        "store_text": store_attribution(m["provenance"])},
        "data_sources": m["provenance"],
        "outputs": outputs,
        "layout": {"map_field_mm": [round(v, 2) for v in m["boxes"]["map"]],
                   "title_block_mm": [round(v, 2) for v in m["boxes"]["block"]],
                   "margin_mm": round(m["boxes"]["margin"], 2), "fixpunkt_mm": FIXPUNKT_MM[size], **tb},
    }
    side = json.dumps(sidecar, indent=1, ensure_ascii=False, default=float) + "\n"
    (PREVIEWS / f"{stem}.json").write_text(side, encoding="utf-8")
    (OUT / f"{stem}.json").write_text(side, encoding="utf-8")
    print(f"  -> out/{stem}.png {poster.W}x{poster.H}px {len(png) / 1e6:.1f} MB")
    return sidecar


def store_attribution(provenance: list[dict]) -> str:
    seen, parts = [], []
    for p in provenance:
        if p["dataset"] in seen:
            continue
        seen.append(p["dataset"])
        if p["dataset"] == "swissALTIRegio":
            parts.append("Höhenmodell swissALTIRegio: " + p["attribution"])
    names = [d for d in seen if d != "swissALTIRegio"]
    head = (", ".join(names) + ": © swisstopo") if names else ""
    return "; ".join(x for x in [head] + parts if x) + \
        ". Niton ist unabhängig und steht in keiner Verbindung zu swisstopo."


# --------------------------------------------------------------------------
# line-drawing animation (frames + MP4 via ffmpeg)
# --------------------------------------------------------------------------
def animate(design: dict, regions: dict, style: L.Style, seconds=8.0, fps=30, size_px=(1080, 1350)) -> Path:
    """Contours (or isobaths) appear progressively from the lowest to the highest line, then hold."""
    from matplotlib.backends.backend_agg import FigureCanvasAgg
    from matplotlib.figure import Figure

    region = dict(regions[design["region"]])
    pal = style.flat_palette(design.get("palette") or style.default_palette)
    opt = dict(design.get("options", {}))
    W, H = size_px
    margin = int(W * 0.08)
    mw, mh = W - 2 * margin, H - 2 * margin  # the video is the map field only, equal margins
    lines = style.lines("50x70", pal)
    scale_px = 1.6  # thicker lines for screens
    if design["style"] == "contour":
        tw, th = SIZES["50x70"]
        box = L.layout_boxes(style, tw, th)["map"]
        full = fit_bbox(region["center"], region["min_w_m"], region["min_h_m"], box[2] / box[3])
        cv_scale = (full[2] - full[0]) / (box[2] / 1000)  # same line-gap rule as on the 50x70 print
        # tighter crop around the summit: reads better on a phone screen
        w = 0.62 * (full[2] - full[0])
        h = w * mh / mw
        summit = S.find_name(region["summits"][0], near=region["center"]) if region.get("summits") else None
        cx, cy = (summit["e"], summit["n"]) if summit else region["center"]
        cx = min(max(cx, full[0] + w / 2), full[2] - w / 2)
        cy = min(max(cy, full[1] + h / 2), full[3] - h / 2)
        bbox = (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
        dem, _ = S.load_dem(region["dem"], full, region.get("dem_res", 10))
        c = R.contour_levels(dem, bbox, opt, lines, cv_scale)
        seq = sorted([(v, False) for v in c["minor"]] + [(v, True) for v in c["index"]])
        zfield = c
    elif design["style"] == "lake":
        bbox = fit_bbox(region["center"], region["min_w_m"], region["min_h_m"], mw / mh)
        bathy, _ = S.load_bathy(region["lakes"], bbox, opt.get("bathy_res", 4.0))
        e, n = region["level_probe"]
        g, _ = S.load_dem("swissalti3d", (e - 500, n - 500, e + 500, n + 500), 4.0)
        vals, counts = np.unique(np.round(g.data[np.isfinite(g.data)], 2), return_counts=True)
        lm = R.lake_model(bathy, None, float(vals[np.argmax(counts)]), bbox, opt)
        step = float(opt.get("isobath_m", 10.0))
        seq = [(v, False) for v in np.arange(step, lm["dmax"], step)]
        zfield = lm
    else:
        raise SystemExit("animate supports contour and lake designs")
    fdir = OUT / "anim" / design["id"]
    if fdir.exists():
        shutil.rmtree(fdir)
    fdir.mkdir(parents=True)
    n_frames = int(seconds * fps)
    hold = int(1.5 * fps)
    draw_frames = n_frames - hold
    dpi = 100
    fig = Figure(figsize=(W / dpi, H / dpi), dpi=dpi)
    fig.patch.set_facecolor(pal["paper"] if pal["ink_coverage"] != "none" else pal["paper_screen"])
    ax = fig.add_axes([margin / W, 1 - (margin + mh) / H, mw / W, mh / H])
    ax.set_axis_off()
    ax.set_xlim(bbox[0], bbox[2])
    ax.set_ylim(bbox[1], bbox[3])
    canvas = FigureCanvasAgg(fig)
    if design["style"] == "lake":  # shoreline first, then the isobaths from shallow to deep
        from scipy import ndimage
        shore = ndimage.gaussian_filter(zfield["lake"].astype(np.float32), 1.0)
        ax.contour(zfield["xs"], zfield["ys"], shore, levels=[0.5], colors=[pal["shore"]],
                   linewidths=lines["shore"] * scale_px * R.MM_TO_PT)
    drawn = 0
    for i in range(n_frames):
        target = min(len(seq), int(round(len(seq) * min(1.0, (i + 1) / draw_frames) ** 0.9)))
        while drawn < target:
            v, is_index = seq[drawn]
            if design["style"] == "contour":
                zz = zfield["z_index"] if is_index else zfield["z_minor"]
                col = R.level_colours([v], pal["contour_index"] if is_index else pal["contour"], pal,
                                      zfield["zmin"], zfield["zmax"])
                lw_px = 2.0 if is_index else 0.8  # screen pixels
                ax.contour(zfield["xs"], zfield["ys"], zz, levels=[v], colors=col if isinstance(col, list) else [col],
                           linewidths=lw_px * 72.0 / dpi)
            else:
                t = 0.3 + 0.7 * (v / zfield["dmax"]) ** 0.8  # skip the palest ramp steps (invisible on paper)
                ax.contour(zfield["xs"], zfield["ys"], zfield["dz"], levels=[v],
                           colors=[R.ramp_colour(t, [c for _, c in pal["depth"]])],
                           linewidths=lines["depth"] * 2.2 * scale_px * R.MM_TO_PT)
            drawn += 1
        canvas.draw()
        Image.fromarray(np.asarray(canvas.buffer_rgba())[..., :3].copy()).save(fdir / f"f{i:04d}.png")
    return encode_mp4(fdir, PREVIEWS / "anim" / f"{design['id']}.mp4", fps)


def encode_mp4(fdir: Path, mp4: Path, fps: int, crf: int = 24) -> Path:
    """Frames f0000.png ... in fdir -> H.264 MP4 without audio or metadata (reproducible bytes)."""
    ff = shutil.which("ffmpeg")
    if ff:
        mp4.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([ff, "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(fdir / "f%04d.png"),
                        "-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-crf", str(crf),
                        "-movflags", "+faststart", "-an", "-map_metadata", "-1", "-fflags", "+bitexact",
                        "-flags:v", "+bitexact", str(mp4)], check=True)
        print(f"  -> {mp4.relative_to(ROOT)} ({mp4.stat().st_size / 1e6:.2f} MB); frames in {fdir.relative_to(ROOT)}")
    else:
        print(f"  ffmpeg not found; frames only, in {fdir.relative_to(ROOT)}")
    return mp4


def animate_relief(design: dict, regions: dict, style: L.Style, seconds=8.0, fps=30, size_px=(1080, 1350),
                   crf: int = 24) -> Path:
    """Relief designs: the map field of the lead-size print file appears in two steps, then holds:
    first the lakes (0.1-0.9 s), then the land from the valley floors to the summits.

    Every frame shows only pixels of the actual print file (downscaled, paper in its screen tone) or bare
    paper. Nothing is re-shaded, so the light direction is the poster's own. Where a pixel appears is
    decided by the same DEM window as the print: the lakes are the print's own flat-water mask, and a land
    pixel fades in while a rising height level passes it. The print file must match its sidecar checksum
    (run 'all' first)."""
    from scipy import ndimage

    did = design["id"]
    region = dict(regions[design["region"]])
    pal = style.flat_palette(design.get("palette") or style.default_palette)
    lead = design["sizes"][0]
    png, side = OUT / f"{did}_{lead}.png", PREVIEWS / f"{did}_{lead}.json"
    if not png.exists() or not side.exists():
        raise SystemExit(f"[{did}] needs {png.name} and {side.name}: run 'generate.py all --only {did}' first")
    if S.sha256_file(png) != load_json(side)["outputs"]["print_png"]["sha256"]:
        raise SystemExit(f"[{did}] {png.name} differs from its sidecar checksum: re-render with 'generate.py all'")
    # map field of the print file, exactly as render_map()/compose() place it (neatline left out)
    tw, th = SIZES[lead]
    mx, my, mw, mh = L.layout_boxes(style, tw, th)["map"]
    ppm = DPI / 25.4
    wpx, hpx = int(round(mw * ppm)), int(round(mh * ppm))
    bbox = fit_bbox(region["center"], region["min_w_m"], region["min_h_m"], wpx / hpx)
    x0, y0 = int(round((mx + BLEED_MM) * ppm)), int(round((my + BLEED_MM) * ppm))
    inset = 2  # px; the neatline sits outside the map field, this only guards against rounding
    with Image.open(png) as im:
        field = L.screen_tone(im.convert("RGB").crop((x0 + inset, y0 + inset, x0 + wpx - inset, y0 + hpx - inset)), pal)
    sx, sy = (bbox[2] - bbox[0]) / wpx, (bbox[3] - bbox[1]) / hpx
    fbox = (bbox[0] + inset * sx, bbox[1] + inset * sy, bbox[2] - inset * sx, bbox[3] - inset * sy)
    W, H = size_px
    margin = int(W * 0.08)  # same margin as the line-drawing videos; the whole map field, contained
    k = min((W - 2 * margin) / field.width, (H - 2 * margin) / field.height)
    fw, fh = int(round(field.width * k)), int(round(field.height * k))
    shown = np.asarray(field.resize((fw, fh), Image.Resampling.LANCZOS), dtype=np.float32)
    ox, oy = (W - fw) // 2, (H - fh) // 2
    # heights on the video grid, from the same (cached) DEM window as the print
    pad = 0.03 * (bbox[2] - bbox[0])
    dem, _ = S.load_dem(region["dem"], (bbox[0] - pad, bbox[1] - pad, bbox[2] + pad, bbox[3] + pad),
                        region.get("dem_res", S.DEM_SOURCES[region["dem"]]["native_res"]))
    z, _, _ = R.resample_to_bbox(dem, fbox, (fbox[2] - fbox[0]) / fw)
    z = R.fill_nan(z).astype(np.float32)
    if z.shape != (fh, fw):
        z = np.asarray(Image.fromarray(z, "F").resize((fw, fh), Image.Resampling.BILINEAR), dtype=np.float32)
    z = ndimage.gaussian_filter(z, 1.5)  # soft, unfrayed front
    # the lakes: the print's flat-water mask (style_relief: same grid, resolution and minimum area),
    # averaged down to the video grid and widened by one pixel to take in the shoreline
    opt = dict(design.get("options", {}))
    for key in [k_ for k_ in opt if k_.endswith("_by_size")]:
        per = opt.pop(key)
        if lead in per:
            opt[key[: -len("_by_size")]] = per[lead]
    wres = opt.get("work_res", dem.res)
    zw, _, _ = R.resample_to_bbox(dem, bbox, wres)
    water = R.flat_water_mask(zw, wres, opt.get("min_lake_m2", 15000)).astype(np.float32)
    lake = np.asarray(Image.fromarray(water, "F").crop((inset * sx / wres, inset * sy / wres, water.shape[1] - inset * sx / wres,
                                                         water.shape[0] - inset * sy / wres))
                      .resize((fw, fh), Image.Resampling.BOX), dtype=np.float32)
    lake = ndimage.maximum_filter(np.clip(lake * 2.0, 0, 1), size=3)
    land = z[lake < 0.5]
    zs = np.sort(land if land.size else z.ravel())
    soft = 0.04 * float(zs[-1] - zs[0])
    bg = R.rgb(pal["paper"] if pal["ink_coverage"] != "none" else pal["paper_screen"]) * 255.0
    canvas = np.empty((H, W, 3), dtype=np.float32)
    canvas[:] = bg

    fdir = OUT / "anim" / did
    if fdir.exists():
        shutil.rmtree(fdir)
    fdir.mkdir(parents=True)
    n_frames = int(seconds * fps)
    hold = int(1.5 * fps)
    lake_start, lake_end = int(0.1 * fps), int(0.9 * fps)
    draw_frames = n_frames - hold - lake_end
    for i in range(n_frames):
        t = min(1.0, max(0.0, (i - lake_start) / max(lake_end - lake_start, 1)))
        a_lake = lake * (t * t * (3 - 2 * t))
        p = min(1.0, max(0.0, (i - lake_end + 1) / max(draw_frames, 1)))
        e = 1.0 - (1.0 - p) ** 1.4  # quick start in the valleys, slowing towards the summits
        # equal map area per unit of time, blended with equal height steps (so the summits still come last)
        q = float(zs[min(len(zs) - 1, int(e * (len(zs) - 1)))])
        level = 0.5 * q + 0.5 * (zs[0] + e * (zs[-1] - zs[0])) - soft + 2 * soft * e
        a = np.clip((level - z) / soft, 0.0, 1.0)
        a = np.maximum(a * a * (3 - 2 * a), a_lake)[..., None]
        canvas[oy:oy + fh, ox:ox + fw] = bg * (1 - a) + shown * a
        Image.fromarray((canvas + 0.5).astype(np.uint8), "RGB").save(fdir / f"f{i:04d}.png")
    return encode_mp4(fdir, PREVIEWS / "anim" / f"{did}.mp4", fps, crf)


# --------------------------------------------------------------------------
# catalog hints for the store (built from the sidecars, so every number is computed)
# --------------------------------------------------------------------------
CATALOG_TITLE = {"contour": "Höhenlinien-Poster: {name}, {elev} m", "lake": "Seetiefen-Poster: {name}",
                 "relief": "Relief-Poster: {name}"}  # brand kit (BRAND.md), generic noun first


def km(v: float) -> str:
    return f"{v / 1000:.1f}".replace(".", ",")


def cmd_hints(_args):
    style = L.Style()
    designs = load_json(PRESETS / "designs.json")["designs"]
    out = []
    for d in designs:
        sides = {sz: PREVIEWS / f"{d['id']}_{sz}.json" for sz in d["sizes"]}
        sides = {sz: load_json(p) for sz, p in sides.items() if p.exists()}
        if not sides:
            continue
        lead = sides[d["sizes"][0]] if d["sizes"][0] in sides else next(iter(sides.values()))
        r, reg = lead["render"], lead["region"]
        bbox = reg["bbox_lv95"]
        summits = lead["summits"]
        elev = L.fmt_num(summits[0]["height_m"]) if summits else ""
        name = d.get("name", reg["name"])
        facts = [{"label": "Ausschnitt", "value": f"{km(bbox[2] - bbox[0])} × {km(bbox[3] - bbox[1])} km, Norden oben",
                  "source": "map frame (LV95) of the 50x70 print"}]
        for s_ in summits:
            facts.append({"label": "Gipfel", "value": f"{s_['name']} {L.fmt_num(s_['height_m'])} m ü. M.",
                          "lv95": s_["lv95"], "source": s_["source"]})
        if lead.get("fixpunkt_lv95"):
            e, n = lead["fixpunkt_lv95"]
            facts.append({"label": "Koordinaten" + (" (tiefste Stelle)" if d["style"] == "lake" else ""),
                          "value": coords_text(e, n), "lv95": [round(e), round(n)],
                          "source": "LV95 position converted to WGS84 with pyproj (EPSG:2056 -> EPSG:4326)"})
        if d["style"] == "contour":
            facts.append({"label": "Höhenlinien", "value": f"alle {L.fmt_num(r['contour_interval_m'])} m, "
                          f"Zählkurven alle {L.fmt_num(r['index_interval_m'])} m", "source": "design parameter"})
        if d["style"] == "lake":
            facts += [
                {"label": "Grösste Tiefe", "value": f"{L.fmt_num(r['max_depth_m'])} m ({r['max_depth_m']:.1f} m)",
                 "source": "computed: water level minus lowest swissBATHY3D lake-floor point"},
                {"label": "Seespiegel", "value": f"{L.fmt_num(r['water_level_m'])} m ü. M. ({r['water_level_m']:.2f} m)",
                 "source": "computed: most frequent swissALTI3D height on the lake surface (survey date, not a mean level)"},
                {"label": "Seefläche", "value": f"{r['lake_area_km2']:.1f} km²".replace(".", ","),
                 "source": "computed from the swissBATHY3D lake mask (4 m grid)"},
                {"label": "Tiefenlinien", "value": f"alle {L.fmt_num(r['isobath_interval_m'])} m", "source": "design parameter"},
                {"label": "Datenabdeckung", "value": f"swissBATHY3D deckt den ganzen See ab; {r['shoreline_next_to_nodata_pct']} % "
                 "der Uferlinie grenzen an Datenlücken (Häfen, Flussmündungen, < 6 m tief)",
                 "source": "coverage check in the generator (sidecar render.shoreline_next_to_nodata_pct)"}]
        if d["style"] == "relief":
            facts += [
                {"label": "Fläche", "value": f"{L.fmt_num(r['area_km2'])} km²", "source": "map frame (LV95)"},
                {"label": "Höhen im Ausschnitt", "value": f"{L.fmt_num(r['z_min_m'])}–{L.fmt_num(r['z_max_m'])} m ü. M.",
                 "source": "computed from swissALTIRegio (10 m grid); official spot heights can differ by a few metres"},
                {"label": "Beleuchtung", "value": f"Licht aus {light_from(r['light_azimuth_deg'])}, "
                 f"{r['light_altitude_deg']}° über dem Horizont", "source": "palette (brand kit)"}]
        sizes = []
        for sz, sc in sides.items():
            o = sc["outputs"]["print_png"]
            sizes.append({"size": sz, "trim_mm": o["trim_mm"], "with_bleed_mm": o["with_bleed_mm"], "px": o["px"],
                          "dpi": o["dpi"], "map_scale": sc["region"]["map_scale"],
                          "print_file": "products/map-art/" + o["path"], "print_sha256": o["sha256"],
                          "pdf": ("products/map-art/" + sc["outputs"]["print_pdf"]["path"]) if "print_pdf" in sc["outputs"] else None,
                          "sidecar": f"products/map-art/previews/{d['id']}_{sz}.json"})
        imgs = {}
        po = lead["outputs"]
        if "preview" in po:
            imgs["flat_render"] = {"path": "products/map-art/" + po["preview"]["path"], "px": po["preview"]["px"],
                                   "bytes": po["preview"]["bytes"], "kind": "illustration",
                                   "caption_de": f"Digitale Ansicht der Druckdatei ({lead['size'].replace('x', ' × ')} cm)",
                                   "background": "#E8ECEA"}
        if "detail_preview" in po:
            imgs["detail"] = {"path": "products/map-art/" + po["detail_preview"]["path"], "px": po["detail_preview"]["px"],
                              "bytes": po["detail_preview"]["bytes"], "kind": "illustration",
                              "caption_de": "Ausschnitt der Druckdatei in Originalgrösse (10 × 10 cm)"}
        if "review_named_preview" in po:
            imgs["named_review_only"] = {"path": "products/map-art/" + po["review_named_preview"]["path"],
                                         "note": po["review_named_preview"]["note"]}
        mp4 = PREVIEWS / "anim" / f"{d['id']}.mp4"
        if mp4.exists():
            imgs["animation"] = {"path": f"products/map-art/previews/anim/{d['id']}.mp4", "px": [1080, 1350],
                                 "bytes": mp4.stat().st_size, "kind": "video",
                                 "caption_de": ("Animation: erst die Seen, dann das Relief der Druckdatei von den Tälern "
                                                "bis zu den Gipfeln" if d["style"] == "relief" else
                                                "Animation: die Linien der Druckdatei werden nacheinander gezeichnet")}
        pal = style.palettes[lead["look"]["palette"]]
        names = sorted({name} | {s_["name"] for s_ in summits})
        out.append({
            "id": d["id"], "status": "hold" if d.get("hold") else "draft", "hold_reason": d.get("hold_reason"),
            "product": d.get("product"), "style": d["style"],
            "palette": {"id": lead["look"]["palette"], "name_de": pal.get("name_de"), "print_risk": pal.get("print_risk")},
            "catalog_title": CATALOG_TITLE[d["style"]].format(name=name, elev=elev),
            "subtitle": " · ".join(x for x in (d.get("area"), f"{elev} m ü. M." if elev else None,
                                              f"max. {L.fmt_num(r['max_depth_m'])} m tief" if "max_depth_m" in r else None) if x),
            "trademark": {"swissreg_cleared": bool(d.get("swissreg_cleared")), "names_to_check": names,
                          "rule": "Until cleared (owner task T4), the poster shows coordinates instead of the name; "
                                  "the catalog title uses the name only after the same check."},
            "poster_text": lead["text"],
            "facts": facts,
            "images": imgs,
            "sizes": sizes,
            "attribution": {"on_print": lead["attribution"]["on_print"], "store_text": lead["attribution"]["store_text"]},
            "data_sources": [{"dataset": p_["dataset"], "collection": p_.get("collection"),
                              "stac_items": len(p_.get("stac_items", [])), "stac_items_sample": p_.get("stac_items", [])[:3],
                              "versions": p_.get("versions"), "retrieved": p_.get("retrieved")} for p_ in lead["data_sources"]],
        })
    doc = {
        "_doc": "Store-facing hints per poster design, generated by 'python generate.py hints' from the sidecars in "
                "previews/. Every number is computed from swisstopo data or is a design parameter; sources are given "
                "per fact. Image paths are stable. Titles follow the brand kit (generic noun first). Place names are "
                "not cleared yet (Swissreg, owner task T4): the posters show coordinates until then.",
        "generator": {"version": GENERATOR_VERSION, "style": style.origin},
        "store_attribution_default": "Höhendaten: swissALTI3D © swisstopo. Seegrund: swissBATHY3D © swisstopo. "
                                     "Niton ist unabhängig und steht in keiner Verbindung zu swisstopo.",
        "designs": out,
    }
    (ROOT / "catalog-hints.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"catalog-hints.json: {len(out)} designs")


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------
def cmd_fetch_fonts(_args):
    dest = ROOT / "cache" / "fonts"
    dest.mkdir(parents=True, exist_ok=True)
    for name, url in L.FONT_SOURCES.items():
        p = dest / name
        if not p.exists():
            print(f"  {url}")
            req = urllib.request.Request(url, headers={"User-Agent": "map-art-generator/1.1"})
            p.write_bytes(urllib.request.urlopen(req, timeout=60).read())
        got = S.sha256_file(p)
        if FONT_SHA256.get(name) and got != FONT_SHA256[name]:
            raise SystemExit(f"checksum mismatch for {name}: {got}")
        print(f"ok {name} {got[:12]}")


def cmd_list(_args):
    regions = load_json(PRESETS / "regions.json")["regions"]
    style = L.Style()
    print("style:    ", style.origin)
    print("palettes: ", ", ".join(style.palettes), f"(default {style.default_palette})")
    print("regions:  ", ", ".join(regions))
    print("sizes:    ", ", ".join(f"{k} cm" for k in SIZES), f"(+{BLEED_MM:g} mm bleed, {DPI} dpi)")
    print("styles:    contour, lake, relief")
    for d in load_json(PRESETS / "designs.json")["designs"]:
        flag = " [hold]" if d.get("hold") else ""
        print(f"design:   {d['id']:38s} {d['style']:8s} {d.get('palette') or style.default_palette:12s} "
              f"{','.join(d['sizes'])}{flag}")


def selected_designs(args):
    for d in load_json(PRESETS / "designs.json")["designs"]:
        if args.only and d["id"] not in args.only:
            continue
        if d.get("hold") and not getattr(args, "include_held", False) and not args.only:
            print(f"[{d['id']}] held: {d.get('hold_reason', '')}")
            continue
        yield d


def cmd_all(args):
    regions = load_json(PRESETS / "regions.json")["regions"]
    style = L.Style()
    n = 0
    for d in selected_designs(args):
        for i, size in enumerate(d["sizes"]):
            if args.sizes and size not in args.sizes:
                continue
            render(d, size, regions, style, write_pdf=not args.no_pdf, previews=(i == 0))
            n += 1
    print(f"rendered {n} print files")


def cmd_export_web(args):
    """Poster-only web images for a store, made from the lead-size print files in out/.

    Per design: <dest>/<id>.webp (bleed trimmed, paper in its screen tone, --height px high),
    <dest>/<id>-card.webp (--card-height px high) and <dest>/<id>-detail.webp (copy of the
    1:1 detail crop in previews/). The store draws its own wall behind the poster, so these
    carry no background. Run 'all' first: a design without its print file is skipped.
    """
    style = L.Style()
    dest = Path(args.dest).resolve()
    dest.mkdir(parents=True, exist_ok=True)
    n = 0
    for d in selected_designs(args):
        did, lead = d["id"], d["sizes"][0]
        png, detail = OUT / f"{did}_{lead}.png", PREVIEWS / f"{did}_detail.webp"
        if not png.exists() or not detail.exists():
            print(f"[{did}] skipped: run 'generate.py all --only {did}' first (needs {png.name} and {detail.name})")
            continue
        pal = style.flat_palette(d.get("palette") or style.default_palette)
        with Image.open(png) as im:
            b = int(round(BLEED_MM / 25.4 * DPI))
            poster = L.screen_tone(im.convert("RGB").crop((b, b, im.width - b, im.height - b)), pal)
        for suffix, h, budget in (("", args.height, 260_000), ("-card", args.card_height, 75_000)):
            w = int(round(h * poster.width / poster.height))
            data = save_webp(poster.resize((w, h), Image.Resampling.LANCZOS), dest / f"{did}{suffix}.webp", budget)
            print(f"[{did}] {did}{suffix}.webp {w}x{h} {len(data) // 1000} kB")
        (dest / f"{did}-detail.webp").write_bytes(detail.read_bytes())
        n += 1
    print(f"exported {n} designs to {dest}")


def cmd_animate(args):
    regions = load_json(PRESETS / "regions.json")["regions"]
    style = L.Style()
    for d in selected_designs(args):
        if d["style"] in ("contour", "lake"):
            print(f"[{d['id']}] animation")
            animate(d, regions, style, seconds=args.seconds)
        elif d["style"] == "relief":
            print(f"[{d['id']}] relief reveal animation (from the print file)")
            animate_relief(d, regions, style, seconds=args.seconds)


def cmd_render(args):
    regions = load_json(PRESETS / "regions.json")["regions"]
    style = L.Style()
    design = {"id": args.id, "style": args.style, "palette": args.palette, "sizes": [args.size],
              "title_mode": args.title_mode, "options": json.loads(args.options)}
    if args.name:
        design["name"] = args.name
    if args.area:
        design["area"] = args.area
    if args.interval:
        design["options"]["interval_m"] = args.interval
    if args.region:
        design["region"] = args.region
    else:
        if args.bbox_lv95:
            x0, y0, x1, y1 = map(float, args.bbox_lv95.split(","))
        elif args.bbox_wgs84:
            lo0, la0, lo1, la1 = map(float, args.bbox_wgs84.split(","))
            xs, ys = S.wgs84_to_lv95([lo0, lo1, lo0, lo1], [la0, la0, la1, la1])
            x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
        else:
            raise SystemExit("give --region, --bbox-lv95 or --bbox-wgs84")
        dem = args.dem or (None if args.style == "lake" else "swissalti3d")
        design["region_inline"] = {
            "name": args.name or "", "area": args.area or "", "center": [(x0 + x1) / 2, (y0 + y1) / 2],
            "min_w_m": x1 - x0, "min_h_m": y1 - y0, "dem": dem,
            "dem_res": args.dem_res or {"swissalti3d": 4.0, "swissaltiregio": 10.0, None: 4.0}[dem],
            "lakes": args.lakes.split(",") if args.lakes else [],
            "summits": args.summits.split(",") if args.summits else [],
            "level_probe": [float(v) for v in args.level_probe.split(",")] if args.level_probe else None}
        if args.style == "lake" and not design["region_inline"]["lakes"]:
            raise SystemExit("--style lake needs --lakes (swissBATHY3D lake ids) and --level-probe E,N")
    if args.style == "contour" and "interval_m" not in design["options"]:
        design["options"]["interval_m"] = 20
    render(design, args.size, regions, style, write_pdf=not args.no_pdf, previews=True)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("fetch-fonts", help="download the pinned OFL fallback fonts into cache/fonts")
    sub.add_parser("list", help="list presets")
    a = sub.add_parser("all", help="render the designs in presets/designs.json")
    a.add_argument("--only", nargs="*", help="design ids")
    a.add_argument("--sizes", nargs="*", choices=list(SIZES))
    a.add_argument("--no-pdf", action="store_true")
    a.add_argument("--include-held", action="store_true", help="also render designs marked hold")
    sub.add_parser("hints", help="write catalog-hints.json from the sidecars in previews/")
    ex = sub.add_parser("export-web", help="poster-only store images (main, card, detail) from the print files in out/")
    ex.add_argument("--dest", required=True, help="target folder, e.g. ../../stores/niton/public/images/posters")
    ex.add_argument("--only", nargs="*", help="design ids")
    ex.add_argument("--include-held", action="store_true")
    ex.add_argument("--height", type=int, default=1200, help="main image height in px")
    ex.add_argument("--card-height", type=int, default=784, help="card image height in px")
    an = sub.add_parser("animate", help="animation (frames + MP4): line drawing for contour and lake designs, "
                                       "a low-to-high reveal of the print file for relief designs")
    an.add_argument("--only", nargs="*", help="design ids")
    an.add_argument("--seconds", type=float, default=8.0)
    an.add_argument("--include-held", action="store_true")
    r = sub.add_parser("render", help="render one ad-hoc design")
    r.add_argument("--id", required=True, help="output name, e.g. my-niesen")
    r.add_argument("--region", help="named region from presets/regions.json")
    r.add_argument("--bbox-lv95", help="xmin,ymin,xmax,ymax in LV95 metres")
    r.add_argument("--bbox-wgs84", help="lon_min,lat_min,lon_max,lat_max")
    r.add_argument("--dem", choices=list(S.DEM_SOURCES),
                   help="elevation source; default swissalti3d (contour, relief) or none (lake: level from --level-probe)")
    r.add_argument("--dem-res", type=float, help="swissalti3d: 2 or 4; swissaltiregio: 10, 40 or 80")
    r.add_argument("--lakes", help="comma-separated swissBATHY3D lake ids (style lake)")
    r.add_argument("--level-probe", help="E,N (LV95) of a point on the lake, for the water level")
    r.add_argument("--summits", help="comma-separated official summit names (swissNAMES3D)")
    r.add_argument("--style", default="contour", choices=["contour", "relief", "lake"])
    r.add_argument("--size", default="50x70", choices=list(SIZES))
    r.add_argument("--palette", help="brand palette id (default: the brand's default)")
    r.add_argument("--title-mode", choices=["name", "coordinates"], default="coordinates")
    r.add_argument("--name", help="place name for the title (title_mode name)")
    r.add_argument("--area", help="region text for the secondary line")
    r.add_argument("--interval", type=float, help="contour interval in metres")
    r.add_argument("--options", default="{}", help='JSON style options, e.g. \'{"smooth_m": 12}\'')
    r.add_argument("--no-pdf", action="store_true")
    args = ap.parse_args(argv)
    {"fetch-fonts": cmd_fetch_fonts, "list": cmd_list, "all": cmd_all, "render": cmd_render,
     "animate": cmd_animate, "hints": cmd_hints, "export-web": cmd_export_web}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())

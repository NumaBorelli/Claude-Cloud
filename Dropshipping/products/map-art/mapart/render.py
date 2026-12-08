"""Map-field rendering: turns elevation / bathymetry grids into an RGB image.

Everything is drawn in LV95 metres on a matplotlib Agg canvas whose pixel size is
the physical map field at print resolution, so line weights are given in
millimetres (brand kit: absolute mm per poster size).
"""
from __future__ import annotations

import numpy as np
from matplotlib import colors as mcolors
from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.collections import LineCollection
from matplotlib.figure import Figure
from PIL import Image
from scipy import ndimage

MM_TO_PT = 72.0 / 25.4


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------
def rgb(c) -> np.ndarray:
    return np.array(mcolors.to_rgb(c), dtype=np.float32)


def fill_nan(z: np.ndarray) -> np.ndarray:
    """Replace NaN with the nearest valid value (for filtering at data edges)."""
    m = ~np.isfinite(z)
    if not m.any():
        return z
    idx = ndimage.distance_transform_edt(m, return_distances=False, return_indices=True)
    return z[tuple(idx)]


def smooth(z: np.ndarray, sigma_cells: float) -> np.ndarray:
    if sigma_cells <= 0:
        return fill_nan(z)
    return ndimage.gaussian_filter(fill_nan(z), sigma_cells, mode="nearest")


def resample_to_bbox(grid, bbox, res):
    """Bilinear resample of a Grid onto a regular grid covering bbox at res (cell centres)."""
    xmin, ymin, xmax, ymax = bbox
    w = int(round((xmax - xmin) / res))
    h = int(round((ymax - ymin) / res))
    xs = xmin + (np.arange(w) + 0.5) * res
    ys = ymax - (np.arange(h) + 0.5) * res
    cols = (xs - grid.x0) / grid.res - 0.5
    rows = (grid.y0 - ys) / grid.res - 0.5
    rr, cc = np.meshgrid(rows, cols, indexing="ij")
    src = grid.data
    valid = np.isfinite(src)
    filled = fill_nan(src) if not valid.all() else src
    out = ndimage.map_coordinates(filled, [rr, cc], order=1, mode="nearest").astype(np.float32)
    if not valid.all():
        vm = ndimage.map_coordinates(valid.astype(np.float32), [rr, cc], order=1, mode="constant", cval=0)
        out[vm < 0.5] = np.nan
    return out, xs, ys


def hillshade(z: np.ndarray, res: float, azimuths=(315,), weights=(1.0,), altitude=45.0, zf=1.0):
    """Lambertian hillshade in [0, 1]; multi-directional when several azimuths are given."""
    zz = fill_nan(z) * zf
    gy, gx = np.gradient(zz, res)  # gy: change per row (southwards)
    nx, ny, nz = -gx, gy, np.ones_like(zz)  # surface normal in (east, north, up)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz)
    alt = np.radians(altitude)
    out = np.zeros_like(zz)
    for az, w in zip(azimuths, weights):
        a = np.radians(az)
        lx, ly, lz = np.sin(a) * np.cos(alt), np.cos(a) * np.cos(alt), np.sin(alt)
        out += w * np.clip((nx * lx + ny * ly + nz * lz) / norm, 0, 1)
    return out / float(sum(weights))


def ramp(values: np.ndarray, stops: list) -> np.ndarray:
    """Piecewise-linear colour ramp: stops = [[value, colour], ...] -> (..., 3) floats."""
    vs = np.array([s[0] for s in stops], dtype=np.float32)
    cs = np.stack([rgb(s[1]) for s in stops])
    v = np.clip(values, vs[0], vs[-1])
    out = np.empty(np.shape(values) + (3,), dtype=np.float32)
    for k in range(3):
        out[..., k] = np.interp(v, vs, cs[:, k])
    return out


def ramp_colour(t: float, colours: list) -> str:
    """Colour at t in [0, 1] along an evenly spaced list of hex colours."""
    stops = [[i / (len(colours) - 1), c] for i, c in enumerate(colours)]
    return mcolors.to_hex(ramp(np.array([t], dtype=np.float32), stops)[0])


def flat_water_mask(z: np.ndarray, res: float, min_area_m2: float = 20000.0) -> np.ndarray:
    """Water surfaces in swisstopo terrain models are perfectly flat: find large flat patches."""
    gy, gx = np.gradient(fill_nan(z))
    flat = (np.abs(gx) < 1e-3) & (np.abs(gy) < 1e-3) & np.isfinite(z)
    flat = ndimage.binary_opening(flat, iterations=1)
    lab, n = ndimage.label(flat)
    if n == 0:
        return np.zeros_like(flat)
    sizes = ndimage.sum(flat, lab, index=np.arange(1, n + 1))
    keep = np.zeros(n + 1, dtype=bool)
    keep[1:] = sizes * res * res >= min_area_m2
    return keep[lab]


def split_levels(lv: np.ndarray, step: float, every: int):
    is_index = np.isclose(np.mod(lv + 1e-6, step * every), 0, atol=1e-3)
    return lv[~is_index], lv[is_index]


class MapCanvas:
    """A matplotlib canvas mapped 1:1 onto the LV95 bbox, sized in print pixels."""

    def __init__(self, bbox, width_px: int, height_px: int, dpi: int, background):
        self.bbox, self.dpi = bbox, dpi
        self.w, self.h = width_px, height_px
        self.fig = Figure(figsize=(width_px / dpi, height_px / dpi), dpi=dpi)
        self.fig.patch.set_facecolor(background)
        self.ax = self.fig.add_axes([0, 0, 1, 1])
        self.ax.set_axis_off()
        self.ax.set_xlim(bbox[0], bbox[2])
        self.ax.set_ylim(bbox[1], bbox[3])
        self.ax.set_facecolor(background)
        self.ax.set_aspect("auto")
        # ground metres per paper metre (map scale denominator)
        self.scale = (bbox[2] - bbox[0]) / (width_px / dpi * 0.0254)

    def image(self, rgb_arr: np.ndarray, z=0):
        """Place an RGB float image (rows north->south) covering the full bbox."""
        img = Image.fromarray((np.clip(rgb_arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
        img = img.resize((self.w, self.h), Image.Resampling.LANCZOS)
        self.ax.imshow(np.asarray(img), extent=(self.bbox[0], self.bbox[2], self.bbox[1], self.bbox[3]),
                       interpolation="nearest", zorder=z, origin="upper")

    def contours(self, xs, ys, z, levels, colors, width_mm, alpha=1.0, z_order=2):
        if len(levels) == 0:
            return None
        if isinstance(colors, str):
            colors = [colors]
        cs = self.ax.contour(xs, ys, z, levels=levels, colors=colors, linewidths=width_mm * MM_TO_PT,
                             alpha=alpha, zorder=z_order, antialiased=True)
        cs.set_capstyle("round")
        cs.set_joinstyle("round")
        return cs

    def lines(self, coords_list, color, width_mm, alpha=1.0, dashes=None, z_order=3):
        if not coords_list:
            return
        lc = LineCollection(coords_list, colors=[color], linewidths=width_mm * MM_TO_PT, alpha=alpha,
                            zorder=z_order, capstyle="butt" if dashes else "round", joinstyle="round")
        if dashes:
            lc.set_linestyle((0, [d / max(width_mm, 1e-6) for d in dashes]))
        self.ax.add_collection(lc)

    def to_image(self) -> Image.Image:
        canvas = FigureCanvasAgg(self.fig)
        canvas.draw()
        buf = np.asarray(canvas.buffer_rgba())
        return Image.fromarray(buf[..., :3].copy(), "RGB")


# --------------------------------------------------------------------------
# styles
# --------------------------------------------------------------------------
def _clean_drop(mask: np.ndarray, cell_mm: float, min_mm: float) -> np.ndarray:
    """Where lines are left out: closed (no kept slivers between dropped patches) and without patches
    smaller than min_mm x min_mm on paper, so the kept/dropped boundary never chops lines into dashes."""
    mask = ndimage.binary_closing(mask, iterations=3)
    lab, n = ndimage.label(mask)
    if n:
        sizes = ndimage.sum(mask, lab, index=np.arange(1, n + 1))
        keep = np.zeros(n + 1, dtype=bool)
        keep[1:] = sizes * cell_mm * cell_mm >= min_mm * min_mm
        mask = keep[lab]
    return ndimage.binary_dilation(mask, iterations=1)


def contour_levels(dem, bbox, opt: dict, lines: dict, scale: float) -> dict:
    """Smoothed elevation, contour levels and the masks for lines that would merge (shared by the
    poster and the drawing animation)."""
    res = opt.get("work_res", dem.res)
    z, xs, ys = resample_to_bbox(dem, bbox, res)
    zs = smooth(z, opt.get("smooth_m", 8.0) / res)
    zmin, zmax = float(np.nanmin(zs)), float(np.nanmax(zs))
    step = float(opt["interval_m"])
    every = opt.get("index_every", lines["index_every"])
    lv = np.arange(np.ceil(zmin / step) * step, zmax, step)
    minor, index = split_levels(lv, step, every)
    # horizontal distance between neighbouring lines, in mm on paper
    gy, gx = np.gradient(smooth(z, opt.get("gap_smooth_m", 20.0) / res), res)
    gap_minor = step / np.maximum(np.hypot(gx, gy), 1e-6) / scale * 1000.0
    cell_mm = res / scale * 1000.0  # size of one grid cell on paper
    drop_minor = _clean_drop(gap_minor < lines["min_gap"], cell_mm, min_mm=2.0)
    drop_index = _clean_drop(gap_minor * every < lines["index"] + 0.25, cell_mm, min_mm=3.0)
    return {"res": res, "xs": xs, "ys": ys, "zs": zs, "zmin": zmin, "zmax": zmax, "step": step, "every": every,
            "minor": minor, "index": index, "z_minor": np.where(drop_minor, np.nan, zs),
            "z_index": np.where(drop_index, np.nan, zs), "drop_minor": drop_minor, "drop_index": drop_index}


def level_colours(levels, default, pal, zmin, zmax):
    ramp_c = pal.get("elevation_ramp")
    if not ramp_c:
        return default
    return [ramp_colour((v - zmin) / max(zmax - zmin, 1), ramp_c) for v in levels]


def style_contour(cv: MapCanvas, dem, pal: dict, opt: dict, lines: dict) -> dict:
    """Contour lines: minor + every n-th index line. Minor lines are left out where they would come
    closer than the brand's minimum gap (steep faces), so cliffs never turn into a black mass."""
    c = contour_levels(dem, cv.bbox, opt, lines, cv.scale)
    cv.contours(c["xs"], c["ys"], c["z_minor"], c["minor"],
                level_colours(c["minor"], pal["contour"], pal, c["zmin"], c["zmax"]), lines["minor"])
    cv.contours(c["xs"], c["ys"], c["z_index"], c["index"],
                level_colours(c["index"], pal["contour_index"], pal, c["zmin"], c["zmax"]), lines["index"],
                z_order=2.1)
    return {"contour_interval_m": c["step"], "index_interval_m": c["step"] * c["every"], "z_min_m": c["zmin"],
            "z_max_m": c["zmax"], "smooth_m": opt.get("smooth_m", 8.0), "work_res_m": c["res"],
            "minor_lines_dropped_pct": round(100.0 * float(c["drop_minor"].mean()), 2),
            "index_lines_dropped_pct": round(100.0 * float(c["drop_index"].mean()), 2),
            "line_mm": {"minor": lines["minor"], "index": lines["index"]}}


def style_relief(cv: MapCanvas, dem, pal: dict, opt: dict, lines: dict, trails=None) -> dict:
    """Shaded relief: the palette's light direction, its shadow colour at its opacity, untinted light
    slopes (tinted only if the palette has an elevation ramp), flat water in the palette's water colour."""
    res = opt.get("work_res", dem.res)
    z, xs, ys = resample_to_bbox(dem, cv.bbox, res)
    zr = smooth(z, opt.get("relief_smooth_m", 6.0) / res)
    az = pal.get("light_az", 315)
    alt = pal.get("light_alt", 40)
    hs = hillshade(zr, res, azimuths=(az, az - 45, az + 30, az - 90), weights=(0.6, 0.2, 0.12, 0.08),
                   altitude=alt, zf=opt.get("exaggeration", 1.4))
    zmin, zmax = float(np.nanmin(z)), float(np.nanmax(z))
    paper = rgb(pal["paper"])
    if pal.get("elevation_ramp") and opt.get("tint", True):
        t = (fill_nan(z) - zmin) / max(zmax - zmin, 1)
        er = pal["elevation_ramp"]
        tint = ramp(t, [[i / (len(er) - 1), c] for i, c in enumerate(er)])
        k = opt.get("tint_strength", 0.25)
        base = paper * (1 - k) + tint * k
    else:
        base = np.broadcast_to(paper, z.shape + (3,)).copy()
    flat = np.sin(np.radians(alt))  # shade value of level ground
    t = hs - flat
    s_amt = np.clip(-t / max(flat, 1e-3), 0, 1) ** opt.get("shadow_gamma", 0.85)
    s_amt = np.clip(s_amt + opt.get("ambient", 0.06), 0, 1) * pal.get("shadow_opacity", 0.55)
    l_amt = np.clip(t / max(1 - flat, 1e-3), 0, 1) * opt.get("light_strength", 0.5)
    shadow, light = rgb(pal["relief_shadow"]), rgb(pal["relief_light"])
    img = base * (1 - s_amt[..., None]) + shadow * s_amt[..., None]
    img = img * (1 - l_amt[..., None]) + light * l_amt[..., None]
    water = flat_water_mask(z, res, opt.get("min_lake_m2", 15000))
    if water.any():
        img[water] = rgb(pal["water"])
    cv.image(img)
    rz, cz = np.unravel_index(np.nanargmax(z), z.shape)
    info = {"z_min_m": zmin, "z_max_m": zmax, "z_max_lv95": [float(xs[cz]), float(ys[rz])],
            "work_res_m": res, "water_px": int(water.sum()),
            "light_azimuth_deg": az, "light_altitude_deg": alt,
            "area_km2": (cv.bbox[2] - cv.bbox[0]) * (cv.bbox[3] - cv.bbox[1]) / 1e6}
    if water.any():
        wm = ndimage.gaussian_filter(water.astype(np.float32), 0.8)
        cv.contours(xs, ys, wm, [0.5], pal["shore"], lines["depth"], alpha=0.7, z_order=2.5)
    if trails:  # capability kept from the demoted hiking map; not used by the current designs
        for kind, dash in (("Wanderweg", None), ("Bergwanderweg", (1.4, 0.7)), ("Alpinwanderweg", (0.5, 0.7))):
            cv.lines([cc for k, cc in trails if k == kind], pal["accent"], 0.3, dashes=dash, z_order=4)
    return info


def lake_model(bathy, dem, level_m, bbox, opt: dict) -> dict:
    """Lake mask, per-lake water level and depth on a regular grid (shared by poster and animation)."""
    res = opt.get("work_res", bathy.res)
    bed, xs, ys = resample_to_bbox(bathy, bbox, res)
    covered = np.isfinite(bed)
    zdem = resample_to_bbox(dem, bbox, res)[0] if dem is not None else None
    # swissBATHY3D tiles also carry a strip of shore terrain above the water level, so the lake is
    # "lake floor below the water level". One level per connected lake (lakes in a frame can differ).
    lab, nlab = ndimage.label(covered)
    levels = np.full(bed.shape, np.nan, dtype=np.float32)
    for k in range(1, nlab + 1):
        comp = lab == k
        lv_k = level_m
        if zdem is not None:
            vals = zdem[comp & np.isfinite(zdem)]
            if vals.size:
                u, cnt = np.unique(np.round(vals, 1), return_counts=True)
                lv_k = float(u[np.argmax(cnt)])  # flat water surface = most frequent terrain height
        if lv_k is None:
            raise ValueError("no water level: give a DEM or a level probe")
        levels[comp] = lv_k
    below = covered & (bed < levels - 0.05)
    lab2, n2 = ndimage.label(below)
    sizes = ndimage.sum(below, lab2, index=np.arange(1, n2 + 1)) if n2 else np.array([])
    keep = np.zeros(n2 + 1, dtype=bool)
    keep[1:] = sizes * res * res >= opt.get("min_lake_m2", 50000)
    lake = keep[lab2]
    # Cartographic generalisation of the shoreline: piers, boat slips, harbour mouths and canal
    # stubs narrower than about 2 x shore_generalise_m (0.5 mm at 1:50 000) would print as frayed
    # loops. Closing fills them from the water side, opening drops thin water fingers. Cells added
    # by the closing without lake-floor data get depth 0 (shallowest tone).
    g_cells = int(round(float(opt.get("shore_generalise_m", 12.0)) / res))
    if g_cells >= 1:
        yy, xx = np.ogrid[-g_cells:g_cells + 1, -g_cells:g_cells + 1]
        disk = xx * xx + yy * yy <= g_cells * g_cells
        lake = ndimage.binary_closing(lake, structure=disk, border_value=0)
        lake = ndimage.binary_opening(lake, structure=disk, border_value=0)
        lab3, n3 = ndimage.label(lake)
        if n3:
            sizes3 = ndimage.sum(lake, lab3, index=np.arange(1, n3 + 1))
            keep3 = np.zeros(n3 + 1, dtype=bool)
            keep3[1:] = sizes3 * res * res >= opt.get("min_lake_m2", 50000)
            lake = keep3[lab3]
    depth = np.where(lake, np.nan_to_num(np.clip(levels - bed, 0, None), nan=0.0), np.nan)
    dz = smooth(np.where(lake, depth, 0.0).astype(np.float32), opt.get("smooth_m", 8.0) / res)
    dz[~lake] = np.nan
    return {"res": res, "xs": xs, "ys": ys, "lake": lake, "depth": depth, "dz": dz, "levels": levels, "bed": bed,
            "dmax": float(np.nanmax(depth))}


def style_lake(cv: MapCanvas, bathy, dem, level_m, pal: dict, opt: dict, lines: dict) -> dict:
    """Lake depth print: depth ramp from shallow to deep, isobaths, shoreline, bare land."""
    m = lake_model(bathy, dem, level_m, cv.bbox, opt)
    lake, depth, dmax, xs, ys, res = m["lake"], m["depth"], m["dmax"], m["xs"], m["ys"], m["res"]
    land = np.ones(lake.shape + (3,), dtype=np.float32) * rgb(pal["paper"])
    t = np.clip(np.nan_to_num(depth) / dmax, 0, 1) ** opt.get("depth_gamma", 0.8)
    cv.image(np.where(lake[..., None], ramp(t, pal["depth"]), land))
    step = float(opt.get("isobath_m", 10.0))
    lv = np.arange(step, dmax, step)
    cv.contours(xs, ys, m["dz"], lv, pal["isobath"], lines["depth"], alpha=pal.get("isobath_alpha", 0.55),
                z_order=3)
    shore = ndimage.gaussian_filter(lake.astype(np.float32), 1.0)
    cv.contours(xs, ys, shore, [0.5], pal["shore"], lines["shore"], z_order=4)
    r, c = np.unravel_index(np.nanargmax(np.where(lake, depth, -1)), depth.shape)
    # coverage check: shoreline cells next to cells without swissBATHY3D data (holes or partial coverage)
    edge = lake & ~ndimage.binary_erosion(lake)
    nodata_edge = edge & ndimage.binary_dilation(~np.isfinite(m["bed"]), iterations=2)
    ext = np.argwhere(lake)
    (r0, c0), (r1, c1) = ext.min(0), ext.max(0)
    return {"water_level_m": float(np.nanmax(m["levels"][lake])),
            "lake_levels_m": sorted({round(float(v), 2) for v in np.unique(m["levels"][lake]) if np.isfinite(v)}),
            "max_depth_m": dmax, "deepest_point_lv95": [float(xs[c]), float(ys[r])],
            "lake_bbox_lv95": [float(xs[c0] - res / 2), float(ys[r1] - res / 2), float(xs[c1] + res / 2),
                               float(ys[r0] + res / 2)],
            "lake_area_km2": float(lake.sum() * res * res / 1e6), "isobath_interval_m": step, "work_res_m": res,
            "shoreline_cells": int(edge.sum()),
            "shoreline_next_to_nodata_pct": round(100.0 * float(nodata_edge.sum()) / max(int(edge.sum()), 1), 2),
            "line_mm": {"isobath": lines["depth"], "shoreline": lines["shore"]}}

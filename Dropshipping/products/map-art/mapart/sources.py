"""Open-data sources: swisstopo elevation, bathymetry, hiking trails and names.

Every function caches what it downloads under products/map-art/cache/ and
records the source URL, size, SHA-256 and retrieval date in
cache/manifest.json, so a render can cite exactly which files it used.
"""
from __future__ import annotations

import concurrent.futures as cf
import csv
import datetime as dt
import hashlib
import io
import json
import re
import sqlite3
import struct
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from pyproj import Transformer

from .cog import USER_AGENT, HttpRangeFile, RemoteCOG

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache"
STAC = "https://data.geo.admin.ch/api/stac/v0.9"

_TO_WGS = Transformer.from_crs(2056, 4326, always_xy=True)
_TO_LV95 = Transformer.from_crs(4326, 2056, always_xy=True)


def lv95_to_wgs84(e, n):
    return _TO_WGS.transform(e, n)


def wgs84_to_lv95(lon, lat):
    return _TO_LV95.transform(lon, lat)


# --------------------------------------------------------------------------
# cache manifest
# --------------------------------------------------------------------------
def _manifest_path() -> Path:
    return CACHE / "manifest.json"


def _load_manifest() -> dict:
    p = _manifest_path()
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return {}


def _record(key: str, info: dict) -> dict:
    m = _load_manifest()
    if key not in m:
        info = {**info, "retrieved": dt.date.today().isoformat()}
        m[key] = info
        CACHE.mkdir(parents=True, exist_ok=True)
        _manifest_path().write_text(json.dumps(m, indent=1, sort_keys=True), encoding="utf-8")
    return m[key]


def manifest_entry(key: str) -> dict | None:
    return _load_manifest().get(key)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path) -> Path:
    """Download url to dest once (cached)."""
    if dest.exists():
        _record(url, {"file": str(dest.relative_to(ROOT)).replace("\\", "/"), "bytes": dest.stat().st_size,
                      "sha256": sha256_file(dest)})
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    print(f"  downloading {url}")
    with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            f.write(chunk)
    tmp.replace(dest)
    _record(url, {"file": str(dest.relative_to(ROOT)).replace("\\", "/"), "bytes": dest.stat().st_size,
                  "sha256": sha256_file(dest)})
    return dest


def _get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


# --------------------------------------------------------------------------
# grids
# --------------------------------------------------------------------------
class Grid:
    """A north-up raster on LV95: data[row, col], row 0 = north edge."""

    def __init__(self, data: np.ndarray, x0: float, y0: float, res: float):
        self.data, self.x0, self.y0, self.res = data, x0, y0, res

    @property
    def bbox(self):
        h, w = self.data.shape
        return (self.x0, self.y0 - h * self.res, self.x0 + w * self.res, self.y0)


def _empty_grid(bbox, res) -> Grid:
    xmin, ymin, xmax, ymax = bbox
    w = int(round((xmax - xmin) / res))
    h = int(round((ymax - ymin) / res))
    return Grid(np.full((h, w), np.nan, dtype=np.float32), xmin, ymax, res)


def _paste(dst: Grid, arr: np.ndarray, x0: float, y0: float, res: float):
    """Paste arr (same res, grid-aligned) into dst where arr is finite."""
    assert abs(res - dst.res) < 1e-6, (res, dst.res)
    c0 = int(round((x0 - dst.x0) / res))
    r0 = int(round((dst.y0 - y0) / res))
    h, w = arr.shape
    H, W = dst.data.shape
    rs0, cs0 = max(r0, 0), max(c0, 0)
    re_, ce = min(r0 + h, H), min(c0 + w, W)
    if re_ <= rs0 or ce <= cs0:
        return
    sub = arr[rs0 - r0: re_ - r0, cs0 - c0: ce - c0]
    tgt = dst.data[rs0:re_, cs0:ce]
    m = np.isfinite(sub)
    tgt[m] = sub[m]


def _align(bbox, res):
    xmin, ymin, xmax, ymax = bbox
    return (np.floor(xmin / res) * res, np.floor(ymin / res) * res,
            np.ceil(xmax / res) * res, np.ceil(ymax / res) * res)


def _cache_key(*parts) -> str:
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:16]


# --------------------------------------------------------------------------
# DEM sources
# --------------------------------------------------------------------------
DEM_SOURCES = {
    "swissalti3d": {
        "dataset": "swissALTI3D",
        "provider": "Federal Office of Topography swisstopo",
        "collection": "ch.swisstopo.swissalti3d",
        "native_res": 2.0,
        "levels": [2.0, 4.0],
        "licence": "swisstopo OGD terms of use (free use incl. commercial; source reference mandatory)",
        "licence_url": "https://www.swisstopo.admin.ch/ogd-conditions",
        "attribution": "© swisstopo",
    },
    "swissaltiregio": {
        "dataset": "swissALTIRegio",
        "provider": "Federal Office of Topography swisstopo, with third-party data for areas outside Switzerland",
        "collection": "ch.swisstopo.swissaltiregio",
        "native_res": 10.0,
        "levels": [10.0, 40.0, 80.0],
        "url": "https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/swissaltiregio/swissaltiregio_2056_5728.tif",
        "stac_item": "swissaltiregio",
        "licence": "swisstopo OGD terms of use; swissALTIRegio requires its own source reference (see attribution)",
        "licence_url": "https://www.swisstopo.admin.ch/en/height-model-swissaltiregio",
        # Exact wording prescribed by swisstopo for swissALTIRegio 2025+ (see README, "Data licences").
        "attribution": (
            "Bundesamt für Landestopografie swisstopo; Tarquini S., I. Isola, M. Favalli, A. Battistini, "
            "G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size "
            "(Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). "
            "https://doi.org/10.13127/tinitaly/1.1; DGM Österreich, geoland.at; DGM1, Bayerische "
            "Vermessungsverwaltung – www.geodaten.bayern.de; DGM1, Baden-Württemberg: LGL, www.lgl-bw.de, "
            "dl-de/by-2-0; RGEAlti, Institut National de l'information géographique et forestière, données "
            "originales téléchargées sur https://geoservices.ign.fr/rgealti#telechargement5m, mise à jour "
            "du juillet 2023"
        ),
    },
}


def _stac_items(collection: str, bbox_lv95) -> list[dict]:
    xmin, ymin, xmax, ymax = bbox_lv95
    lons, lats = lv95_to_wgs84([xmin, xmax, xmin, xmax], [ymin, ymin, ymax, ymax])
    b = f"{min(lons)},{min(lats)},{max(lons)},{max(lats)}"
    url = f"{STAC}/collections/{collection}/items?bbox={b}&limit=100"
    items = []
    while url:
        d = _get_json(url)
        items += d["features"]
        nxt = [l for l in d.get("links", []) if l.get("rel") == "next"]
        url = nxt[0]["href"] if nxt else None
    return items


def _swissalti3d_tiles(bbox) -> list[tuple[str, str, str, str]]:
    """Latest swissALTI3D 2 m COG per 1 km tile intersecting bbox: (tile, year, url, STAC item id)."""
    latest: dict[str, tuple[str, str, str]] = {}
    for it in _stac_items("ch.swisstopo.swissalti3d", bbox):
        m = re.match(r"swissalti3d_(\d{4})_(\d{4}-\d{4})$", it["id"])
        if not m:
            continue
        year, tile = m.groups()
        e, n = (int(v) * 1000 for v in tile.split("-"))
        if e + 1000 <= bbox[0] or e >= bbox[2] or n + 1000 <= bbox[1] or n >= bbox[3]:
            continue
        href = next((a["href"] for k, a in it["assets"].items() if k.endswith("_2_2056_5728.tif")), None)
        if href and (tile not in latest or year > latest[tile][0]):
            latest[tile] = (year, href, it["id"])
    return sorted((t, y, u, i) for t, (y, u, i) in latest.items())


def _dem_index_path() -> Path:
    return CACHE / "dem" / "index.json"


def _index_cache(cpath: Path, source: str, grid: Grid, files: list[str], retrieved: str):
    ip = _dem_index_path()
    idx = json.loads(ip.read_text(encoding="utf-8")) if ip.exists() else {}
    idx[cpath.name] = {"source": source, "bbox": [float(v) for v in grid.bbox], "res": float(grid.res),
                       "files": files, "retrieved": retrieved}
    ip.write_text(json.dumps(idx, indent=1, sort_keys=True), encoding="utf-8")


def _covering_cache(source: str, bbox, res: float, files: list[str]):
    """A cached grid of the same source and resolution that contains bbox and was built from (a superset
    of) the same source files; returns (cropped Grid, retrieved date, cache file name) or None."""
    ip = _dem_index_path()
    if not ip.exists():
        return None
    idx = json.loads(ip.read_text(encoding="utf-8"))
    for name in sorted(idx):
        e = idx[name]
        b = e["bbox"]
        if (e["source"] != source or abs(e["res"] - res) > 1e-6 or not set(files) <= set(e["files"])
                or b[0] > bbox[0] or b[1] > bbox[1] or b[2] < bbox[2] or b[3] < bbox[3]
                or not (CACHE / "dem" / name).exists()):
            continue
        z = np.load(CACHE / "dem" / name)
        c0 = int(round((bbox[0] - b[0]) / res))
        r0 = int(round((b[3] - bbox[3]) / res))
        w = int(round((bbox[2] - bbox[0]) / res))
        h = int(round((bbox[3] - bbox[1]) / res))
        data = np.array(z["data"][r0:r0 + h, c0:c0 + w])
        return Grid(data, bbox[0], bbox[3], res), e["retrieved"], name
    return None


def load_dem(source: str, bbox, res: float) -> tuple[Grid, dict]:
    """Elevation grid (metres a.s.l.) covering bbox (LV95) at res metres.

    Returns the grid and a provenance dict for the sidecar.
    """
    src = DEM_SOURCES[source]
    if res < src["native_res"]:
        res = src["native_res"]
    bbox = _align(bbox, res)
    if source == "swissalti3d":
        tiles = _swissalti3d_tiles(bbox)
        key = _cache_key(source, bbox, res, [t[2] for t in tiles])
        files = [t[2] for t in tiles]
        items = [t[3] for t in tiles]
        versions = sorted({t[1] for t in tiles})
    else:
        tiles = []
        key = _cache_key(source, bbox, res, src["url"])
        files = [src["url"]]
        items = [src["stac_item"]]
        versions = []
    cpath = CACHE / "dem" / f"{source}_{key}.npz"
    prov = {
        "dataset": src["dataset"], "provider": src["provider"], "collection": src["collection"],
        "resolution_m": res, "bbox_lv95": [float(v) for v in bbox], "stac_items": items, "files": files,
        "versions": versions, "licence": src["licence"], "licence_url": src["licence_url"],
        "attribution": src["attribution"], "access": "HTTP range requests on Cloud-Optimized GeoTIFFs "
        "(data.geo.admin.ch STAC API, no login)",
    }
    if cpath.exists():
        z = np.load(cpath)
        prov["retrieved"] = str(z["retrieved"])
        prov["cache_file"] = cpath.name
        return Grid(z["data"], float(z["x0"]), float(z["y0"]), float(z["res"])), prov
    hit = _covering_cache(source, bbox, res, files)
    if hit is not None:  # crop from a larger cached window instead of downloading again
        grid, retrieved, name = hit
        prov["retrieved"] = retrieved
        prov["cache_file"] = f"{name} (cropped)"
        return grid, prov

    grid = _empty_grid(bbox, res)
    fetched = 0
    if source == "swissalti3d":
        print(f"  swissALTI3D: {len(tiles)} tiles at {res:g} m")

        def read(t):
            cog = RemoteCOG(t[2])
            arr, (x0, y0, rx, _) = cog.read_window(*bbox, res)
            return arr, x0, y0, rx, cog.bytes_fetched

        with cf.ThreadPoolExecutor(max_workers=8) as ex:
            results = list(ex.map(read, tiles))
        for arr, x0, y0, rx, nbytes in results:  # deterministic order (sorted tiles)
            _paste(grid, arr, x0, y0, rx)
            fetched += nbytes
    else:
        cog = RemoteCOG(src["url"])
        arr, (x0, y0, rx, _) = cog.read_window(*bbox, res)
        if abs(rx - res) > 1e-6:
            raise ValueError(f"requested {res} m, COG level is {rx} m; use one of {src['levels']}")
        _paste(grid, arr, x0, y0, rx)
        fetched = cog.bytes_fetched
    print(f"  fetched {fetched / 1e6:.1f} MB")
    retrieved = dt.date.today().isoformat()
    CACHE.joinpath("dem").mkdir(parents=True, exist_ok=True)
    np.savez_compressed(cpath, data=grid.data, x0=grid.x0, y0=grid.y0, res=grid.res, retrieved=retrieved)
    _index_cache(cpath, source, grid, files, retrieved)
    prov["retrieved"] = retrieved
    prov["cache_file"] = cpath.name
    return grid, prov


# --------------------------------------------------------------------------
# swissBATHY3D lake-floor model
# --------------------------------------------------------------------------
def bathy_url(lake: str) -> str:
    return (f"https://data.geo.admin.ch/ch.swisstopo.swissbathy3d/swissbathy3d_{lake}/"
            f"swissbathy3d_{lake}_2056_5728.esriasciigrid.zip")


def _parse_asc(raw: bytes):
    text = raw.decode("ascii", errors="replace")
    head, n = {}, 0
    lines = text.split("\n", 7)
    for i in range(6):
        k, v = lines[i].split()
        head[k.lower()] = float(v)
        n += 1
    body = lines[6] + ("\n" + lines[7] if len(lines) > 7 else "")
    vals = np.array(body.split(), dtype=np.float32)
    nr, nc = int(head["nrows"]), int(head["ncols"])
    arr = vals[: nr * nc].reshape(nr, nc)
    nd = head.get("nodata_value")
    if nd is not None:
        arr[arr == nd] = np.nan
    x0 = head.get("xllcorner", head.get("xllcenter", 0) - head["cellsize"] / 2)
    y0 = head.get("yllcorner", head.get("yllcenter", 0) - head["cellsize"] / 2) + nr * head["cellsize"]
    return arr, x0, y0, head["cellsize"]


def _block_reduce(arr, f):
    """nan-aware mean over f x f blocks (arr shape divisible by f after trimming)."""
    h, w = (arr.shape[0] // f) * f, (arr.shape[1] // f) * f
    a = arr[:h, :w].reshape(h // f, f, w // f, f)
    with np.errstate(invalid="ignore"):
        cnt = np.isfinite(a).sum(axis=(1, 3))
        s = np.nansum(a, axis=(1, 3))
        out = (s / np.maximum(cnt, 1)).astype(np.float32)
    out[cnt < (f * f) / 2] = np.nan  # keep shoreline crisp: require half coverage
    return out


def load_bathy(lakes: list[str], bbox, res: float) -> tuple[Grid, list[dict]]:
    """Lake-floor elevation (m a.s.l.) for the given swissBATHY3D lakes, NaN elsewhere."""
    bbox = _align(bbox, res)
    grid = _empty_grid(bbox, res)
    provs = []
    for lake in lakes:
        url = bathy_url(lake)
        zpath = download(url, CACHE / "raw" / url.rsplit("/", 1)[1])
        key = _cache_key("bathy", lake, res, manifest_entry(url)["sha256"])
        cpath = CACHE / "bathy" / f"{lake}_{key}.npz"
        if cpath.exists():
            z = np.load(cpath)
            lg = Grid(z["data"], float(z["x0"]), float(z["y0"]), float(z["res"]))
        else:
            print(f"  parsing swissBATHY3D {lake} -> {res:g} m")
            with zipfile.ZipFile(zpath) as zf:
                names = sorted(n for n in zf.namelist() if n.lower().endswith(".asc"))
                tiles = []
                for nm in names:
                    arr, x0, y0, cs = _parse_asc(zf.read(nm))
                    f = int(round(res / cs))
                    if f > 1:
                        arr = _block_reduce(arr, f)
                    tiles.append((arr, x0, y0, cs * max(f, 1)))
            xs0 = min(t[1] for t in tiles)
            ys1 = max(t[2] for t in tiles)
            xs1 = max(t[1] + t[0].shape[1] * t[3] for t in tiles)
            ys0 = min(t[2] - t[0].shape[0] * t[3] for t in tiles)
            lg = _empty_grid(_align((xs0, ys0, xs1, ys1), res), res)
            for arr, x0, y0, r in tiles:
                _paste(lg, arr, x0, y0, r)
            cpath.parent.mkdir(parents=True, exist_ok=True)
            np.savez_compressed(cpath, data=lg.data, x0=lg.x0, y0=lg.y0, res=lg.res)
        _paste(grid, lg.data, lg.x0, lg.y0, lg.res)
        m = manifest_entry(url)
        provs.append({
            "dataset": "swissBATHY3D", "lake": lake, "provider": "Federal Office of Topography swisstopo",
            "collection": "ch.swisstopo.swissbathy3d", "stac_items": [f"swissbathy3d_{lake}"], "file": url,
            "sha256": m["sha256"],
            "retrieved": m["retrieved"], "resolution_m": res,
            "licence": "swisstopo OGD terms of use (free use incl. commercial; source reference mandatory)",
            "licence_url": "https://www.swisstopo.admin.ch/ogd-conditions", "attribution": "© swisstopo",
        })
    return grid, provs


# --------------------------------------------------------------------------
# swissTLM3D hiking trails
# --------------------------------------------------------------------------
TRAILS_URL = ("https://data.geo.admin.ch/ch.swisstopo.swisstlm3d-wanderwege/swisstlm3d-wanderwege/"
              "swisstlm3d-wanderwege_2056_5728.gpkg.zip")


def _trails_gpkg() -> Path:
    zpath = download(TRAILS_URL, CACHE / "raw" / TRAILS_URL.rsplit("/", 1)[1])
    out = CACHE / "raw" / "trails"
    found = list(out.glob("*.gpkg"))
    if not found:
        with zipfile.ZipFile(zpath) as zf:
            members = [n for n in zf.namelist() if n.lower().endswith(".gpkg")]
            zf.extract(members[0], out)
        found = list(out.rglob("*.gpkg"))
    return found[0]


def _wkb_lines(buf: bytes, off: int = 0):
    """Parse WKB (Multi)LineString with optional Z/M; returns (list of Nx2 arrays, new offset)."""
    bo = "<" if buf[off] == 1 else ">"
    (gtype,) = struct.unpack_from(bo + "I", buf, off + 1)
    off += 5
    has_z = has_m = False
    if gtype & 0x80000000:
        has_z = True
    if gtype & 0x40000000:
        has_m = True
    gtype &= 0x0FFFFFFF
    if gtype >= 3000:
        has_z = has_m = True
        gtype -= 3000
    elif gtype >= 2000:
        has_m = True
        gtype -= 2000
    elif gtype >= 1000:
        has_z = True
        gtype -= 1000
    dim = 2 + has_z + has_m
    if gtype == 2:
        (n,) = struct.unpack_from(bo + "I", buf, off)
        off += 4
        pts = np.frombuffer(buf, dtype=np.dtype("f8").newbyteorder(bo), count=n * dim, offset=off)
        off += 8 * n * dim
        return [pts.reshape(n, dim)[:, :2].astype(np.float64)], off
    if gtype == 5:
        (k,) = struct.unpack_from(bo + "I", buf, off)
        off += 4
        out = []
        for _ in range(k):
            lines, off = _wkb_lines(buf, off)
            out += lines
        return out, off
    return [], off


def _gpkg_geom(blob: bytes):
    flags = blob[3]
    env = (flags >> 1) & 0x07
    env_len = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]
    lines, _ = _wkb_lines(blob, 8 + env_len)
    return lines


def load_trails(bbox) -> tuple[list[tuple[str, np.ndarray]], dict]:
    """Hiking trails intersecting bbox: [(hiking type, Nx2 LV95 coords)], provenance."""
    gpkg = _trails_gpkg()
    con = sqlite3.connect(f"file:{gpkg}?mode=ro", uri=True)
    xmin, ymin, xmax, ymax = bbox
    rows = con.execute(
        "SELECT t.id, t.wanderwege, t.geom FROM tlm_strassen_strasse t "
        "JOIN rtree_tlm_strassen_strasse_geom r ON t.id = r.id "
        "WHERE r.minx <= ? AND r.maxx >= ? AND r.miny <= ? AND r.maxy >= ? "
        "AND t.wanderwege IS NOT NULL ORDER BY t.id",
        (xmax, xmin, ymax, ymin)).fetchall()
    con.close()
    out = []
    for _, kind, blob in rows:
        for line in _gpkg_geom(blob):
            out.append((kind, line))
    m = manifest_entry(TRAILS_URL)
    prov = {
        "dataset": "swissTLM3D hiking trails (Wanderwege)", "provider": "Federal Office of Topography swisstopo "
        "(published with FEDRO, SwitzerlandMobility, Suisse Rando and the cantons)",
        "collection": "ch.swisstopo.swisstlm3d-wanderwege", "stac_items": ["swisstlm3d-wanderwege"],
        "file": TRAILS_URL, "sha256": m["sha256"],
        "retrieved": m["retrieved"], "features": len(out),
        "licence": "swisstopo OGD terms of use; geocat.ch legal constraint: 'Freie Nutzung. Quellenangabe ist "
        "Pflicht.' (NonCommercialAllowed-CommercialAllowed-ReferenceRequired)",
        "licence_url": "https://www.swisstopo.admin.ch/ogd-conditions", "attribution": "© swisstopo",
    }
    return out, prov


# --------------------------------------------------------------------------
# swissNAMES3D (official names and heights of summits)
# --------------------------------------------------------------------------
NAMES_URL = "https://data.geo.admin.ch/ch.swisstopo.swissnames3d/swissnames3d_2026/swissnames3d_2026_2056.csv.zip"
NAMES_MEMBER = "swissNAMES3D_PKT.csv"
PEAK_KINDS = {"Alpiner Gipfel", "Hauptgipfel", "Gipfel", "Haupthuegel", "Huegel", "Felskopf"}


def _names_csv() -> Path:
    dest = CACHE / "raw" / "swissNAMES3D_2026_PKT.csv"
    if not dest.exists():
        print(f"  reading {NAMES_MEMBER} from {NAMES_URL} (range requests)")
        fh = HttpRangeFile(NAMES_URL)
        with zipfile.ZipFile(fh) as zf:
            data = zf.read(NAMES_MEMBER)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    _record(NAMES_URL + "#" + NAMES_MEMBER, {"file": str(dest.relative_to(ROOT)).replace("\\", "/"),
                                              "bytes": dest.stat().st_size, "sha256": sha256_file(dest)})
    return dest


def load_names(bbox, kinds=PEAK_KINDS) -> tuple[list[dict], dict]:
    path = _names_csv()
    xmin, ymin, xmax, ymax = bbox
    out = []
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f, delimiter=";"):
            if row["OBJEKTART"] not in kinds or row["STATUS"] != "offiziell":
                continue
            e, n = float(row["E"]), float(row["N"])
            if xmin <= e <= xmax and ymin <= n <= ymax:
                h = row["HOEHE"] or row["Z"]
                out.append({"name": row["NAME"], "kind": row["OBJEKTART"], "e": e, "n": n,
                            "height": float(h) if h else None, "namen_typ": row["NAMEN_TYP"]})
    out.sort(key=lambda r: (-(r["height"] or 0), r["name"]))
    m = manifest_entry(NAMES_URL + "#" + NAMES_MEMBER)
    prov = {"dataset": "swissNAMES3D 2026 (points)", "provider": "Federal Office of Topography swisstopo",
            "collection": "ch.swisstopo.swissnames3d", "stac_items": ["swissnames3d_2026"], "file": NAMES_URL,
            "member": NAMES_MEMBER,
            "sha256": m["sha256"], "retrieved": m["retrieved"],
            "licence": "swisstopo OGD terms of use (free use incl. commercial; source reference mandatory)",
            "licence_url": "https://www.swisstopo.admin.ch/ogd-conditions", "attribution": "© swisstopo"}
    return out, prov


def find_name(name: str, near=None, kinds=PEAK_KINDS) -> dict | None:
    """Look up one official name (optionally the one nearest to an LV95 point)."""
    path = _names_csv()
    best, bestd = None, float("inf")
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f, delimiter=";"):
            if row["NAME"] != name or row["OBJEKTART"] not in kinds:
                continue
            e, n = float(row["E"]), float(row["N"])
            d = 0 if near is None else (e - near[0]) ** 2 + (n - near[1]) ** 2
            if d < bestd:
                h = row["HOEHE"] or row["Z"]
                best, bestd = {"name": row["NAME"], "kind": row["OBJEKTART"], "e": e, "n": n,
                               "height": float(h) if h else None}, d
    return best

"""Minimal reader for remote Cloud-Optimized GeoTIFFs over HTTP range requests.

Only the TIFF tiles that intersect the requested window are downloaded, so a
window of a multi-gigabyte national DEM costs a few megabytes. Decoding uses
tifffile (+ imagecodecs). Supports single-band, tiled, north-up GeoTIFFs with
ModelPixelScale/ModelTiepoint georeferencing (as published by swisstopo and
Copernicus).
"""
from __future__ import annotations

import http.client
import io
import time
import urllib.parse
from dataclasses import dataclass

import numpy as np
import tifffile

USER_AGENT = "map-art-generator/1.0 (open-data poster renderer)"


class HttpRangeFile(io.RawIOBase):
    """Seekable read-only file over HTTP range requests, with a block cache."""

    BLOCK = 16 * 1024

    def __init__(self, url: str):
        super().__init__()
        self.url = url
        u = urllib.parse.urlsplit(url)
        self._host, self._path = u.netloc, u.path + (("?" + u.query) if u.query else "")
        self._https = u.scheme == "https"
        self._conn = None
        self._pos = 0
        self._blocks: dict[int, bytes] = {}
        self.bytes_fetched = 0
        self.size = self._head()

    # -- HTTP -------------------------------------------------------------
    def _connection(self):
        if self._conn is None:
            cls = http.client.HTTPSConnection if self._https else http.client.HTTPConnection
            self._conn = cls(self._host, timeout=60)
        return self._conn

    def _request(self, method: str, headers: dict) -> tuple[int, dict, bytes]:
        headers = {"User-Agent": USER_AGENT, **headers}
        last = None
        for attempt in range(5):
            try:
                c = self._connection()
                c.request(method, self._path, headers=headers)
                r = c.getresponse()
                body = r.read()
                if r.status in (301, 302, 303, 307, 308):
                    raise OSError(f"redirect not supported: {r.getheader('Location')}")
                return r.status, dict(r.getheaders()), body
            except (http.client.HTTPException, OSError) as e:  # retry on transient errors
                last = e
                self._conn = None
                time.sleep(1.5 * (attempt + 1))
        raise OSError(f"HTTP {method} failed for {self.url}: {last}")

    def _head(self) -> int:
        status, headers, _ = self._request("HEAD", {})
        if status != 200:
            raise OSError(f"HEAD {self.url} -> {status}")
        h = {k.lower(): v for k, v in headers.items()}
        return int(h["content-length"])

    def fetch_range(self, start: int, end_exclusive: int) -> bytes:
        status, _, body = self._request("GET", {"Range": f"bytes={start}-{end_exclusive - 1}"})
        if status not in (200, 206):
            raise OSError(f"GET range {self.url} -> {status}")
        if status == 200:  # server ignored the range
            body = body[start:end_exclusive]
        self.bytes_fetched += len(body)
        return body

    # -- file protocol ------------------------------------------------------
    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self._pos

    def seek(self, offset, whence=io.SEEK_SET):
        if whence == io.SEEK_SET:
            self._pos = offset
        elif whence == io.SEEK_CUR:
            self._pos += offset
        else:
            self._pos = self.size + offset
        return self._pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self._pos
        n = max(0, min(n, self.size - self._pos))
        if n == 0:
            return b""
        first, last = self._pos // self.BLOCK, (self._pos + n - 1) // self.BLOCK
        missing = [b for b in range(first, last + 1) if b not in self._blocks]
        if missing:
            lo, hi = missing[0], missing[-1]
            data = self.fetch_range(lo * self.BLOCK, min(self.size, (hi + 1) * self.BLOCK))
            for b in range(lo, hi + 1):
                off = (b - lo) * self.BLOCK
                self._blocks[b] = data[off: off + self.BLOCK]
        buf = b"".join(self._blocks[b] for b in range(first, last + 1))
        off = self._pos - first * self.BLOCK
        out = buf[off: off + n]
        self._pos += len(out)
        return out

    def readinto(self, b):
        data = self.read(len(b))
        b[: len(data)] = data
        return len(data)


@dataclass
class Level:
    page: object
    width: int
    height: int
    res_x: float
    res_y: float


class RemoteCOG:
    """A remote single-band COG with its overview levels."""

    def __init__(self, url: str):
        self.url = url
        self.fh = HttpRangeFile(url)
        self.tif = tifffile.TiffFile(self.fh)
        base = self.tif.pages[0]
        tags = {t.code: t.value for t in base.tags.values()}
        sx, sy = tags[33550][0], tags[33550][1]
        tp = tags[33922]
        self.x0, self.y0 = float(tp[3]), float(tp[4])  # upper-left corner (PixelIsArea)
        self.nodata = float(tags[42113]) if 42113 in tags else None
        self.width, self.height = base.imagewidth, base.imagelength
        self.levels: list[Level] = []
        for page in self.tif.pages:
            if page.imagewidth == 0 or not page.is_tiled:
                continue
            if page is not base and not page.is_reduced:
                continue
            fx = self.width / page.imagewidth
            fy = self.height / page.imagelength
            self.levels.append(Level(page, page.imagewidth, page.imagelength, sx * fx, sy * fy))

    @property
    def bytes_fetched(self) -> int:
        return self.fh.bytes_fetched

    def best_level(self, target_res: float) -> Level:
        """Coarsest level whose resolution is still at least as fine as target_res."""
        ok = [lv for lv in self.levels if lv.res_x <= target_res * 1.0001]
        return max(ok, key=lambda lv: lv.res_x) if ok else min(self.levels, key=lambda lv: lv.res_x)

    def read_window(self, xmin, ymin, xmax, ymax, target_res):
        """Read the window (LV95 metres) at the overview level closest to target_res.

        Returns (array float32 with NaN for nodata, (x_ul, y_ul, res_x, res_y)).
        """
        lv = self.best_level(target_res)
        page = lv.page
        c0 = int(np.floor((xmin - self.x0) / lv.res_x))
        c1 = int(np.ceil((xmax - self.x0) / lv.res_x))
        r0 = int(np.floor((self.y0 - ymax) / lv.res_y))
        r1 = int(np.ceil((self.y0 - ymin) / lv.res_y))
        c0, r0 = max(c0, 0), max(r0, 0)
        c1, r1 = min(c1, lv.width), min(r1, lv.height)
        out = np.full((r1 - r0, c1 - c0), np.nan, dtype=np.float32)
        if r1 <= r0 or c1 <= c0:
            return out, (self.x0 + c0 * lv.res_x, self.y0 - r0 * lv.res_y, lv.res_x, lv.res_y)
        tw, th = page.tilewidth, page.tilelength
        ntx = (lv.width + tw - 1) // tw
        tiles = []
        for ty in range(r0 // th, (r1 - 1) // th + 1):
            for tx in range(c0 // tw, (c1 - 1) // tw + 1):
                idx = ty * ntx + tx
                off, cnt = page.dataoffsets[idx], page.databytecounts[idx]
                tiles.append((off, cnt, idx, ty, tx))
        tiles.sort()
        # merge neighbouring byte ranges into few requests
        groups, cur = [], []
        for t in tiles:
            if cur and t[0] - (cur[-1][0] + cur[-1][1]) > 256 * 1024:
                groups.append(cur)
                cur = []
            cur.append(t)
        if cur:
            groups.append(cur)
        decode = page.decode
        for g in groups:
            nonempty = [t for t in g if t[1] > 0]
            if not nonempty:
                continue
            start = nonempty[0][0]
            end = max(t[0] + t[1] for t in nonempty)
            blob = self.fh.fetch_range(start, end)
            for off, cnt, idx, ty, tx in nonempty:
                data = blob[off - start: off - start + cnt]
                arr, _, _ = decode(data, idx)
                arr = np.asarray(arr).reshape(th, tw).astype(np.float32)
                gy0, gx0 = ty * th, tx * tw
                ys0, ys1 = max(gy0, r0), min(gy0 + th, r1)
                xs0, xs1 = max(gx0, c0), min(gx0 + tw, c1)
                out[ys0 - r0: ys1 - r0, xs0 - c0: xs1 - c0] = arr[ys0 - gy0: ys1 - gy0, xs0 - gx0: xs1 - gx0]
        if self.nodata is not None:
            out[out == self.nodata] = np.nan
        out[out < -1000] = np.nan
        return out, (self.x0 + c0 * lv.res_x, self.y0 - r0 * lv.res_y, lv.res_x, lv.res_y)

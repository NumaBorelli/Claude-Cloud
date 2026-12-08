# Map-art generator (Niton posters)

Original contour, lake-depth and relief posters made from swisstopo open data, in the Niton
brand style (`brands/swiss-map-art-pod/poster-palettes.json`). One command renders the print
files, the web previews and a JSON sidecar per poster.

- `generate.py`: the CLI.
- `mapart/`: data access (`sources.py`, `cog.py`), map rendering (`render.py`), and poster layout and type (`layout.py`).
- `presets/`:
  - `regions.json` holds the map frames.
  - `designs.json` holds the poster designs.
  - `poster-style.default.json` is a neutral fallback, used only if the brand kit is missing.
- `previews/` (committed; the store reads it):
  - flat renders;
  - detail crops;
  - sidecars;
  - `named/` (review only);
  - `anim/` (animations: line drawing for contour and lake designs, a reveal of the print file for relief designs).
- `catalog-hints.json` (committed): store-facing facts per design, built from the sidecars.
- `out/` (git-ignored): print files (PNG and PDF) and animation frames.
- `cache/` (git-ignored): downloaded data. Delete it to force a fresh download.

## Regenerate

From `products/map-art/`. Use Python 3.11 or newer; 3.13 was used.

```sh
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # macOS/Linux: .venv/bin/python
.venv/Scripts/python generate.py list                     # palettes, regions, designs
.venv/Scripts/python generate.py all                      # every design, 50x70 + 30x40, PNG + PDF, previews, sidecars
.venv/Scripts/python generate.py all --only eiger-moench-jungfrau-contour --sizes 50x70 --no-pdf   # one quick print file
.venv/Scripts/python generate.py animate --only eiger-moench-jungfrau-contour zugersee-depth      # line-drawing MP4 (needs ffmpeg on PATH)
.venv/Scripts/python generate.py animate --only berner-oberland-relief   # relief reveal MP4 (needs the print file: run 'all' first)
.venv/Scripts/python generate.py hints                    # rebuild catalog-hints.json from the sidecars
.venv/Scripts/python generate.py export-web --dest ../../stores/niton/public/images/posters   # store images (see below)
```

**Store images (`export-web`).** It needs the print files in `out/`, so run `all` first. It writes three images per design into the store, from the lead-size print file:
- `<id>.webp`: the poster only, 857x1200 px, at most 260 kB. The bleed is trimmed and the paper is shown in its screen tone. The store draws its own wall behind it.
- `<id>-card.webp`: the same at 560x784 px, at most 75 kB.
- `<id>-detail.webp`: a copy of `previews/<id>_detail.webp`.

The catalog (`data/catalog/niton.json`) links these paths. After a re-render, update the catalog's motif facts (frame, scale, coordinates, depth) from `catalog-hints.json`, because the store does not read them automatically.

On Windows, set `PYTHONIOENCODING=utf-8` if the console cannot print "ü".

**Run time and downloads.**
- The first full run downloads about 0.5 GB:
  - swissBATHY3D lake zips of 75 and 163 MB;
  - about 90 MB of swissALTIRegio windows;
  - about 30 MB of swissALTI3D windows per peak.
- Later runs read `cache/`.
- One 50x70 print takes 15 to 60 s; the relief takes longer.

**Ad hoc poster, any Swiss bbox.**

```sh
.venv/Scripts/python generate.py render --id niesen-test --bbox-wgs84 7.60,46.60,7.70,46.68 \
    --style contour --interval 20 --summits Niesen --name Niesen --area "Berner Voralpen" --size 30x40
.venv/Scripts/python generate.py render --id test-lake --bbox-lv95 2676000,1212000,2683000,1227000 \
    --style lake --lakes zugersee --level-probe 2680500,1219500
```

**Options.**
- Inputs:
  - `--bbox-lv95` takes `xmin,ymin,xmax,ymax` in metres (EPSG:2056).
  - `--bbox-wgs84` takes `lon_min,lat_min,lon_max,lat_max`.
  - The frame grows on its shorter side to fit the portrait map field; it is never cropped.
- Text:
  - `--title-mode name` prints `--name` in the title. Use it only after a Swissreg check (see "Trademarks").
  - `--palette` takes `firn` (default), `nachtblau` or `alpengluehen`.
  - `--style` takes `contour`, `lake` or `relief`.
- Format:
  - `--size` takes `50x70` (lead product) or `30x40`.
  - Every file gets 4 mm bleed at 300 dpi.

## Outputs per design

The image paths are stable; the store agent links them.

| File | What | Committed |
|---|---|---|
| `out/<id>_<size>.png` | Print file, including 4 mm bleed on each side, 300 dpi, 8-bit sRGB with an embedded ICC profile | no (17 to 30 MB) |
| `out/<id>_<size>.pdf` | Same image as a raster PDF (JPEG q95, 4:4:4, 300 dpi) | no |
| `previews/<id>.webp` | Flat render of the 50x70 print file on the brand "Nebel" colour `#E8ECEA`, 900x1200 px, at most 400 KB. Caption it "Digitale Ansicht der Druckdatei" (BRAND.md). | yes |
| `previews/<id>_detail.webp` | 1:1 crop of the 50x70 print file (1200x1200 px = 10x10 cm at 300 dpi), centred on the Fixpunkt | yes |
| `previews/<id>_<size>.json` | Sidecar, described below | yes |
| `previews/named/<id>.webp` | Review only: the same poster with the place name in the title. Do not publish before the Swissreg check. | yes |
| `previews/anim/<id>.mp4` | Animation, 1080x1350, 8 s, H.264: line drawing (contour, lake) or reveal of the print file (relief). Frames are in `out/anim/<id>/`. | yes |

**The sidecar (`<id>_<size>.json`) contains:**
- the design parameters and the generator and package versions;
- the map frame (LV95 bbox, centre in WGS84, map scale);
- the summits and their official heights (swissNAMES3D);
- the computed values (elevation range, lake level, maximum depth, area);
- the palette values and line weights in mm;
- the fonts and their licence;
- the exact poster text;
- the attribution: the text on the print, and the text for the store;
- `data_sources`: dataset, STAC collection, STAC item IDs, file URLs, data versions, licence, **retrieval date** and cache file;
- SHA-256 and pixel size of every output;
- the layout in mm.

**Determinism.**
- Same inputs give the same pixels:
  - no random numbers;
  - sorted tile order;
  - pinned packages;
  - fonts from the brand kit;
  - the cached data window.
- The PNG and preview checksums in the sidecar are the regression check.
- The PDF metadata dates are set to the newest data retrieval date, so the PDF bytes are reproducible as well.
- A new swisstopo data release (a new year of a swissALTI3D tile, or a new swissBATHY3D version) changes the output. The STAC item IDs and versions in the sidecar show which data was used.

## Data sources and licences

All production data comes from the **data.geo.admin.ch STAC download service**
(`https://data.geo.admin.ch/api/stac/v0.9`), never from sample or test files. No login is needed.
All pages and documents below were accessed on 2026-12-08.

| Dataset | Collection / item | Used for | Resolution used |
|---|---|---|---|
| swissALTI3D | `ch.swisstopo.swissalti3d`, items `swissalti3d_<year>_<E>-<N>` (latest year per 1 km tile) | Peak contours; lake water level | 4 m (the 2 m COG's internal overview) |
| swissALTIRegio | `ch.swisstopo.swissaltiregio`, item `swissaltiregio` (one COG, `swissaltiregio_2056_5728.tif`) | Wide relief (Berner Oberland); border peak (Matterhorn, on hold) | 10 m |
| swissBATHY3D | `ch.swisstopo.swissbathy3d`, items `swissbathy3d_<lake>` (ESRI ASCII grid zip) | Lake floor | 4 m (resampled from 1 m) |
| swissNAMES3D 2026 | `ch.swisstopo.swissnames3d`, item `swissnames3d_2026`, member `swissNAMES3D_PKT.csv` | Official summit names, heights and positions | – |

How the data is read:
- Cloud-Optimized GeoTIFFs are read with HTTP range requests, so only the map window is downloaded. Each tile is read once, with at most 8 parallel connections, and then cached.
- Zips are downloaded once, and the swissNAMES3D CSV is read straight out of the zip.

### swisstopo open government data (OGD)

Source: swisstopo, "Terms of use for free geodata and geoservices (OGD)"
(https://www.swisstopo.admin.ch/ogd-conditions; version 1.3.2021, published 26 Aug 2022):

> "may be used, distributed and made accessible … may be enriched and processed and also used commercially"

> "A reference to the source is mandatory"

**Accepted references.** The terms list these:
- "Bundesamt für Landestopografie swisstopo"
- the French, Italian and Romansh forms
- "Federal Office of Topography swisstopo"
- "©swisstopo"

swissALTIRegio and swissEO have their own source references.

**Per-dataset licence.** The geocat.ch metadata for swissALTI3D, swissBATHY3D and swissALTIRegio states it as:

> "Opendata BY: Freie Nutzung. Quellenangabe ist Pflicht." / "Open use. Must provide the source."

**swissBATHY3D product page.** About the sample files:

> the sample files "can be used for test purposes only. It is not allowed to include them in a product"

The generator never uses sample files; it uses the full lake datasets from STAC.

**FSDI general terms of use** (https://www.geo.admin.ch/en/general-terms-of-use-fsdi; published 30 May 2022,
footer version 01.01.2025):

> "Use of the geoservices of the FSDI does not require registration and is free-of-charge."

> "Automatic parsing of geoservices via bots with high query intensities is to be avoided."

> "The download service should be used to obtain the datasets outside the context of the web services"

The generator uses the download service. It requests each file once, caches it, and identifies itself as
`map-art-generator/1.0 (open-data poster renderer)`. Liability for the data is excluded by those terms.

### swissALTIRegio

This source reference is mandatory (swisstopo, https://www.swisstopo.admin.ch/en/height-model-swissaltiregio).
It is printed in full on every poster that uses swissALTIRegio, and it is also in the sidecar:

> Bundesamt für Landestopografie swisstopo; Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023).
> TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di
> Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1; DGM Österreich, geoland.at; DGM1,
> Bayerische Vermessungsverwaltung – www.geodaten.bayern.de; DGM1, Baden-Württemberg: LGL, www.lgl-bw.de,
> dl-de/by-2-0; RGEAlti, Institut National de l'information géographique et forestière, données originales
> téléchargées sur https://geoservices.ign.fr/rgealti#telechargement5m, mise à jour du juillet 2023

**Licence of the third-party parts.** The licences of the third-party parts (TINITALY, geoland.at, Bavaria, LGL Baden-Württemberg under dl-de/by-2-0, IGN RGEAlti) were not checked one by one here. The Berner Oberland frame lies entirely in Switzerland, so no third-party heights are used in that print; the reference is printed anyway because swisstopo prescribes it for the dataset. Before the held Matterhorn design (Italian heights south of the border) is sold, check the TINITALY licence at https://doi.org/10.13127/tinitaly/1.1.

### Copernicus DEM GLO-30 (documented, NOT used)

Copernicus GLO-30 is the documented fallback for areas outside Switzerland.

**Licence.** "Licence for the use of the Copernicus WorldDEM-30" (GLO-30-F):
https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf.
- Art. 4 grants reproduction, distribution, communication to the public and adaptation, free of charge, with no restriction on purpose (commercial use allowed).
- Art. 6(a): the notice "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."
- Art. 6(b): for adapted products, "produced using Copernicus WorldDEM-30 © DLR e.V. …".
- Art. 6(c), the liability sentence: "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30".
- Art. 6(d): no implied endorsement.

**Why it is not used.** Art. 1 says "The user must accept the terms". Agents may not accept terms, so GLO-30 was not
downloaded; the bucket is `s3://copernicus-dem-30m/` on AWS Open Data. The one border subject (Matterhorn, on hold)
uses swissALTIRegio instead.

**If the owner accepts the licence and a design blends in GLO-30:**
- print the brand's `text_copernicus` line on the poster;
- put the Art. 6(c) liability sentence and an explicit "no endorsement" statement on the product page and in the sidecar.

## Attribution the store must display

**On every poster (printed in the credit line):**
- Peaks and relief: `Höhendaten © swisstopo · Niton`.
- Lakes: `Seegrund und Höhendaten © swisstopo · Niton`.
- Posters that use swissALTIRegio also carry its full source reference, quoted above, as a footnote.

**On the product page.** This is the brand wording (BRAND.md). The sidecar field `attribution.store_text` holds the per-design version:

> Höhendaten: swissALTI3D © swisstopo. Seegrund: swissBATHY3D © swisstopo. Niton ist unabhängig und steht in
> keiner Verbindung zu swisstopo.

For the relief prints add: "Höhenmodell swissALTIRegio: Bundesamt für Landestopografie swisstopo; …" (the full reference).

**Wording to avoid:**
- No swisstopo logo, no "offizielle Karte", and no wording that suggests swisstopo endorses the product.
- No "printed in Switzerland": the print partner's location is not known.

## Print specification (Gelato)

These come from Gelato's help centre: https://support.gelato.com/en/articles/8996349 (file requirements) and
https://support.gelato.com/en/articles/8996346 (file types).

| Requirement | Gelato | This generator |
|---|---|---|
| Bleed | "We require a 4 mm bleed area to be provided on all sides" | 4 mm on each side: 50x70 is 508x708 mm (6000x8362 px); 30x40 is 308x408 mm (3638x4819 px) |
| Safe area | Keep important content at least 4 mm inside the trim; framed prints lose about 4 to 5 mm under the frame | All text and the map are at least 24 mm (30x40) or 40 mm (50x70) inside the trim |
| Resolution | At least 150 dpi; "max of 300 dpi preferred" | 300 dpi |
| Colour | sRGB recommended for posters | 8-bit RGB with an embedded sRGB ICC profile |
| Formats | PNG and JPG accepted; PDF/X-4 for PDFs | PNG (main file) plus a raster PDF that is **not** PDF/X-4 |
| Max file size | not found in the help centre | PNG is 17 to 30 MB at 50x70 |

**Line weights.** These are the brand minimums: 0.12 to 0.15 mm minor contours, 0.30 to 0.40 mm index contours, 0.10 to 0.12 mm isobaths. Dark-paper palettes get +0.03 mm. Gelato publishes no minimum line weight, so a test print per palette is needed before listing.

## Designs (presets/designs.json)

| id | Style | Palette | Frame and data | Notes |
|---|---|---|---|---|
| `eiger-moench-jungfrau-contour` | contour | Firn | Eiger, Mönch and Jungfrau area, swissALTI3D 4 m; interval 20 m (50x70), 40 m (30x40) | Fixpunkt: Eiger summit |
| `eiger-moench-jungfrau-contour-midnight` | contour | Nachtblau | same | Dark paper; high print risk (brand). The id predates the brand name and is kept stable |
| `pilatus-contour` | contour | Firn | Pilatus massif; interval 10 m (50x70), 20 m (30x40) | Fixpunkt: Tomlishorn (highest point) |
| `saentis-contour` | contour | Firn | Säntis and Altmann; interval 20 m (50x70), 40 m (30x40) | Fixpunkt: Säntis summit |
| `saentis-contour-alpengluehen` | contour | Alpenglühen | same | Contours coloured by elevation |
| `zugersee-depth` | lake | Firn | whole lake, swissBATHY3D, 10 m isobaths | Fixpunkt: deepest point |
| `thunersee-depth` | lake | Firn | whole lake, 10 m isobaths | Fixpunkt: deepest point |
| `berner-oberland-relief` | relief | Firn | about 40x50 km, Thunersee to Aletsch, swissALTIRegio 10 m | Shaded relief, no trails, no labels |
| `berner-oberland-relief-alpengluehen` | relief | Alpenglühen | same | Evening light, elevation tint |
| `matterhorn-contour` | contour | Firn | border peak, swissALTIRegio 10 m | **hold**: trademark; render with `--include-held` |

**Title rule (brand kit).** Until a design has `"swissreg_cleared": true`:
- the title is the summit's (or the deepest point's, or the frame centre's) coordinates in decimal degrees;
- no place name is printed on the poster face;
- catalog titles still put the generic noun first ("Höhenlinien-Poster: …"), which is the store's job.

## Limitations

**Data coverage:**
- **swissALTI3D covers Switzerland and Liechtenstein only.** Border subjects need swissALTIRegio, whose long reference must be printed, or GLO-30, which needs licence acceptance. All current designs except the held Matterhorn lie fully inside Switzerland.
- **swissBATHY3D coverage is partial for some lakes:**
  - Lake Zurich: main basin only, below about 5 m;
  - Lake Lugano: none;
  - Lago Maggiore: Swiss part only.

  Zugersee and Thunersee were checked: the bathymetry extends past the shoreline all round (see the coverage check in the sidecar `render` block). Only fully covered lakes are used.
- **Lake water level.** It is read from swissALTI3D, as the most frequent elevation on the lake surface. That is the level at the time of the terrain survey, not a mean level. The printed value is rounded to whole metres.

**Map content:**
- Heights printed on the poster are the official swissNAMES3D heights. The contour and relief extremes are computed from the smoothed model, so they can differ from official spot heights by a few metres.

**Print output:**
- The PDF is a raster PDF, not PDF/X-4. Upload the PNG to Gelato, or convert with a prepress tool if Gelato requires PDF/X-4.
- Colours are sRGB. Gelato prints in CMYK, so the saturated blues and the Nachtblau full-bleed field can shift or band. Test prints are needed (owner task).
- Gelato's maximum upload size was not found.

**Frame per size.** The 50x70 and 30x40 map fields have different aspect ratios (0.79 and 0.84), so the frame grows slightly on one side and the computed area and elevation range differ a little between sizes. Each sidecar records its own values.

**Animation.** It is meant as a social or product-page loop with no text; add titles in the editor. Render it with `generate.py animate --only <id>`; `previews/anim/` holds the rendered ones.
- **Contour and lake designs:** the lines are drawn one after another from the lowest to the highest (lakes: shoreline first, then the isobaths from shallow to deep), on the paper colour. The lines are redrawn for the screen; they are not cut from the print file.
- **Relief designs** (`animate_relief`): a reveal of the actual print file, with no re-shading.
  - It uses the map field of the lead-size print file (`out/<id>_50x70.png`, neatline left out), downscaled to 908 px wide and shown in the paper's screen tone, with the same 8 % margin as the line drawings.
  - The print file must match the PNG checksum in its sidecar, so run `all` first. The command stops otherwise.
  - From 0.1 to 0.9 s the lakes fade in. The lake mask is the print's own flat-water mask (same DEM window, 10 m grid and minimum lake area as `style_relief`).
  - Then a rising height level, taken from the same cached DEM window, reveals the land from the valley floors to the summits. The last 1.5 s hold the complete map field.
  - Every frame shows only print-file pixels or bare paper. The light therefore always comes from the poster's own direction (Firn: Licht aus Nordwesten).
  - The animation is deterministic: two runs gave the same MP4 bytes. `berner-oberland-relief.mp4` is 0.92 MB.

## Add a region or design

1. Add a frame to `presets/regions.json`:
   - `center` is in LV95 metres.
   - `min_w_m` and `min_h_m` give the area that must be visible.
   - `dem` is `swissalti3d` (inside CH/FL) or `swissaltiregio` (wide areas or borders; long credit).
   - Peaks need `summits` (official swissNAMES3D names; the first one gets the Fixpunkt).
   - Lakes need `lakes` and a `level_probe` point on the water. swissBATHY3D lake IDs come from `https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbathy3d/items`; check the coverage first.
   - To get LV95 from WGS84: `python -c "from mapart.sources import wgs84_to_lv95; print(wgs84_to_lv95(8.0053, 46.5776))"`.
2. Add a design to `presets/designs.json`. Set:
   - `region`, `style` and `palette`;
   - `sizes`, with the lead size first;
   - `name` and `area`, which are used only in name mode;
   - `options`:
     - contour: `interval_m` and `smooth_m`, with `interval_m_by_size` for a wider 30x40 interval;
     - lake: `isobath_m`, and `shore_generalise_m` (default 12 m). The shoreline drops piers, boat slips and canal stubs narrower than about twice this value, which is 0.5 mm at 1:50 000. The depth data is not changed.
     - relief: `relief_smooth_m` and `exaggeration`.
3. Render with `generate.py all --only <id> --sizes 50x70 --no-pdf`. Check `previews/<id>.webp` and `_detail.webp`, then render all sizes.
4. Choose the contour interval so that minor lines keep the brand's 0.6 mm gap. The sidecar reports `minor_lines_dropped_pct`, the share of the map where minor lines were left out because they would merge. Keep it low (below about 10 %) by raising the interval or the smoothing.
5. Run `generate.py hints` and hand the design to the store.

## Trademarks (Swissreg check needed before any name is printed or used in a title)

Every place name must be checked on Swissreg (https://www.swissreg.ch) in Nice classes 16 (printed matter, posters), 20 (frames) and 27 (wall hangings) before it appears in a title or on the poster face. This is owner task T4. Known or suspected marks:

| Name | Concern | Status |
|---|---|---|
| Matterhorn | Registered word mark of Zermatt Tourismus | Design held |
| Pilatus | Pilatus Aircraft, Pilatus-Bahnen | Check |
| Eiger, Jungfrau, Mönch | Jungfraubahnen marks; outdoor brands named "Eiger" | Check (unverified) |
| Säntis | Säntis-Schwebebahn | Check (unverified) |
| Berner Oberland | Tourism organisation | Check (unverified) |
| Zugersee, Thunersee | Lake names; low risk | Check |

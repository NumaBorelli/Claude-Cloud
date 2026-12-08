# marketing/ - posting-package renderer

`render.mjs` turns a scripted concept in `data/content/<slug>.json` into a posting package a human uploads by hand. Node built-ins plus the `ffmpeg`/`ffprobe` CLI only (no npm install, no network, no accounts). Spec: `research/marketing/content-experiment-framework.md`; licences: `research/marketing/creative-toolchain.md`.

## Usage

```bash
node marketing/render.mjs --store <slug> --concept <id>      # one concept
node marketing/render.mjs --store <slug> --all-scripted      # every concept with status "scripted"
node marketing/render.mjs --store <slug> --concept <id> --check   # gates only (text, assets, claims), no render
```

Options: `--content <file>` and `--catalog <file>` (override the default `data/content|catalog/<slug>.json`, used for tests), `--out <dir>` (default `marketing/out`, git-ignored), `--assets <dir>` (extra search root for images/music), `--brand <dir>` (brand kit directory), `--keep-work`, `--voice-cmd "<template>"`.

Exit code: `0` all gates passed (warnings allowed), `1` at least one gate failed, `2` bad input or ffmpeg missing. A failed concept still gets `meta.json`, `caption.txt` and `checklist.md`, but no video.

### Output per concept: `marketing/out/<slug>/<concept-id>/`

| File | Content |
|---|---|
| `video.mp4` | 1080x1920, H.264 + AAC, 30 fps, 8-60 s. Ken Burns on stills (or a video clip), burned-in text per beat, transitions, end card with brand name and CTA. A silent concept still gets a silent AAC track. |
| `thumbnail.jpg` | Cover frame at 0.9 s (hook text on screen). |
| `caption.txt` | Caption, 3-5 hashtags, tracked URL (`utm_source=tiktok&utm_medium=organic&utm_campaign=<concept id>`, plus `utm_content=<hook_variant>` when set). |
| `checklist.md` | Manual posting steps ("Your brand" disclosure, music, link). |
| `meta.json` | Parameters, beat layout, brand look, input files with SHA-256, audio details and measured loudness, ffmpeg version, every quality-gate result. |

## Concept input

The shape is in `docs/ARCHITECTURE.md`. Optional extras read by the renderer:

- `lang` (`de`/`en`), `voice` (`none` default), `hook_variant`, `experiment_id`
- `music`: `{ title, url, license, accessed, file }`. `file` is a local path (relative to the content file, the repo root or `--assets`). The renderer never downloads music. Without `music.file` the video is silent and the checklist tells the human to pick a TikTok Commercial Music Library sound in the app. A music file needs `url` and `license` (licence proof), otherwise the gate fails.
- `cta_text` (end-card line, default "Link in bio" / "Link in der Bio"; only keep that default if the bio link is set), `cta_url` (absolute, or relative to the store such as `products/<id>/`: a relative one is resolved against the store's `url` in `data/stores.json` once its `status` is `live`; until then caption.txt has no link and the checklist says "Link folgt, sobald der Shop live ist")
- `free_claim_ok: true` allows the words gratis/kostenlos/free when the claim is true
- `visual_assets: [{ src, kind, license, source }]` registers extra images or clips that are not in the catalog

`script[]` items are beats: `{ t, dur, text, visual }`. `text` is burned in (beat 0 is the hook and is visible from t=0 on an accent box). `visual` is one of: empty (the catalog item's images in turn), `<catalog-item-id>` or `<catalog-item-id>#2`, an image `id`/`src` from the catalog, `clip:<path>` (video, must be listed in `visual_assets`), `backdrop:#rrggbb` (solid colour). Beat length is `max(dur, gap to the next t)`.

## Quality gates (any `fail` makes the exit code 1)

assets present and raster/video (no SVG), every image listed in the catalog with `kind` and licence/credit/source (supplier images need `license` or `permission`), hook text in the first second, duration 8-60 s (warn above 40 s), readable captions (max 100 characters and 22 characters/s per beat), text boxes inside the safe zone (x 60-960, y 200-1440 on 1080x1920; our working estimate for TikTok's UI overlays, recheck against the live app), font covers every glyph, forbidden claims (German/English list: fake urgency and scarcity, unproven superlatives, health claims, guarantees, gratis/free unless `free_claim_ok`, any price that differs from the catalog price), caption length, 3-5 hashtags (warn), tracked URL present (warn), output resolution/codec/fps, file size max 50 MB, loudness when audio exists (two-pass loudnorm to -14 LUFS; gate window -16..-12 LUFS, true peak <= -1 dBTP). The wordlist is deliberately simple. It is a safety net, not legal review; a human watch is mandatory for the first 10 videos of a store.

## Input requirements and rights

- Images: raster JPG/PNG/WebP, at least 1080 px on the short side (2000 px or more is better; stills are upscaled 2x for jitter-free zoom). Square or landscape images are shown contained over a blurred backdrop; portrait images (ratio below 3:4) are cover-cropped. Keep the product unaltered.
- Rights: use only our own photos, licensed images, or supplier images whose use is documented (`license` or `permission` in the catalog image entry). Never use unlicensed supplier images. Generated backdrops must say so (`kind: lifestyle`, licence of the model). The renderer refuses images that are not listed in the catalog with their rights metadata.
- Clips: MP4/MOV, any size; scaled to cover 1080x1920.
- Music: only a local file whose licence you can prove (for example Pixabay, with URL and download date). TikTok Commercial Music Library sounds are picked in the app and cannot be baked in.
- No secrets or personal data in content files: the repository is public.

## Look and fonts

Per-store look comes from `brands/<id>/` (tried in order: `--brand`, `<slug>`, the niche/brand id in `data/stores.json`): `tokens.json` (accent, background and text colours are found by key name such as `accent|primary`, `background|bg`, `text|foreground`, as hex), `fonts/*.ttf|otf` (woff2 is not supported by ffmpeg), `logo.png` for the end card (SVG cannot be rasterised by ffmpeg here; without a PNG the wordmark text is used). Optional `tokens.json → video` keys set the video colours, fonts and logo files, and `video.captionBoxAlpha` (0–1, default 0.58) the opacity of the box behind body captions. Text joined with a no-break space (U+00A0) never wraps at that space. Anything missing falls back to the neutral default (navy background, amber accent) and bundled fonts, and `meta.json` lists what was missing under `brand.notes`.

Bundled fonts (`marketing/fonts/`, SIL Open Font License 1.1, licence texts next to the files): Anton (headlines/hook) and Lato Bold (body), from the Google Fonts repository. The licences allow embedding in videos and redistribution with the font files; they may not be sold on their own.

## Voice-over (off by default)

Only active when both `--voice-cmd` (or env `RENDER_VOICE_CMD`) is given and the concept has `voice` other than `none`. The command template runs once per beat through the shell; placeholders `{text_file}`, `{out}`, `{lang}`, `{voice}`; it must write an audio file to `{out}`. Example (tone, for testing): `--voice-cmd "ffmpeg -y -f lavfi -i sine=f=500:d=1.2 {out}"`. Use only voices whose licence allows commercial use (see the toolchain report) and record the voice id and licence in the concept.

## Static Pinterest pins (Niton)

`render.mjs` makes videos only. The three static Niton pins (concepts `niton-pin-p4`, `-p5` and `-p6` in `data/content/niton.json`) come from `niton_pins.py`. It uses Pillow from the map-art venv, and needs no install and no network:

```bash
products/map-art/.venv/Scripts/python marketing/niton_pins.py              # p4, p5, p6
products/map-art/.venv/Scripts/python marketing/niton_pins.py --only p6
```

**Output.** `marketing/assets/niton/pins/<pin>.jpg`: 1000x1500 px (2:3), JPEG 4:4:4, under 400 kB. The files are committed, and the same inputs give the same bytes.

**Inputs.**
- The print files in `products/map-art/out/` (git-ignored), so run `generate.py all` first.
- Each print file must match the PNG checksum in its sidecar; otherwise the script stops.
- Posters are prepared exactly as `generate.py export-web` prepares them: bleed trimmed, paper in its screen tone, then a Lanczos resize. Nothing else is changed.

**Rules built in.**
- Brand fonts, colours and wordmark come from `brands/swiss-map-art-pod/`.
- Prices are read from `data/catalog/niton.json`. **Re-run the script after any price change**, because the pins show prices.
- Every pin carries "Daten: © swisstopo" and labels the posters as "Digitale Ansicht der Druckdatei".
- No rooms, people, quotes, reviews, discounts or deadlines.
- Place names only generic noun first.

## How a human posts a package

1. Download the artifact from the `render-content` GitHub Actions run (kept 7 days), or render locally.
2. Open `checklist.md` and follow it: watch the video, upload `video.mp4` on the phone in the TikTok app, use `thumbnail.jpg` as cover, paste `caption.txt`, switch on "Disclose post content" > "Your brand", add a Commercial Music Library sound if the file is silent, check the bio link, post.
3. Set the concept's `status` to `posted` in `data/content/<slug>.json` and fill `posted`.

## Recording metrics

At 48 h and 7 days, copy the numbers from TikTok analytics into the concept's `metrics` object in `data/content/<slug>.json`:

```json
"posted": { "date": "2026-12-20", "url": "https://www.tiktok.com/@account/video/..." },
"metrics": { "checked": "2026-12-22", "views": 0, "avg_watch_s": 0, "completion_pct": 0, "likes": 0, "comments": 0,
             "shares": 0, "saves": 0, "profile_visits": 0, "clicks": 0, "orders": 0, "notes": "" }
```

Decision rules (scale, iterate, kill) are in `research/marketing/content-experiment-framework.md` section 2.4. Never delete low performers except for policy reasons.

## CI

`.github/workflows/render-content.yml` runs on `workflow_dispatch` (inputs `store`, `concept`) and when `data/content/**` or `marketing/**` changes on `main`. It uses Node 24 via `actions/setup-node`, installs ffmpeg with apt, renders, and uploads `marketing/out` as an artifact (`retention-days: 7`). Permissions are `contents: read`; no binaries are committed and the workflow does not change concept statuses (set `rendered`/`ready-to-post` by hand).

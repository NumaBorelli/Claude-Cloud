# Content production pipeline and experiment framework

Written 2026-12-08. The decision thresholds below are our own working rules (estimates), not platform facts; recalibrate after the first 30 videos.

## 1. Production pipeline (concrete)

```
inputs                                   automated render                          outputs                         handoff
-----------------------------------      -------------------------------------     ---------------------------     ---------------------
data/catalog/<slug>.json (copy, images)  marketing/render.mjs <slug> <concept>     marketing/out/<slug>/<id>/      GitHub issue to operator
supplier images (permitted use only)     1. validate concept JSON vs schema        video.mp4 (1080x1920,30fps,     with caption + hashtags +
data/content/<slug>.json (concepts)         (script[] t/dur/text/visual)             H.264+AAC, captions burned)    link + download + checklist
OFL font, licensed music file            2. prepare stills (crop 9:16, @2x)        thumb.jpg (1080x1920)           Human posts, then fills
                                         3. TTS (optional): Kokoro EN/Piper DE     caption.txt (+ hashtags)         `posted` and `metrics`
                                         4. ffmpeg graph: zoompan, xfade, drawtext meta.json (voice id, music         in the content JSON
                                            hook, burned subtitles, audio mix       licence, tool versions, hash)
                                         5. loudnorm -14 LUFS, final checks
```

- Runs on Actions CPU (workflow_dispatch or on change of a concept with `status: scripted`). GPU-only steps (BiRefNet cut-outs, FLUX backdrops) run locally once and the small outputs are added to `data/catalog` or a `marketing/assets` folder (images < 5 MB, per architecture rule).
- Set `status: rendered` on success; the human sets `ready-to-post` after watching it, then `posted` with date and URL.
- Automatic quality gates before `rendered`: duration 8-40 s; resolution/format via ffprobe; text inside safe area; hook text present in first 1.5 s; every image used is listed in catalog with `kind` and source; no price shown unless equals catalog price; no forbidden claim words list (fake scarcity: "nur noch", "letzte Chance", "Bestseller" without evidence; medical claims). A human watch is mandatory for the first 10 videos of a store.
- Caption text: 1 sentence with search phrase + 3-5 hashtags + "Link in Bio" only if the bio link exists. Hashtags in the concept JSON `hashtags`. Disclosure setting "Your brand" noted in the handoff checklist.
- One master render, per-platform tweaks only in the caption and cover. Never upload with a platform watermark.

Input shape (existing `data/content` concept): `script[]` items map to beats; `visual` is a pointer to a catalog image id or a stock backdrop id (no free-text image generation in CI). Suggested extra fields (request to platform agent, schema owner): `lang`, `voice` (`none|kokoro:<id>|piper:<id>`), `music` (`{url, license, accessed}`), `hook_variant` (letter), `experiment_id`.

## 2. Experiment design

Unit = a concept variant. Because organic reach is noisy (the same video can get 200 or 200,000 views), we judge by rates and by repeated patterns, not single results.

### 2.1 What to vary (one variable at a time)
1. Hook (text and first visual) with the body identical. Highest leverage, cheapest to produce. Make 3 hook variants of the best body.
2. Format (demo vs satisfying vs POV) with the same product.
3. Length (15 s vs 30 s).
4. Voiceover vs text only; language DE vs EN.
5. Posting time (low priority; noise too high).

Rules: never post two variants of the same body within 48 h on the same account (TikTok may treat as duplicates); stagger days. Mark variants via `variant_of` and `experiment_id`. Each concept needs at least 3 comparable posts before a verdict.

### 2.2 Metrics to record (manual from native analytics; API later)
At 48 h and again at 7 days, per post: views, average watch time, watch-full-video % (completion), 2-second or 3-second view rate if shown (TikTok Studio shows retention graph), likes, comments, shares, saves, profile visits, link clicks, new followers. For the site: sessions from the bio link via UTM `?utm_source=tiktok&utm_campaign=<concept id>` (cookieless analytics only; whichever the infra agent provides), add-to-carts, orders (when live). Record in `data/content/<slug>.json` `metrics`: `{checked, views, avg_watch_s, completion_pct, likes, comments, shares, saves, profile_visits, clicks, orders, notes}`.
YouTube Analytics and Instagram Insights have APIs; TikTok metrics via API need a registered and approved app, so assume manual entry (about 3 min per post).

### 2.3 Derived scores
- Hook score = 2-3 s view-through (retention at ~3 s). Target >= 60 % (hypothesis).
- Body score = completion % and average watch / duration.
- Engagement quality = (shares + saves) / views. Target > 1.5 % good (hypothesis); shares and saves beat likes.
- Intent = link clicks / views and orders / clicks (the thing that matters; with CHF 0 and unlikely conversion in preview mode, clicks and add-to-carts are the proxy).

### 2.4 Decision rules (working defaults)
Compare with the account's own rolling median of the last 10 posts, not an external benchmark.

| Condition after >= 3 posts of a concept, at 7 days | Action |
|---|---|
| Median views >= 2x account median OR completion >= 50 % OR share+save rate >= 2 % | SCALE: make 3 new hook variants and 2 new product angles of the same body; post again within a week. |
| Within 0.5x to 2x of median, no signal | ITERATE: change the hook only; one more round of 3 posts. |
| < 0.5x median AND 3-s retention < 40 % in all 3 | KILL the hook; keep the body if completion is fine, else retire the concept (`retired`). |
| Any post > 10x median ("outlier") | Do not generalise: re-post a re-edited sibling to confirm repeatability before building on it. |
| Product-level: after 15 posts across >= 3 formats, no post with > 1,000 views and 0 clicks | Mark the product for rejection in research (a demand signal, not proof; consider that the account is still cold). |
| Account-level: first 10 videos | Measurement only; do not kill formats on the first 10 videos. |

Scaling means volume and variants first; there is no budget to boost. Never delete low performers except for policy reasons (deleted views are lost signal and flagged accounts).

### 2.5 Sample size reality
Early account views are tiny (tens to hundreds); do not read differences under ~30 % at these sizes. Use pooled comparisons across products (e.g., all "problem-first" hooks vs all "result-first" hooks) after 20+ videos. A minimal log in a table in the dashboard is enough; no stats library needed.

## 3. Weekly loop (human minutes)
1. Mon: review last week's metrics (15 min), update the content JSON.
2. Agents propose next week's concepts from the decision table; human approves.
3. Daily: post the day's package (about 5 min each) and set disclosure.
4. Keep a log of policy notices or reach drops.

## 4. Risks
- Policy: unoriginal-content demotion if many accounts use the same supplier footage; mitigate by unique edits and hooks.
- Account safety: posting from several accounts/devices behaves like bots; one account per store, posted by a human from a phone.
- Truthfulness: all claims must match supplier specs; no performance claims we cannot show.
- Time to signal is weeks; build the cadence before judging the niche.

# Free creative toolchain for 9:16 product videos and images

Written 2026-12-08; sources accessed 2026-12-08. "Verified" means read on the cited page today; items marked (general knowledge) were not re-fetched and should be confirmed in the tool's LICENSE file before first use. Nothing here was installed or run by this agent.

## Principles

- Product visuals must show the real item: only supplier images (with permission) or our own photos. Generative AI is only for backdrops, lifestyle context and abstract motion, labelled honestly (catalog `kind: lifestyle`/`illustration`).
- Everything must run headless; the CPU path must work on `ubuntu-latest` GitHub runners (no GPU), the GPU path is a local quality upgrade.
- Prefer tools whose licenses allow commercial use with no per-render fee.

## License table

| Tool | Use | License (commercial use) | Quality | Hardware | Verdict |
|---|---|---|---|---|---|
| ffmpeg | Composition: zoompan, xfade, drawtext, subtitles, overlay, loudnorm | LGPL-2.1+ by default, GPL if built with GPL parts (x264, libass? etc.); using the binary to make videos has no restriction on output (general knowledge; check build flags of the chosen binary) | Good for Ken Burns, crossfades, text; templating needed | CPU, fast | Core of the pipeline |
| Remotion | React-based video templates | Free "for individuals and companies of up to 3 people"; Automators plan "$0.01 per render ... minimum $100 per month"; Creators $25/month/seat; Enterprise from $500/month (https://www.remotion.dev/docs/license/pricing.md). Source-available, not OSI open source. | Excellent typography/animation | CPU (headless Chromium); slowish on Actions | Free for the operator while the company is 1-3 people. A hire or team growth or a license change would trigger fees. Optional, not core. |
| MoviePy | Python editing | MIT (general knowledge) | Fine for simple cuts, slow, text via ImageMagick/Pillow | CPU | Skip: ffmpeg direct is simpler |
| Motion Canvas | TypeScript animation | MIT (general knowledge) | Great for explainer animation | CPU, needs headless browser | Overkill |
| Editly | JSON-defined ffmpeg-based slides/transitions | MIT (general knowledge); maintenance status unverified | OK | CPU (needs node-canvas, GL) | Fragile on CI; our own ffmpeg script is more robust |
| Kokoro-82M | English TTS | Apache-2.0 weights (https://huggingface.co/hexgrad/Kokoro-82M ). 82 M parameters. Languages: American/British English, Japanese, Mandarin, Spanish, French, Hindi, Italian, Brazilian Portuguese. **No German** (https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md ) | Very good English | Small; CPU feasible (reported, not measured here) | English voiceover |
| Piper | TTS, German voices | Engine repo: GPL-3.0 (https://github.com/OHF-Voice/piper1-gpl ). Voices carry their own licenses in each MODEL_CARD; the voices doc warns some are restrictive and states Piper is intended for personal use/research. The German `thorsten` voice model card says CC0 (https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/thorsten/high/MODEL_CARD ). | Acceptable, slightly robotic | CPU, real time or faster | German voiceover; use only voices whose card states CC0/permissive; record the voice id and license in the content JSON. Running a GPL tool does not make our output GPL. |
| edge-tts | TTS via Microsoft Edge online service | Python library (license file suggests GPL-3.0, inferred). It talks to the endpoint of Microsoft Edge's read-aloud feature; "the service only accepts the SSML that Microsoft Edge itself generates" (https://github.com/rany2/edge-tts ). | Very good | Network | **Do not use.** It is an unofficial use of a Microsoft consumer endpoint with no commercial licence or SLA; it can be blocked at any time and Microsoft's terms for that service do not grant us rights to use the audio commercially. Same reasoning for scraping any web "free TTS" site. |
| Whisper / faster-whisper | Captions (ASR) with word timestamps | OpenAI Whisper: MIT; faster-whisper: MIT (general knowledge) | Excellent DE/EN | `small`/`base` on CPU OK for 30 s clips; GPU optional | For captions of our own TTS audio we already know the text, so use forced alignment of the script timing and Whisper only for a check. |
| rembg | Background removal | MIT code (general knowledge); each model has its own license (e.g., U2Net/ISNet are Apache or MIT; confirm per model) | Good | CPU OK (onnxruntime) | Use for packshots on supplier images with permission |
| BiRefNet | Higher-quality segmentation | Code MIT; the page states no separate weights license; the derivative RMBG-2.0 weights are "for only non-commercial use" (https://github.com/ZhengPeng7/BiRefNet ). Use the original BiRefNet weights, never RMBG-2.0. | Best edges | ~3.5-5.5 GB VRAM at 1024 px (author's numbers); no CPU numbers | Local GPU step; commit only the resulting PNG |
| FLUX.1-schnell | Backdrops/lifestyle images | Apache-2.0, "can be used for personal, scientific, and commercial purposes"; out-of-scope: disinformation, harassment, etc. (https://huggingface.co/black-forest-labs/FLUX.1-schnell ). Do not confuse with FLUX.1-dev (non-commercial). | High | 12 B parameters (general knowledge): fits 16 GB with fp8 / quantised weights or CPU offload; est. seconds to ~30 s per image on RTX 5070 Ti (estimate) | Local GPU only. Not for Actions (no GPU). |
| SDXL base 1.0 | Backdrops | CreativeML Open RAIL++-M (https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0 ); the model card says "intended for research purposes" but the licence itself permits commercial use with use restrictions (general knowledge; read LICENSE.md before use) | Good | Comfortable on 16 GB in fp16 (estimate) | Fallback to FLUX |
| TikTok Commercial Music Library | Music for business accounts | Pre-cleared for use on TikTok in branded content (600,000+ tracks per TikTok business blog; ~1 M per help page). Reported terms: videos with Commercial Sounds may only be posted within TikTok, not elsewhere (https://ads.tiktok.com/business/en-US/blog/audio-library-royalty-free-music , https://ads.tiktok.com/resources/help/article/how-to-use-the-commercial-music-library ) | Varied | n/a | Safe for TikTok only, picked inside the app; cannot be baked into our MP4 for other platforms |
| Pixabay music | Music files | Pixabay Content License: free commercial use, no attribution needed, modification allowed; cannot sell/distribute content standalone; trademark/branded content limits; you are responsible for third-party rights (https://pixabay.com/service/license-summary/ ). Content ID not addressed on that page; Pixabay tracks occasionally get false Content ID claims (general knowledge). | Mixed | n/a | Reasonable for baking music into the MP4 for all platforms; keep the track URL and download date in the content JSON as licence proof |
| YouTube Audio Library | Music | Free use in YouTube videos; terms vary per track (attribution required for some); intended for use on YouTube (general knowledge; not re-checked) | Mixed | n/a | Use only for YouTube; check each track's licence |

## Practical notes per area

**Video composition (core):** one ffmpeg filter-graph builder (Node script in `marketing/`) taking a script JSON. Building blocks: `scale`+`pad`/crop to 1080x1920; `zoompan` for Ken Burns on stills (render stills at 2x resolution before zoompan to avoid jitter); `xfade` for transitions; `drawtext` for hooks (needs a bundled OFL font, per ARCHITECTURE font rules); `subtitles`/ASS for burned captions with word-level highlight; `amix`+`loudnorm` for voice over music; `-c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart`, 30 fps. Keep MP4s < 50 MB, not in git.

**Voice:** the recommendation is "text on screen and music only" as the default, voiceover as a tested variant. English Kokoro, German Piper thorsten. Always disclose AI voice where the platform's AI label requires (verify).

**Captions:** since we generate the voice from a script with known timings, derive subtitle timing from script JSON `t`/`dur` and actual audio duration (ffprobe); run Whisper only if timing sync matters.

**Images:** product thumbnail = real product image on a clean background (rembg/BiRefNet cut-out) over a generated lifestyle backdrop, with the product unaltered (no AI-"improved" product). Generated backdrop images in the repo need `kind: lifestyle`, `license: Apache-2.0 (FLUX.1-schnell output)` and a prompt record.

**Music:** safest options, in order: (1) for TikTok, select a Commercial Music Library track in-app at posting; (2) for everything else, a Pixabay track baked in, with licence proof stored; (3) none (silent with captions, then the human adds trending/commercial sound in-app, which is also how TikTok promotes engagement). A business account cannot use the trending (general library) sounds; a personal account can but using them in promotional content is a licensing risk (TikTok: general-library songs are not pre-cleared for brands).

## Where each step runs

| Step | GitHub Actions (CPU) | Local GPU (RTX 5070 Ti) |
|---|---|---|
| Layout, zoompan, xfade, text, captions burn-in, audio mix | Yes | Yes |
| Piper/Kokoro TTS | Yes | Yes |
| rembg | Yes (slow but ok) | Yes |
| BiRefNet, FLUX, SDXL | No | Yes (one-off asset prep; commit small outputs or store as release assets) |
| Whisper small | Yes | Yes (faster) |

Reality check on Actions: `ubuntu-latest` has ffmpeg; confirm the build includes libx264, libass and drawtext/libfreetype before relying on it (not verified here).

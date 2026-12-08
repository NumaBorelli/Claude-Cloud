# Fadenabend: brand kit

Niche `adult-slow-craft-kits` · store slug `fadenabend` · written 2026-12-08 · launch scope D7 (Switzerland only, German first)

| | |
|---|---|
| **Name** | Fadenabend ("thread evening", built like *Spieleabend* or *Filmabend*) |
| **Slug / host** | `fadenabend`, i.e. `fadenabend.pages.dev` (no DNS record on 2026-12-08) |
| **One line** | Beginner sets for punch needle and embroidery, plus one reading set, for evenings with your hands instead of your phone. |
| **Lead tagline** | *Faden statt Feed.* |
| **Colours** | Linen `#F6EFE4` · ink `#2B211C` · madder red `#A3412A` · sage `#7D9174` / `#E3E8DA` · dark mode "Abend" |
| **Type** | Bricolage Grotesque 800 (display) + Atkinson Hyperlegible Next 400/700 (body), both OFL, self-hosted |
| **Signature device** | The running stitch (*Vorstich*): a dashed madder line that starts at a knot |
| **Files** | `tokens.json`, `tokens.css`, `logo.svg`, `logo-on-dark.svg`, `logo-mark.svg`, `logo.png` (1200 px), `logo-mark.png` (512 px), `fonts/` |

**Scope (coordinator update, 2026-12-08, after `research/reviews/niche-review.md`):**
- This store also carries a small reading collection, *Leseabend*: the cozy reading set at CHF 44.90. The book sleeve and the thumb page holder are only bundle parts or cart add-ons.
- The store is launch #2, not before about March 2027.
- No duration promise ("in one evening") until a beginner sample has been timed (UWG Art. 3 para. 1 lit. b; review section 6).

---

## 1. Name

### Candidates and pre-checks (2026-12-08)

| Candidate | Slug | Idea | `<slug>.pages.dev` | `.ch` | `.com` | `.de` | TikTok `@slug` | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Fadenabend** | `fadenabend` | thread + evening | free | free | free | free | free | **Chosen** |
| Feierfaden | `feierfaden` | Feierabend + thread | free | free | registered 2026-11-10, no site | registered | taken (account "Feierfaden", 0 videos) | Rejected: someone seems to be setting up this exact name right now |
| Abendstich | `abendstich` | evening stitch | free | free | free | free | free | Reserve 1. "ch" is hard for FR/IT speakers |
| Feierstich | `feierstich` | Feierabend + stitch | free | free | free | free | free | Reserve 2. Same; *Stich* can also mean a sting |
| Filuna | `filuna` | *fil/filo* + *luna* | **taken** ("FILUNA — Launching Soon") | free | registered 2001 (garden-centre site) | n/c | private account exists | Rejected |
| Stichweise | `stichweise` | "stitch by stitch" | free | free | registered 2026-05-31 ("Stichweise Studio wird geöffnet") | n/c | account exists | Rejected |
| Mondfaden | `mondfaden` | moon thread | free | registered (site "Mondfaden – Tarot & Seelenpfade") | registered 2026-06-27 | n/c | private account exists | Rejected (esoteric association; the moon is also the motif of the reading brand kit) |
| Stichling | `stichling` | stickleback-fish pun | **taken** (card-game score counter) | registered | registered 2013 | n/c | account exists | Rejected |
| Poco a Poco | `pocoapoco` | Italian "little by little" | **taken** (piano school) | free | registered 1998 | n/c | account exists | Rejected; generic phrase |
| Lenta | `lenta` | Italian "slow" | **taken** (Russian-language film site) | registered | registered | n/c | account exists | Rejected |

Also checked: Fadenruh and Garnabend were free everywhere, but both are weaker names. n/c = not checked, because the candidate had already failed.

**How each check was made (all on 2026-12-08):**
- **Domains (RDAP):**
  - `https://rdap.nic.ch/domain/<name>.ch`, `https://rdap.verisign.com/com/v1/domain/<name>.com` and `https://rdap.denic.de/domain/<name>.de`. HTTP 404 means not registered.
  - Control: `migros.ch` returned 200.
  - Registration dates come from the RDAP events. Nothing was registered or bought.
- **`pages.dev`:**
  - A DNS lookup of `<slug>.pages.dev`. Existing projects were fetched, and their page titles are quoted above.
  - Control: a random name had no record.
- **TikTok:**
  - The public profile page `https://www.tiktok.com/@<handle>` embeds a status code: 0 = exists, 10222 = exists but private, 10221 = not found.
  - Controls: `@tiktok` returned 0; a random handle returned 10221.
- **Web:**
  - One web search for `"Fadenabend"`: no business, product or social account uses the word. The closest hits were unrelated *Faden…* names.
  - One combined search for the reserves: no hits.

**Could not be verified (owner task before launch):**
- **Trademark registers:**
  - swissreg.ch returned only "Application startup failed" (a JavaScript-only app).
  - EUIPO eSearch reset the connection.
  - TMview's search API answered "Request Rejected" (a web firewall). I did not try to work around it.
  - **So no trademark search was done.** The owner must search "Fadenabend" and close variants on swissreg.ch and TMview (CH + EU + WIPO). The relevant classes are probably 23 (yarn, thread), 24 (embroidery fabric), 26 (needles, hoops, needlework goods), 16 (printed instructions), 35 (online retail) and 41 (video courses). Confirm them with the EUIPO TMclass tool.
- **Instagram:** a logged-out profile URL returns the same login page for real and invented handles, so handle availability is unknown.

### Why Fadenabend

- **It says the product, not a promise.** An evening with thread is the experience we sell. Unlike "in einem Abend fertig", it does not claim a duration. It reads at a glance, the way *Spieleabend* does.
- **It carries the reading collection.** In German, *Faden* is also the thread of a story: *der rote Faden*, *den Faden verlieren*, *den Faden wieder aufnehmen*. So "Abende mit Faden: mit Nadel oder mit Buch" is natural, not forced. Copy for the reading set: «Damit du den Faden nicht verlierst.» The name therefore does not feel too narrow after the scope change.
- **It is pronounceable in DE, FR and IT.** It has no *ch*, *sch*, umlaut or ß, and the slug is plain ASCII.
- **It is clean on every check we could run.** All three domains, the `pages.dev` project name and the TikTok handle were free on 2026-12-08.
- **It is not Swiss-sounding.** It uses no "Swiss/Schweiz/Helvetia", no *-li* diminutive and no dialect word, so there is no origin association for China-made goods (MSchG Art. 47 para. 3 lit. c; legal research A8).
- **Weakness:** it is a compound of two common words, so an examiner may find it only weakly distinctive. That is one more reason for the owner's register search.

---

## 2. Positioning

### Audience

- **Primary persona: "die Feierabend-Einsteigerin".** An illustrative persona built from the research brief: women 20-45 in German-speaking Switzerland, beginners, wanting a screen-free evening hobby or a gift (`research/market/niche-report.md` section 9). TikTok CH is 67.2% female (DataReportal, cited there).
  - Has never done punch needle or embroidery and has seen it on TikTok.
  - Evenings default to the phone. She wants something with her hands that ends in a piece she can show or use.
  - Fears: confusing instructions, missing parts, a loose hoop, too little yarn, a result that looks nothing like the photo, and money wasted on a "Temu-Qualität" kit.
  - Compares prices and knows Galaxus and Manor exist. Pays by card or TWINT.
- **Secondary persona: the gift buyer.** Buys for a friend, sister or mother; Mother's Day is Sunday 9 May 2027. Wants a complete box, a clear price and an honest delivery range. For China items, the order cut-off before Mother's Day is about mid-April (review section 6).
- **Reading collection (*Leseabend*):** the same women, on evenings when they read instead of stitching. Keep it to about 1 post in 5, so the TikTok account stays clearly classified as crafts (review section 7).

### Problem and promise

- **Problem:**
  - Beginner kits often come with instructions that don't fit the kit; Amazon.de reviews complain about English-only leaflets (product research).
  - Loose cheap hoops and short yarn make the first piece fail.
  - Generic tutorials show a different kit.
- **Promise:** a set you can actually finish as a beginner. Everything is in the box, there is a step-by-step video for **exactly this set**, and the labels are honest (difficulty, measured time, size, contents, dispatch country, delivery range).
- **What the promise depends on.** It is only true once the review's gates have passed (sample tested, drum-tight frame, enough yarn, German video made, DE/FR/IT insert confirmed). Until then the store stays in preview.

### Value proposition

> Für Erwachsene, die abends etwas mit den Händen machen möchten statt zu scrollen: Fadenabend verkauft wenige, getestete Einsteiger-Sets für Punch Needle und Sticken, und ein Leseset. Zu jedem Set gibt es unser eigenes Video, eine ehrliche Angabe zu Schwierigkeit, Zeitbedarf, Inhalt und Lieferzeit, und einen Preis inklusive Versand.

### Differentiation from Swiss retailers

Galaxus, Manor and Brack sell branded kits (Folia, DMC, Rico, Creativ Company) at about CHF 15.70-27.95 with fast domestic delivery (`data/niches.json` evidence, accessed 2026-12-08).

- **Where we lose, and never claim otherwise:** price per kit (ours are about 1.2-1.7x higher, review section 1) and delivery speed (from China). Never write "günstiger" or "schneller".
- **Where we can win:**
  1. **Curation for adult beginners.** A handful of sets, each tried on our own sample, each with a difficulty level, measured time and finished size.
  2. **A video per set.** Not a generic tutorial but this kit, start to finish, in German. The review notes that "German instructions" alone is weak, because the Swiss-shelf kits are DACH products.
  3. **Sensible bundles:** a second project with the first (punch needle starter + coaster), a 3-design set and the reading set. All stay at or under the CHF 62 import line.
  4. **The process is the catalogue.** TikTok shows how each set is made; the store matches the videos one to one.
  5. **A ritual, not a product list:** evenings with thread, whether a needle or a book.

### Messaging pillars

| # | Pillar | Says | Proof needed before using it |
|---|---|---|---|
| 1 | **Fertig statt frustriert** | Beginner sets that hold up: tight frame, enough yarn, a clear pattern | Sample passes the three quality gates (review section 6) |
| 2 | **Genau dieses Set, Schritt für Schritt** | Our own German video and PDF per set | The video exists for that SKU |
| 3 | **Alles drin, alles ehrlich** | Contents, difficulty, measured time, dispatch country, measured delivery range, price incl. shipping | Measured values; otherwise the field is hidden |
| 4 | **Abende mit Faden** | Hands busy, phone away; crafting or reading | Lifestyle wording only, no health effect |
| 5 | **Schön zum Verschenken** | Complete sets and bundles under CHF 62 | An honest cut-off date before gift days |

---

## 3. Voice

### Du, not Sie

- **Du everywhere the brand speaks:** shop UI, product pages, FAQ, emails, captions.
  - The audience is 20-45 and arrives from TikTok, where everything is "du". The playbook's own hook examples are "Wenn du …".
  - Craft instruction is a teacher at your side, not a notice from an office.
- **Legal pages stay "Sie".** The shared templates (`packages/commerce/src/legal/de.js`) are formal. Precise, formal legal text is normal in shops that otherwise say "du", and one template serves every store. In phase 2 the store's own UI strings (`i18n.js`, which are "Sie" in the template) get overridden to "du".

### Tone

- **Warm, calm, encouraging:** "Das ist normal am Anfang." Not cheerleading.
- **Concrete:** sizes, numbers and steps instead of adjectives.
- **Honest, especially about limits:** delivery time, what the back looks like, what you still need (scissors).
- **Light humour, mostly thread puns.** At most one per page, never in legal or safety text.

### Writing rules (Swiss Standard German)

- Always "ss", never "ß": *Grösse, gross, Strasse, schliessen, Spass, heisst*.
- Prices as **"CHF 27.90"**. Percentages as **"8,1 %"** (federal style). Dates as "9. Mai 2027". Quotes in «Guillemets».
- *innert*, *allfällig* and *parkieren* are fine (language, not origin).
- Inclusive: "Einsteigerinnen und Einsteiger", or neutral wording ("für den Anfang", "ohne Vorkenntnisse", the latter only if the guide supports it). No gender star.
- Short sentences, one idea each, verbs over nouns.
- No "inkl. MWST": the operator is not VAT-registered (MWSTG Art. 27).

### Words

| Use | Avoid (and why) |
|---|---|
| Feierabend, Abend, in Ruhe, gemütlich | *Stressabbau, gegen Stress, Angst, Therapie, heilt, beruhigt nachweislich, Burnout*: health claims, red list #11 / MepV |
| Stich für Stich, Schritt für Schritt | *wirkt wie Meditation*, *Achtsamkeitstraining* (effect claims). "zur Ruhe kommen" only as lifestyle |
| dein erstes Stück, fertig, zeigen, verschenken | *in einem Abend fertig* and *in 2 Stunden*: only with a measured time from our sample |
| Set, Starterset, Stickset, Punch Needle, Sticken, Stickrahmen, Garn, Stoff | *Bastelset* and *kinderleicht*: childish, and the sets are 14+ with sharp needles. *Stickstoff* means nitrogen |
| alles drin, auf Deutsch erklärt (once the video exists) | *Swiss made, Schweizer Qualität, aus der Schweiz* (for the goods), Swiss cross or flags: MSchG Art. 47 |
| Versand im Preis enthalten / inklusive Versand | *kostenloser Versand* (it isn't free, it's included), *Lieferung in 2 Tagen* |
| ehrlich, gemessen, unser Muster | *nur noch 3, Bestseller, Kundenliebling, statt CHF …, −50 %, Countdown*: UWG Art. 3 para. 1 lit. b, PBV |
| den Faden (nicht) verlieren, Faden statt Feed | *perfekt* (puts pressure on beginners), *Must-have, viral, Hack*; English BookTok words (*cozy, aesthetic, vibes*) |

### Taglines

None of them promises a duration.

1. **Faden statt Feed.** (lead)
2. Stich für Stich in den Feierabend.
3. Hände beschäftigt, Handy weg.
4. Alles drin. Alles erklärt. (only once every listed set has its video)
5. Den Faden wieder aufnehmen. (crafts and reading)

*Reserved:* «Dein erstes Stück an einem Abend.» Use it only after a beginner sample has been timed, and then always with the measured time next to it.

### Microcopy (German, du)

| Where | Copy |
|---|---|
| Add to cart (button) | **In den Korb** (accessible name: "In den Warenkorb") |
| Added (toast) | Liegt im Korb. · *Zum Korb* |
| Cart icon (aria) | Warenkorb, 2 Artikel |
| Add-on (page holder) | Nur zusammen mit einem Set erhältlich. |
| Empty cart | **Dein Korb ist noch leer.** Such dir ein Set aus: Alles ist drin, und wir zeigen dir jeden Schritt. · *Zu den Sets* |
| Preview banner | **Vorschau:** Wir richten Fadenabend gerade ein. Bestellen geht noch nicht, und Preise und Sets können sich noch ändern. |
| Checkout disabled | **Noch keine Bestellungen möglich.** Du kannst stöbern und den Korb füllen. Es wird nichts belastet und nichts bestellt. |
| 404 | **Hier hat sich der Faden verheddert.** Diese Seite gibt es nicht (mehr). · *Zur Startseite* · *Zu den Sets* |
| Price note | Versand inklusive |
| Shipping line (product) | Versand aus China direkt zu dir · in der Regel **[X–Y] Werktage** (gemessen; vor dem Start einsetzen) · Versand im Preis enthalten |
| Import note (shipping page and FAQ) | Bis **CHF 62** inklusive Versand fallen in der Regel keine Einfuhrsteuer und keine Verzollungsgebühr an. |
| Import note (cart, total > CHF 62) | Dein Korb liegt über CHF 62 inklusive Versand. Weil die Sets aus dem Ausland kommen, können bei der Zustellung Schweizer Einfuhrsteuer (8,1 %) und eine Gebühr des Transporteurs anfallen (Beispiel Post: CHF 16.00 + 3 %). Diese bezahlst du bei der Zustellung. Mehr dazu unter *Versand*. |
| Separate parcels | Bestellst du mehrere Sets, kann die Lieferung in mehreren Paketen kommen. |
| Contact sent | Danke! Wir antworten dir per E-Mail. |
| Safety (product page; insert in DE/FR/IT) | Für Erwachsene und Jugendliche ab 14 Jahren. Enthält eine spitze Nadel. Nicht für Kinder. |
| No reviews yet | Noch keine Bewertungen: Wir sind neu. Zeig uns dein erstes Stück, wir freuen uns. |

Notes on the microcopy:
- **Import note:** the threshold, rate and fee follow legal research A9. Make the Post fee a config value with an "as of" date (gap G4).
- **Safety drafts for the insert:**
  - FR: «Pour adultes et adolescents dès 14 ans. Contient une aiguille pointue. Ne convient pas aux enfants.»
  - IT: «Per adulti e ragazzi dai 14 anni. Contiene un ago appuntito. Non adatto ai bambini.»
  - Drafts only: have them checked, and match them to the actual product.

---

## 4. Visual identity

The look is "linen, thread and a lamp". It is tactile and daylight-calm, with one warm natural-dye red. It is deliberately unlike the portfolio's siblings:
- The map brand: Barlow and DM Mono, technical and cartographic.
- The reading brand kit "Lesemond" (no longer a separate store): Instrument Serif and Literata, a night palette with wine and moon gold.

That is why there are **no serif headlines, no moon, no gold and no contour lines** here.

### Colour

Source of truth: `tokens.json`; CSS: `tokens.css`. There are two modes: **Leinen** (light, default) and **Abend** (dark, follows `prefers-color-scheme`).

| Role | Leinen | Abend | Use |
|---|---|---|---|
| `--color-bg` | `#F6EFE4` linen | `#1C1613` walnut | page |
| `--color-surface` | `#FFFBF5` cotton | `#251E1A` | cards, drawer, inputs |
| `--color-surface-2` | `#E3E8DA` pale sage | `#2B2B22` | alternating bands, facts band |
| `--color-surface-3` | `#EDE3D3` deep linen | `#30271F` | image placeholders |
| `--color-text` | `#2B211C` ink | `#F3EBDF` | text |
| `--color-muted` | `#67584E` | `#C4B5A5` | secondary text |
| `--color-accent` | `#A3412A` madder | `#EE8D6E` coral | buttons, running stitch, key UI |
| `--color-accent-contrast` | `#FFFBF5` | `#2A130C` | text on accent |
| `--color-link` | `#953A24` | `#F2A085` | links (underlined) |
| `--color-secondary(-ink/-soft)` | `#7D9174` / `#46603F` / `#E3E8DA` | `#9DB394` / `#B5CAAB` / `#2B2B22` | sage: difficulty badges, decoration. The plain `secondary` is never used for text |
| `--color-notice-*` | `#F8E6B4` / `#4A3400` / `#D69A2B` | `#3D2F0E` / `#FBE3A6` / `#8A6A1C` | preview banner |
| `--color-focus` | `#2F57B0` | `#8FB0FF` | focus ring |

**Contrast check (WCAG 2.2 AA), computed from tokens.json by script, 62 pairs, all pass.** The worst case per role in light mode:

| Pair | Ratio |
|---|---|
| text | 12.36 |
| muted | 5.36 |
| link | 5.78 |
| accent-contrast on accent | 6.09 |
| accent-ink on accent-soft | 7.05 |
| secondary-ink | 5.60 |
| notice | 9.52 |
| danger | 6.67 |
| UI (≥ 3:1 needed): border-strong | 3.42 |
| UI: focus | 5.91 |
| UI: accent on bg | 5.49 |

Dark mode is higher throughout; its lowest pair is border-strong at 3.66. Video hook text on the accent box: 6.09.

### Type

| Role | Font | Weights | Why |
|---|---|---|---|
| Display | **Bricolage Grotesque** (Mathieu Triay, OFL 1.1). The static 800 is the 96 pt optical size | 800 | *Bricolage* is French for DIY. Lively ink traps feel hand-cut, not technical; clearly not the siblings' serif or DIN look |
| Body | **Atkinson Hyperlegible Next** (Braille Institute et al., OFL 1.1) | 400, 700, 400 italic | Built for legibility, which suits step-by-step instructions. Its friendly quirks match the display face |

- **Files in `fonts/`:**
  - Web: latin-subset woff2 from Fontsource (total ≈ 61 KB): `bricolage-grotesque-latin-800-normal.woff2` and `atkinson-hyperlegible-next-latin-{400-normal,700-normal,400-italic}.woff2`.
  - Video (ffmpeg): static TTFs cut from the google/fonts variable files with fontTools: `BricolageGrotesque-96pt-ExtraBold.ttf` (opsz 96, wdth 100, wght 800), `AtkinsonHyperlegibleNext-Regular.ttf` and `AtkinsonHyperlegibleNext-700.ttf`.
  - Licences: `OFL-BricolageGrotesque.txt` and `OFL-AtkinsonHyperlegibleNext.txt` from google/fonts. Neither declares a Reserved Font Name, so the static instances keep their names.
- **Scale:**
  - Hero `clamp(2.5rem … 4.5rem)`, 800, tracking −0.02em, leading 1.08.
  - H2 `--text-3xl`; H3 in body bold.
  - Body 17 px (`--text-base: 1.0625rem`), leading 1.6, measure ≤ 40rem.
- **Prices in the display face.** Atkinson's slashed zero reads oddly in "CHF 19.90".
- Headlines are sentence case. All caps only for tiny labels, with tracking 0.08em.

### Logo

| File | Use |
|---|---|
| `logo.svg` | The wordmark: lowercase "fadenabend" drawn as one monoline thread (8 units, round caps), with a running-stitch underline that starts at a knot. Hand-coded paths; no font needed |
| `logo-on-dark.svg` | The same with ink `#F3EBDF` and stitch `#EE8D6E`, for dark mode and dark photos |
| `logo-mark.svg` | Compact mark and favicon: an embroidery hoop (double ring, two lugs and the tension screw) holding one madder thread loop. The linen fill keeps it visible on dark tabs |
| `logo.png` / `logo-mark.png` | Transparent rasters (1200x258, 512x512) for the video renderer and for social avatars |

**Rules:**
- Clear space is at least the height of the "a" bowl on all sides.
- Minimum widths: wordmark 96 px on screen (the stitch line goes thin below that); mark 16 px.
- Only these two colourways, never the stitch in another colour, never outlined or with a shadow.

**Design note.** A single clamp made the first mark read as a stopwatch, which is wrong for a "slow" brand. Two lugs and a screw read as a hoop.

### Signature device: the running stitch

- A dashed madder line (`--pattern-stitch-x/-y`: 10 px dash, 7 px gap, 2 px; on SVG, round caps) that **starts at a knot** (a dot).
- **Use it for:** underlining one key word in a headline, section dividers, the left rule of fact lists, the border of the "Was ist im Set" box, and progress through steps.
- **Limits:** at most one per viewport, and never as a decorative frame around everything.

### Iconography

- Monoline, 24 px grid, 1.75 px stroke, round caps and joins, matching the wordmark's thread.
- Small solid dots only as "knots".
- Motifs: hoop, needle with thread, scissors, yarn ball, box, parcel, book, bookmark ribbon, clock (only next to measured times).
- **Difficulty** is shown as three small hoops, filled up to the level: ● ○ ○ "Einsteiger", ● ● ○ "Mit etwas Übung", ● ● ● "Fortgeschritten". Only level 1 at launch.

### Spacing, radius, shadow, motion

- **Spacing:**
  - A 4 px-based scale (`--space-1` 4 px … `--space-8` 72 px).
  - Generous section rhythm (`--space-section` 56-104 px), because calm needs air.
  - Mobile gutter 16 px.
- **Radius:**
  - Soft, not bubbly: 4 / 8 / 14 px. Images 8 px.
  - Buttons and chips are pills. Step numbers are circles (hoops).
- **Shadow:**
  - Flat by default; surfaces separate by colour.
  - `--shadow-md` only for cards on hover, the drawer and popovers. Shadows are warm-tinted, never "floating".
- **Motion:**
  - Calm: 240 ms with `--ease-out`; fades and 4 px rises.
  - The hero stitch line may "sew itself" once (stroke-dashoffset, ≤ 600 ms).
  - No parallax, no auto-advancing carousels, no bounce. `prefers-reduced-motion` sets durations to 0.

### Photography and video art direction (own samples only)

- **Light:**
  - Daylight from the side (a window) for product shots.
  - For "Abend" mood shots, one warm lamp (2700-3000 K).
  - Never mixed colour temperatures in one frame.
- **Surfaces and props:**
  - Linen cloth, light wood, sage or clay paper.
  - Our own neutral props. No third-party logos.
  - **No recognisable book covers** (they are copyrighted artwork). Show books inside the sleeve, with spines turned away, or with plain cloth covers.
- **Shots per set:**
  - A top-down **"Was ist im Set"** flat-lay with every part visible.
  - Hands at work at a 3/4 angle.
  - A macro of loops and stitches.
  - The **back side, honestly**.
  - The finished piece in use (on the wall; coasters under a cup).
- **Formats:** product 4:5 (1600x2000), detail 1:1, video 9:16 1080x1920 inside the playbook's safe area.
- **Hands:** real, natural, short neutral nails. Faces are optional.
- **Honesty:**
  - Photograph the exact item sold (our sample) and label it «Unser Muster».
  - Show beginner-level results, not expert pieces.
  - No colour "improvements".
  - **No supplier or marketplace images without written permission.**
  - AI-generated images never as product images. If used at all, only as labelled illustrations.
- **Grade:** warm-neutral, true yarn colours, slightly lifted shadows. Never the dark candlelit "BookTok" look.
- **Video:**
  - Phone on an overhead rig, motion at frame 0.
  - Natural sound (the punch-needle "pop" is the hook).
  - Only licensed or library music.
  - Captions burned in: body font on a dark box. Hooks: display font on a madder box.
  - Prices on screen go in the display font, because Atkinson's zero is slashed ("CHF 27.9Ø").
  - Tested on 2026-12-08: ffmpeg drawtext renders umlauts, «», "·" and "%" with these TTFs ("%" needs `expansion=none`).

---

## 5. Store structure (proposal for phase 2)

**Line-up (coordinator, 2026-12-08). Every item is still gated on samples, cost limits and one-parcel shipping:**

| Product | Price |
|---|---|
| Punch-Needle-Starterset | CHF 27.90 |
| Punch Needle: Starterset + Untersetzer (bundle) | CHF 39.90 |
| Stickset für den Anfang (1 design) | CHF 19.90 |
| Stickset mit 3 Motiven | CHF 44.90 |
| Leseset (cozy reading set: sleeve, page holder, mini annotation set, 2 flexible magnetic bookmarks) | CHF 44.90 |

The page holder is offered only as a cart add-on and cannot be bought alone (review section 2.3).

### Navigation

- **Mobile header:** wordmark · search · *Korb (n)* · menu.
- **Menu:**
  - *Sets*: Punch Needle, Sticken, Leseabend, Zum Verschenken.
  - *So geht's*: one guide page per set (video + PDF) and "Welche Technik passt zu mir?".
  - *Über uns*, *FAQ*.
- **Footer:**
  - Versand, Rückgabe & Gewährleistung, Kontakt, Impressum, Datenschutz, AGB.
  - One honest line: «Hinter Fadenabend steht ein Einzelunternehmen in der Schweiz. Unsere Sets werden aus China verschickt.»

### Collections

| Collection | Contains | Note |
|---|---|---|
| **Punch Needle** | starter set, starter + coasters bundle | lead collection |
| **Sticken** | 1-design set, 3-design set | |
| **Leseabend** | the reading set (+ page holder as add-on) | small; "den Faden nicht verlieren" |
| **Zum Verschenken** | the bundles and sets | a tag view, not separate stock |
| *(later)* **Kleine Projekte** | quick sets | Not "Ein-Abend-Projekte" until timed |

### Home page, top to bottom

1. The preview banner (from the core).
2. **Hero:**
   - H1 «Faden statt Feed.» with a stitched underline under "Faden".
   - Sub: «Punch-Needle- und Sticksets für den Anfang. Alles im Set, und zu jedem Set ein Video, das dir jeden Schritt zeigt.»
   - CTAs: *Sets ansehen* · *Welche Technik passt zu mir?*
   - Image: our own hands-at-work photo. Until samples exist, a labelled illustration.
3. **So läuft dein Fadenabend:** 3 hoop-numbered steps (Set auspacken → Video starten → Stich für Stich).
4. **Die Sets:** 4 cards with difficulty hoops, the measured time (hidden until measured), «Versand inklusive» and the price.
5. **Punch Needle oder Sticken?** Two cards: rhythm and loops versus lines and detail.
6. **Leseabend teaser:** one card.
7. **Facts band (sage):**
   - Versand aus China, [X–Y] Werktage (measured).
   - Preis inklusive Versand.
   - Bis CHF 62 in der Regel keine Einfuhrabgaben.
   - 2 Jahre Gewährleistung, Mängel per Foto melden.
8. **Faden statt Feed:** plain links to TikTok, Instagram and Pinterest. No embeds, no trackers.
9. **FAQ teaser** (3 questions), then the footer.

### Product page: what a beginner needs to see

1. **Gallery:** own photos labelled «Unser Muster». The video is the 2nd slide.
2. **Title, subtitle and price:** "CHF 27.90 · Versand inklusive", with the price in the display face.
3. **Auf einen Blick:**
   - Schwierigkeit (● ○ ○ Einsteiger).
   - Zeitbedarf: «bei unserem Test: ca. X Std.», only when measured; otherwise the row is hidden.
   - Fertige Grösse.
   - Techniken.
4. **In den Korb.** For the reading set, the page-holder add-on goes here.
5. **Lieferung:** «Versand aus China · in der Regel X–Y Werktage». Measured, with a link to *Versand*.
6. **Was ist im Set:** a checklist with the flat-lay photo, framed by the running stitch. Also **Was du zusätzlich brauchst** (e.g. scissors).
7. **Schritt für Schritt:** our video, self-hosted MP4 with captions and a poster frame. No YouTube embed (privacy). Plus the PDF.
8. **Ehrlich gesagt:** beginner notes («Die Rückseite sieht am Anfang wild aus, das ist normal»).
9. **Sicherheit:** 14+, sharp needle, warnings in DE/FR/IT on the insert. **Gewährleistung:** 2 years, missing parts by photo, refund preferred over reshipping.
10. **FAQ**, then **Dein nächstes Projekt**.

### Trust elements that are honest at launch

**Use:**
- Real policies in plain words.
- The dispatch country on every product.
- **Measured** delivery ranges with the measuring date.
- The price includes shipping, plus the CHF 62 note.
- Photos of our own samples.
- The Impressum and the sole-proprietor line.
- A reachable email.

**Leave out until real:**
- Reviews or stars (show the "Noch keine Bewertungen" line).
- Payment badges (until Stripe is live, TWINT only once approved).
- Reply-time promises (until the owner commits to one).
- "Trusted by", counters, stock levels, timers, "statt" prices.
- Gift-delivery dates (only with a cut-off derived from measured times).

---

## 6. TikTok angle

### Rules for every post

- **Formats** come from `research/marketing/tiktok-organic-playbook.md`.
- **Captions and prices:**
  - Motion at frame 0.
  - Burned-in captions of 2-5 words per line.
  - Real CHF prices.
  - The "Your brand" disclosure is switched on.
- **Claims:**
  - No duration claims until a sample is timed.
  - No health effects.
  - Never the page holder as a hero; the reading set is shown as a whole.
- **Tilt to Switzerland** (the review estimates CH at about 6% of the German-language TikTok audience):
  - CHF prices and «Versand in die Schweiz».
  - Swiss German voice-over as an A/B variable.
  - **Never** Swiss symbols or "Swiss" next to the goods.
- **Measure** CH bio-link clicks and add-to-carts, not views.

### Hook ideas

| # | Format | Frame 0 | Hook (on-screen text / voice) | Product |
|---|---|---|---|---|
| 1 | Satisfying / ASMR | Macro: the needle punching through the fabric, natural sound | «Dieses Geräusch, wenn die Punch Needle durch den Stoff geht.» | Punch-Needle-Starterset |
| 2 | Result first (flip) | The flat back side, then a hard cut to the looped front | «Ich hab nur auf der Rückseite gearbeitet. Jetzt dreh ich um.» | Starterset |
| 3 | POV | Phone face-down on a sofa arm, hands reach for the hoop | «POV: 20 Uhr, Handy im anderen Zimmer, Faden in der Hand.» | any set |
| 4 | Audience call-out | Needle pulling the first stitch through | «Wenn du noch nie gestickt hast: So sieht dein erster Stich aus.» (Swiss German VO variant: «Wenn du no nie gstickt häsch …») | Stickset für den Anfang |
| 5 | Series | The 3 hoops side by side, then a zoom on the first | «Teil 1 von 3: Das erste Motiv aus dem 3er-Set.» (Use «Abend 1 von 3» only once timing supports it) | Stickset mit 3 Motiven |
| 6 | Problem → solution | A crumpled leaflet (no brand visible) pushed aside; the phone shows our video | «Set gekauft, Anleitung nicht verstanden? Darum gibt's zu jedem Set ein Video.» (no rival named) | any set |
| 7 | Specific number / unboxing | Top-down: the bundle's parts land on linen one by one | «Alles für 2 Projekte: CHF 39.90, Versand in die Schweiz inklusive.» | Starterset + Untersetzer |
| 8 | Curation (reading, about 1 post in 5) | A book slides into the sleeve; the bookmark goes in | «Damit du den Faden nicht verlierst: Das steckt in unserem Leseset.» | Leseset |

**Mother's Day variant (April 2027):**
- «Schenk ihr einen Fadenabend.»
- Only with the measured order cut-off on screen.

**Hashtags:** 3-5, for example `#punchneedle #sticken #handarbeit #feierabend`, plus `#leseabend` for the reading set.

---

## 7. Handoff notes for phase 2

- **Tokens:** `tokens.css` defines every variable the reference template uses (68 checked by script) plus the brand extras. Copy it over `src/styles/tokens.css`, then point the `@font-face` urls at the store's copy of the woff2 files. Bundling them via `src/` makes Vite apply the base path; verify that at build time.
- **Header logo:** inline SVG or `<picture>`, switching to `logo-on-dark.svg` under `prefers-color-scheme: dark`. Favicon: `logo-mark.svg`.
- **UI strings:** override the template's German strings to "du" and to the microcopy above.
- **Prices:** the price note must be "Versand inklusive". Never use `price_note_vat`; the template's `zzgl. Versand` does not apply, because the price includes delivery.
- **Video renderer** (`marketing/render.mjs`):
  - It reads `accent`/`background`/`text` from tokens.json.
  - It picks fonts by filename. Exactly one file matches each pattern: `…ExtraBold.ttf` for the head font and `…-Regular.ttf` for the body font. `AtkinsonHyperlegibleNext-700.ttf` is deliberately named so it doesn't match.
  - The explicit paths are in `tokens.json → video`.

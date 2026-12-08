# Niton: brand kit (`swiss-map-art-pod`)

Map-art posters of Swiss mountains, lakes and regions, drawn from open elevation and lake-floor data and printed on demand. **Launch store #1** (coordinator, after `research/reviews/niche-review.md`). Written 2026-12-08.

| | |
|---|---|
| Brand | **Niton** (wordmark set in caps: NITON) |
| Store slug | **`niton`**: `stores/niton/`, `data/catalog/niton.json`, `niton.pages.dev` (free on 2026-12-08). Fallbacks: `niton-karten`, `nitonkarten` (also free) |
| Brand-kit folder | `brands/swiss-map-art-pod/` (niche id, so the video renderer finds it) |
| Promise | Your mountain, your lake, drawn from measured data: a calm, precise picture of the place you love. |
| Primary tagline | **Dein Berg, gezeichnet aus Höhendaten.** |
| Files | `tokens.json`, `tokens.css`, `poster-palettes.json`, `logo.svg`, `logo-inverse.svg` (dark backgrounds), `logo.png` (1200 px, transparent), `logo-mark.svg`, `logo-mark.png` (512 px), `fonts/` (TTF and `web/*.woff2`, OFL licences) |

---

## 1. Name

### Candidates and checks (all on 2026-12-08)

How each check was done:
- **pages.dev:** a DNS lookup. NXDOMAIN means no Cloudflare Pages project uses the name.
- **TikTok:** the public profile page. `statusCode 10221` means "user not found"; a nonsense control handle returned the same code.
- **Web:** one web search for "Niton" plus poster/map, and direct fetches of the domains named below.

| # | Name (slug) | Idea | DE / FR / IT | Checks | Verdict |
|---|---|---|---|---|---|
| 1 | **Niton** (`niton`) | The Pierre du Niton: a boulder in Geneva harbour that carries the reference mark for Swiss height measurement (373.6 m) | The same word in all three; the origin is French-speaking | pages.dev free. TikTok `@niton` is taken; `@niton.karten`, `@nitonkarten`, `@niton.atelier`, `@nitonprints` are free. `niton.ch` is "Le Niton", a housing co-operative in Geneva (real estate, fetched). Thermo Scientific sells "Niton" XRF analysers (class 9; from general knowledge, not checked in a register). The web search found no poster or map brand called Niton. | **Chosen** |
| 2 | Linie & Lot (`linieundlot`) | Contour line plus sounding lead (mountain plus lake depth) | Meaning only in DE; FR "lot" = batch, IT "lotto" = lottery | pages.dev and TikTok free | Runner-up |
| 3 | Grat & Grund (`gratundgrund`) | Ridge plus lake bed | DE only; "Grund" is hard in FR/IT | pages.dev and TikTok free | Reserve |
| 4 | Firnlicht (`firnlicht`) | Light on old snow | DE only | pages.dev free | Rejected: a mood, no data story |
| 5 | Hypso (`hypso`) | Hypsometry | Works | pages.dev free; TikTok `@hypso` taken | Rejected: clinical and crowded |
| 6 | Altum (`altum`) | Latin for both height and depth | Works | pages.dev **taken** (a CrossFit gym); a common company name | Rejected |
| 7 | Kote (`kote`) | Swiss word for spot height (FR "cote", IT "quota") | Partly | pages.dev **taken** | Rejected |
| 8 | Isohypse (`isohypse`) | Contour line | Works | pages.dev **taken**; descriptive, so weak as a mark (MSchG Art. 2 lit. a) | Rejected |
| 9 | Aequi (`aequi`) | Contour interval (Äquidistanz) | Pronunciation unclear | pages.dev free | Rejected |
| 10 | Hausberg (`hausberg`) | "Your local mountain" | DE only; a common word | pages.dev free | Rejected as a name; **kept as a collection** |

### Why Niton

- **It holds the whole product in one true story.** Every height in Switzerland is measured from a mark on a rock in a lake. Mountains and lakes, measurement and place: that is exactly what the posters show. It gives the About page, the first TikTok and the Pinterest boards a reason to exist.
- **It meets the rules:**
  - It works in DE, FR and IT.
  - It is ASCII and 5 letters long.
  - It contains no Swiss/Schweiz/Helvetia, and no peak or lake name (review 5.3).
  - It is not read as an indication of origin for goods.
- **It looks good as a wordmark:** symmetric N-I-T-O-N, with the O free to become the mark.
- **It differs from the sibling brands.** It is a cool, technical word, unlike the warm handmade or cozy registers.

### The story, and how sure we are of it

The source is the German Wikipedia article "Pierre du Niton" (fetched 2026-12-08). It is secondary, and it cites swisstopo and GeoIV Art. 5 para. 2. The article states:
- Two erratic boulders lie in Geneva harbour.
- The Repère Pierre du Niton on the larger one is the reference point for height measurement in Switzerland and Liechtenstein.
- Its value of 373.6 m ü. M. was fixed in 1902 and is set in GeoIV Art. 5 para. 2.

**Before the About page goes live, check the GeoIV article on fedlex** (not fetched). Use no further details, such as installation dates or legends, unless they are verified.

### Not verified (owner tasks)

- **The trademark registers were not searched:**
  - **Swissreg** runs only as a JavaScript app; I did not query its backend.
  - **EUIPO/TMview** rejected the automated request.

  Before the name is used publicly, the owner should search "Niton" in Swissreg and TMview for classes 16, 20, 27 and 35.
- **Instagram:** handles cannot be checked without logging in, because the public page is identical for existing and missing accounts.
- **Pinterest** handles were not checked.
- **Thermo Fisher's "Niton" registrations** were not looked up. The goods (lab analysers) differ, so the conflict risk looks low, but that is reasoning, not a search.
- **Cloudflare:** `niton.pages.dev` can be taken by someone else before the owner creates the project.

---

## 2. Positioning

### Audience

| Persona | Who | What they want | What stops them |
|---|---|---|---|
| **The gift buyer** (main) | 28-55, buys for a partner, parent or friend: birthday, Christmas, Mother's Day (Sun 9 May 2027), moving house, retirement | A personal gift tied to a place, not kitschy, ready in time | Unsure about size, frame, delivery time, and whether it looks as good as on screen |
| **The hiker** | 25-55, has climbed the peak or walks the region | A memento that is *correct*: a real shape and real heights | Wrong or generic-looking contours; "Etsy look" |
| **The person with a bond to a place** | Grew up by the lake, moved to the city; later the Swiss abroad | "My lake", "our mountain" on the wall | Their place is missing from the range |
| *The one furnishing a flat* (secondary) | 25-40, first own flat | Calm, modern wall art in standard frame sizes | Price compared with IKEA posters (CHF 4.95-14.95) |

### Promise

> **The shape of your place, drawn from measured data and printed as a calm, precise poster.**
> DE: *Die Form deines Ortes. Gezeichnet aus gemessenen Höhendaten, gedruckt als ruhiges, präzises Poster.*

### Differentiation (internal; no comparative claims in public copy)

| Against | They offer | Niton offers instead |
|---|---|---|
| **Mass map-poster sites** (Mapiful, Grafomap, which now redirects to canvasdiscount.com, and Cartida, which redirects to cartida.de) | Mostly city street maps from one template, worldwide, in many languages | Swiss landforms only (peaks, lake depths, relief), from swisstopo's high-resolution elevation and lake-floor data, in Swiss Standard German, priced in CHF, as a curated series with one consistent design |
| **Etsy topo prints** (CHF 31-42, niche report) | Mixed quality, often generic, often shipped from abroad | One series, one typography, the source printed on every poster, honest delivery ranges |
| **swisstopo shop**: the Landeskarte, *mySwissMap* (CHF 22.80, any map section, GPX, own title) and the "Kartenserie Gipfel" (15 peaks) | Official, information-rich maps for use: navigation, symbols, labels. Customisable. Formal "Sie" register (shop page, fetched). | **Designed art pieces, not maps.** Only the shape of the landscape, no trails, symbols or label clutter. Colourways made for a living room, lake depths as art, standard frame sizes. **We do not offer custom map sections**, so we do not compete with mySwissMap. Public line: "Zum Wandern brauchst du eine Landeskarte. Für die Wand gibt es Niton." |
| **Marmota Maps "Alpenberge"** (German-language Matterhorn poster A3, listed as unavailable at astroshop.eu; marmota.ch shows a hosting placeholder) | Illustrated mountain posters | Data-drawn contours and depths, three colourways |

### Messaging pillars

1. **Gemessen, nicht erfunden** (measured, not invented)
   - Every line is a real height from swissALTI3D.
   - Every lake band is a real depth from swissBATHY3D.
   - "© swisstopo" is printed on the poster and shown on the product page: **the attribution is a trust feature, not small print**.
   - Pair it with: "Niton ist unabhängig und steht in keiner Verbindung zu swisstopo." Never write "offizielle Karte" and never use the swisstopo logo.
2. **Dein Ort** (your place)
   - Hausberg, home lake, the region you walk.
   - Copy speaks to the bond ("den Berg, den du von deinem Fenster aus siehst"), not to the product.
3. **Ruhig an der Wand** (calm on the wall)
   - Minimal, editorial, made for real rooms.
   - 30 × 40 and 50 × 70 cm fit standard frames.
   - Three colourways: Firn, Nachtblau, Alpenglühen.
4. **Ehrlich gedruckt** (honestly printed)
   - Printed on demand by a print partner after the order.
   - Measured delivery ranges, and production countries named truthfully.
   - Flat renders labelled as such. No fake urgency, no reviews until real ones exist.
5. **Geschichten aus der Karte** (stories from the map; the content engine)
   - The Niton stone, how deep a lake really is, why contour lines bunch up on a north face.
   - Curiosity first, product second.

### Brand story (About page core, DE)

> Im Hafen von Genf liegen zwei Findlinge im Wasser, die Pierres du Niton. Auf dem grösseren ist der Repère Pierre du Niton markiert: der Ausgangspunkt der Höhenmessung in der Schweiz, festgelegt auf 373,6 m ü. M. Von diesem Punkt aus wird gerechnet, wie hoch ein Gipfel ist und wo die Oberfläche eines Sees liegt.
>
> Davon haben wir unseren Namen. Unsere Poster zeigen genau das: Höhen und Tiefen, gemessen statt erfunden. Die Linien rechnet ein Programm aus den offenen Geodaten von swisstopo. Ausschnitt, Linienabstand, Farben und Schrift legen wir für jedes Motiv fest. Gedruckt wird erst, wenn du bestellst.

*(Check the facts against fedlex before going live; see section 1. "Wir" is fine for a sole proprietor's brand, but the About page must also say plainly that one person in Switzerland runs the store; see legal-pages-checklist §6.)*

---

## 3. Voice

### Du, not Sie: decision and reasons

- **Channel:** TikTok and Pinterest copy is written in "du". The store must sound like the video that brought the visitor.
- **Topic:** the subject is personal ("dein Berg", "dein See"), and "Sie" makes a gift feel like a purchase order.
- **Differentiation:** swisstopo's shop speaks "Sie" (fetched 2026-12-08: "gestalten Sie … Ihre persönliche Papierkarte"). Our register marks us as the design brand, not the authority.
- **Common practice:** many Swiss online retailers use "du" (general knowledge; not re-checked today).
- **Rules:**
  - Write "du/dein" in lower case in running text.
  - The legal pages may stay in the commerce module's register, but never mix registers within one page.
  - Customer emails are written in "du", with a "Grüezi"-free, neutral greeting ("Hallo").

### Tone

- **Precise.** Numbers before adjectives: "4 km breit, Höhenkurven alle 20 m" beats "detailreich".
- **Calm.**
  - Short sentences; one thought per sentence.
  - At most one exclamation mark per page, ideally none.
  - No emoji in store copy.
- **Quietly warm.** We name the bond to the place, then stop. No kitsch, no superlatives.
- **Dry humour, cartographic.** For example "Kote 404". Use it sparingly.
- **Honest by default.** Every promise has a number or a condition: "Schätzung", "nach Bestellung", "sobald gemessen".

### Swiss Standard German conventions

- Write "ss", never "ß" (grösser, Grösse, Massstab, weiss, schliessen).
- Quotation marks are «Guillemets».
- Prices: **CHF 34.90**, with CHF before the amount and a point as decimal separator. Never "inkl. MWST" (not VAT-registered); write "zzgl. Versand".
- Heights: **3967 m ü. M.**, with no separator for 4 digits and an apostrophe from 10'000 up. Decimals in running text: 373,6 m.
- Coordinates: decimal degrees, 46.5776° N 8.0053° E (the poster font has no ′ ″).
- Sizes: 30 × 40 cm (multiplication sign, spaces). Dates: 9. Mai 2027.
- Place names are as the locals write them: Genfersee or Lac Léman, Vierwaldstättersee, Piz, Lai.

### Word list

| Use | Avoid (and why) |
|---|---|
| gezeichnet aus Höhendaten, berechnet, gemessen | handgezeichnet, von Hand illustriert (untrue: the lines are computed) |
| Höhenkurven, Höhenlinien, Seetiefen, Relief, Massstab | 3D, Satellitenbild (untrue for these products) |
| Hausberg, Lieblingssee, dein Ort, deine Region | Heimat-Kitsch, Sehnsuchtsort, magisch, atemberaubend |
| auf Bestellung gedruckt, Druckpartner, Schätzung | sofort lieferbar, Lieferung in 24 h, garantiert bis Weihnachten (unless measured and true) |
| Quelle: swisstopo; unabhängig | offiziell, amtlich, lizenziert von swisstopo, swisstopo-Karte |
| ruhig, präzise, klar, schlicht | Museumsqualität, Archivqualität, Giclée (until Gelato's specs are verified) |
| passt in Standardrahmen 30 × 40 / 50 × 70 cm | einzigartig, Unikat, limitiert (the designs are reproducible) |
| Poster, Druck, Motiv | Swiss made, Schweizer Qualität, Schweizer Produkt, aus der Schweiz, gedruckt in der Schweiz (MSchG Art. 47; production is routed per order) |
| Geschenk, schenken | Bestseller, beliebt, «Kunden lieben», «nur noch X», «-50 %», «statt CHF …» (no data; PBV/UWG) |
| | nachhaltig, umweltfreundlich (unverified) |
| | ß; Schweizerkreuz, Kantonswappen; peak or lake names in brand, line or handle names |

### Taglines

1. **Dein Berg, gezeichnet aus Höhendaten.** (primary)
2. **Gemessen, nicht erfunden.**
3. **Die Form deines Ortes.**
4. **Vom Gipfel bis zum Seegrund.**
5. **Alle Höhen beginnen im See.** (story line; About page and the Niton video only)

### Product titles (generic noun first; review 5.3)

| Line | Pattern | Example |
|---|---|---|
| Peaks | Höhenlinien-Poster: {Gipfel}, {Höhe} m | Höhenlinien-Poster: Eiger, 3967 m |
| Lakes | Seetiefen-Poster: {See} | Seetiefen-Poster: Thunersee |
| Regions | Relief-Poster: {Region} | Relief-Poster: Berner Oberland |

Every name needs the Swissreg check (task T4) before listing. Matterhorn comes only after that check and with Italian-side data.

### Microcopy

| Where | Text |
|---|---|
| Add to cart | **In den Warenkorb** · after adding: **Liegt im Warenkorb** |
| Variant | **Format:** 30 × 40 cm · 50 × 70 cm · **Stil:** Firn (hell) · Nachtblau (dunkel) · Alpenglühen (warm) |
| Price note | CHF 54.90 · zzgl. Versand |
| Empty cart | **Dein Warenkorb ist leer.** Noch kein Gipfel in Sicht: Schau dich bei den Bergen oder Seen um. |
| Preview banner | **Vorschau:** Dieser Shop nimmt noch keine Bestellungen an. Du kannst dich umsehen; es wird nichts verrechnet. |
| Checkout disabled | Bestellen ist noch nicht möglich. Wir öffnen, sobald Zahlung und Rechtliches bereit sind. |
| 404 | **Kote 404.** Diese Seite liegt ausserhalb unserer Karte. [Zur Startseite] [Motiv suchen] |
| Search placeholder | Berg, See oder Region suchen … |
| Shipping note (product page) | **Wird für dich gedruckt.** Dein Poster entsteht erst nach der Bestellung. Druck und Versand übernimmt unser Druckpartner in {Länder}. Produktion {x–y} Werktage, Zustellung {x–y} Werktage: eine Schätzung, keine Garantie. Rahmen nicht inbegriffen. |
| Shipping note (before measured data exists) | Lieferzeiten veröffentlichen wir, sobald wir sie mit echten Bestellungen gemessen haben. |
| Data credit (product page) | Höhendaten: swissALTI3D © swisstopo. Seegrund: swissBATHY3D © swisstopo. Niton ist unabhängig und steht in keiner Verbindung zu swisstopo. |
| Flat-render caption | Digitale Ansicht der Druckdatei. Farben auf Papier können leicht abweichen. |
| Room-mockup caption | Visualisierung, massstabgetreu: {Format} an einer Wand von {Breite} m. |
| Made to order / returns | Jedes Poster wird für dich gedruckt. Deshalb nehmen wir einwandfreie Poster nicht zurück. Ist etwas beschädigt oder falsch gedruckt, schreib uns mit Foto: Wir ersetzen es. *(Must match the returns policy; legal agent.)* |
| FAQ "Kann ich damit wandern?" | Nein. Unsere Poster zeigen nur die Form der Landschaft, ohne Wege und Beschriftungen. Zum Wandern brauchst du eine Landeskarte. |

The `{Länder}` and `{x–y}` values come from the Gelato account and measured orders. They are never typed in as guesses.

---

## 4. Visual identity

The idea is **an alpine morning on paper**: cool white, blue-black ink, a lake-blue accent and one small orange "Fixpunkt". Lines are thin and exact. Corners are almost square. The space is generous and the alignment is editorial (left-aligned, like a map's title block).

### Colour (UI)

All pairs were checked against WCAG 2.2 AA (4.5:1 for text, 3:1 for borders and focus). 40 of 40 pairs pass in light and dark mode; the ratios are in `tokens.json → contrast.results`.

| Token | Name | Light | Dark ("Nachtkarte") | Use |
|---|---|---|---|---|
| `--color-bg` | Firn | `#F4F5F2` | `#0F151B` | page |
| `--color-surface` | Papier | `#FFFFFF` | `#18212A` | cards, drawer |
| `--color-surface-2` | Nebel | `#E8ECEA` | `#202B35` | footer, poster "wall" behind renders |
| `--color-text` | Tusche | `#131B23` (15.9:1) | `#E8EDF0` | text |
| `--color-muted` | Schiefer | `#4F5B66` (6.4:1) | `#9DA9B3` | secondary text, labels |
| `--color-border` | Haarlinie | `#D3D9DB` | `#2C3843` | hairline rules (decorative) |
| `--color-border-strong` | | `#7A868E` (3.4:1) | `#64717B` | input borders |
| `--color-accent` | Seetiefe | `#1C4B6E` | `#8DC4E6` | primary buttons, links |
| `--color-accent-contrast` | | `#FFFFFF` (9.2:1) | `#0B1B28` | button labels |
| `--color-accent-soft` | Seespiegel | `#E1EBF2` | `#1B2E3D` | selected filter chips |
| `--color-signal` / `--color-focus` | Fixpunkt | `#C8502A` (4.1:1) | `#E8875A` | focus ring, the one dot; **never text on the light bg** |

`tokens.css` also carries the template's variable names (`--color-text-muted`, `--color-surface-2`, …), so it can replace `stores/_template/src/styles/tokens.css` in the fork. Top-level `background` / `text` / `accent` in `tokens.json` feed `marketing/render.mjs`; a simulation of its loader picks `#f4f5f2` / `#131b23` / `#1c4b6e`, Barlow-Bold (hooks), Barlow-Medium (captions) and `logo.png`.

### Poster palettes (`poster-palettes.json`)

| id | Name | Paper | Lines | Lakes | Print risk |
|---|---|---|---|---|---|
| `firn` (default) | Firn, light | bare white paper (no ink) | ink `#1A2430`, minor `#7C8892`, every 5th line heavier | 9 blues from `#E3ECF2` to `#132F48` | low |
| `nachtblau` | Nachtblau, dark | `#14212D`, full coverage | chalk `#ECE7DB` | light to dark blues | **high**: banding and scuffs; test print |
| `alpengluehen` | Alpenglühen, warm | `#FAF4EE` tint | coloured by elevation, from violet `#4B3F63` to glow `#D6793C` (every step ≥ 2.8:1) | dusk violets | medium |

The file also fixes:
- **Line weights** in mm per size (minor 0.12-0.15, index 0.30-0.40, minimum gap 0.6 mm).
- **Layout:**
  - margin 8% of the short side;
  - title block 17%;
  - left-aligned;
  - north up;
  - an optional neatline;
  - one accent dot at most.
- **Type:** title in Barlow SemiBold caps, tracking 0.28 em, 4.2% of the short side. Data line in DM Mono. Credit in DM Mono Light, ≥ 6 pt.
- **Number formats** (always computed from data).
- **The mandatory "© swisstopo" credit** (plus Copernicus wording when GLO-30 fills a border area).
- **A trademark rule for title text:** place names only after the Swissreg check; otherwise `title_mode: coordinates`.

A synthetic mock with fake contours was rendered to check the layout and palettes (scratchpad only, not a product image).

### Type

| Role | Font | Weights | Files | Why |
|---|---|---|---|---|
| Display and body | **Barlow** (Jeremy Tribby, OFL 1.1) | 400 / 500 / 600 on the web; 300-700 TTF | `fonts/web/barlow-latin-*.woff2`, `fonts/Barlow-*.ttf` | A grotesk drawn from road and rail signage: wayfinding, technical, calm. Tracked caps read like map lettering. It is unlike the siblings (Bricolage Grotesque/Atkinson; Instrument Serif/Literata). |
| Data | **DM Mono** (Colophon, OFL 1.1) | 400 / 500 on the web; 300-500 TTF | `fonts/web/dm-mono-latin-*.woff2`, `fonts/DMMono-*.ttf` | Heights, coordinates, sizes, eyebrows and the poster data line: the "measured" voice. |

- **Source and licences:**
  - The TTFs are static files from `github.com/google/fonts` (ofl/barlow, ofl/dmmono).
  - The woff2 files are the latin subset from Fontsource (jsDelivr).
  - The licences are `fonts/OFL-Barlow.txt` and `fonts/OFL-DMMono.txt`.
  - Fonts are self-hosted, never loaded from a CDN.
- **Glyph check:**
  - Both fonts cover ä ö ü é è à ç â ê î ô û ë ï, °, ×, guillemets and dashes.
  - DM Mono has no ′ ″; Barlow has no →. Use SVG icons for arrows.
- **Web scale:**
  - Body 17 px (Barlow runs small).
  - Headlines in Barlow 600 at −0.01 em.
  - Eyebrows in DM Mono caps at 0.14 em ("GIPFEL · BERNER OBERLAND").
  - Preload `barlow-latin-400` and `-600` only.

### Logo

- **Wordmark (`logo.svg`, `logo.png`).** NITON in drawn geometric caps (no font dependency), with wide tracking. The **O is a peak seen from above**:
  - the ring is the outline;
  - a rounded-triangle contour suggests a pyramid peak and the triangulation-point symbol on maps;
  - an orange dot marks the **Fixpunkt**.
- **Colour.** The ink is `currentColor`, which defaults to `#131B23`. Inline the SVG to recolour it, for example `--color-text` on dark backgrounds. The dot stays orange.
- **Dark backgrounds (`logo-inverse.svg`).** Ink `#E8EDF0`, dot `#E8875A`. As an `<img>`, the ink wordmark disappears in dark mode (seen in the test render), so use `<picture><source srcset="logo-inverse.svg" media="(prefers-color-scheme: dark)"><img src="logo.svg" alt="Niton"></picture>` or inline the SVG.
- **Mark (`logo-mark.svg`, `logo-mark.png`).** The O on an ink tile with a 3/64 radius. Use it for the favicon (works at 16 px), social avatars and the end card.
- **Clear space:** half the cap height around the wordmark. **Minimum size:** wordmark 14 px high on screen or 8 mm in print; mark 16 px.
- **Don'ts:**
  - Don't redraw the letters in a font, outline or stretch the mark, or add a Swiss cross or a mountain silhouette.
  - Don't change the dot to red.
  - Don't put the logo on the poster face; the word "Niton" in the credit line is the only branding there.

### Grid, spacing, radius, motion

- **Grid:**
  - 4 / 8 / 12 columns, page max 76 rem, gutter `clamp(1rem, …, 2.5rem)`, prose 40 rem.
  - Content hangs from a strong left edge.
  - Product grid: 2 columns on mobile, 3 on tablet, 4 on desktop; cards at the poster's 3:4 ratio.
- **Spacing:** a 4 px base (`--space-1` … `--space-9`), with sections at `clamp(3.5rem, …, 7rem)`. Whitespace is the luxury here.
- **Lines, not boxes:**
  - 1 px hairlines (`--color-border`) separate sections, like a map's neatline.
  - Product cards have no box or shadow.
  - Only poster renders get `--shadow-poster`, a sheet lying flat on the "Nebel" wall.
- **Radius:** 2 / 3 / 4 px. Buttons are rectangles (2 px). Pills only for the cart count. This is deliberately unlike the rounded, soft siblings.
- **Icons:** 1.5 px stroke line icons with round caps (they match the contour lines).
- **Motion:**
  - One signature move, the **line drawing**: contours draw in with `stroke-dashoffset` over `--duration-draw` (1.6 s) and `--ease-draw`.
  - It runs on the hero and in the "So entsteht ein Poster" section.
  - Everything else is quiet: 120 / 200 / 400 ms, no bounce, no parallax. Hover crossfades to a detail crop; nothing zooms.
  - `prefers-reduced-motion`: all durations are 0 and the drawings show complete.

### Product presentation (honesty rules)

1. **First image:** a **flat render of the actual print file** at its true ratio, on the "Nebel" background, with the caption "Digitale Ansicht der Druckdatei …". Catalog `kind: "illustration"` until a photo of a real test print exists; after that, a photo is `kind: "product"`.
2. **Detail crop** of the same file (line quality).
3. **Size diagram:** the poster outline next to an A4 sheet and a 1 m scale bar. This is honest about size, which mockups usually exaggerate.
4. **Room mockups:**
   - Optional, never the first image.
   - Always captioned "Visualisierung", **true to scale** with the assumed wall width stated.
   - Catalog `kind: "lifestyle"`.
   - Only from mockup sources whose licence allows commercial use.
5. **Video:** the drawing animation of the actual design (from the generator).

---

## 5. Store structure (proposal for phase 2)

### Navigation

- **Header:** Gipfel · Seen · Relief · Hausberge · Über Niton, plus search and cart icons. On mobile, the template's horizontal scroll nav.
- **Footer:**
  - Shop links;
  - Versand · Rückgabe · FAQ · Kontakt;
  - Impressum · Datenschutz · AGB;
  - the data credit: "Geodaten © swisstopo".
- **Shop filters:**
  - **Region:**
    - Berner Oberland, Wallis, Graubünden, Zentralschweiz;
    - Ostschweiz, Zürich & Mittelland;
    - Jura & Drei-Seen-Land, Genfersee, Tessin.
  - **Stil:** Firn, Nachtblau, Alpenglühen.
  - **Format:** 30 × 40, 50 × 70 cm.

### Collections

| Collection | Content | Launch notes |
|---|---|---|
| **Gipfel** | Höhenlinien-Poster, one peak each. **50 × 70 cm is the lead SKU**; 30 × 40 is gated by cost. | Start with interior peaks: Eiger, Säntis, Rigi, Titlis, Niesen, Pilatus (check for a conflict with Pilatus Aircraft). The Matterhorn comes later (registered mark, plus Italian-side data). |
| **Seen** | Seetiefen-Poster | Only lakes with full swissBATHY3D coverage: Thun, Brienz, Lucerne, Zug, Biel, Neuchâtel, Constance, Hallwil, Sempach, Ägeri, Sarnen, Morat, plus the Swiss part of Geneva. Lake Zurich only with a design that handles the missing Obersee. No Lake Lugano. |
| **Relief** | Relief-Poster of a region: shaded relief art, **no trails, routes or GPX** | Replaces the hiking-region map (review 8.2). Decor, not a map, so it does not compete with mySwissMap. |
| **Hausberge** | A curated view of the city mountains: Uetliberg, Gurten, Pilatus, Säntis, Niesen, Chasseral, Monte San Salvatore … | Uses existing products; the emotional entry point. Check data coverage per motif. |
| *Geschenke* (later) | Gift guide: Mother's Day 9 May 2027, moving house, for hikers | Only with measured delivery times for the date. |

Variants: **Format** for every product. **Stil** as a variant only if the template supports per-variant images; otherwise launch each motif in **Firn** and add the other styles as separate listings.

### Home page

1. **Preview banner** (until live).
2. **Hero:**
   - One peak draws itself line by line (SVG from the generator; static if reduced motion).
   - Headline: "Dein Berg, gezeichnet aus Höhendaten."
   - Sub: "Poster von Schweizer Gipfeln, Seen und Regionen, berechnet aus offenen Geodaten."
   - CTAs: [Gipfel ansehen] [Seen ansehen].
3. **Two doors:** large tiles for "Gipfel" and "Seen" (flat renders), with a small link to "Relief".
4. **So entsteht ein Poster:** three steps with numbers.
   - **Daten:** swissALTI3D, with the grid resolution taken from the generator (never typed in).
   - **Linien:** the section, the interval and the colourway.
   - **Druck:** printed on demand by our partner after you order.
5. **Featured motifs:** 4-8 posters, with DM Mono labels (height, region).
6. **Hausberge by region:** region chips, then a grid.
7. **Warum Niton:** the stone in Geneva harbour, in 3 sentences, linking to the About page.
8. **Honest trust strip:**
   - "Auf Bestellung gedruckt"
   - "Lieferzeit: {gemessen}"
   - "Quelle auf jedem Poster: © swisstopo"
   - "Fragen? Antwort per E-Mail"
   - Payment badges only once Stripe is live. **No reviews, counters or ratings until real ones exist.**
9. **Footer.**

### Product page emphasis (in this order)

1. Gallery: flat render, detail, size diagram, optional labelled mockup.
2. Title (generic noun first), with the subtitle "{Region} · {Höhe} m ü. M." in DM Mono.
3. **Price** CHF 54.90 · zzgl. Versand. **Format** selector, with the matching frame size named.
4. **Was du siehst:**
   - the section (e.g. "6 × 8 km");
   - the contour interval;
   - north up;
   - what is *not* shown (no paths or labels);
   - the data and its year.
5. **Papier und Druck:** paper type and weight from Gelato's spec (placeholder until verified), matte, frame not included.
6. **Lieferung:**
   - printed to order;
   - the production and dispatch countries, named truthfully from the Gelato account (review 5.4), e.g. "in der Schweiz oder in {Land}";
   - measured ranges;
   - the import notice where a cart can exceed CHF 62 from abroad.
7. **Quelle und Lizenz:**
   - the "© swisstopo" credit (plus Copernicus when used);
   - "unabhängig, keine Verbindung zu swisstopo";
   - the Copernicus liability sentence in the terms (legal agent).
8. **Rückgabe:** made to order; defects are replaced (must match the policy).
9. **FAQ:**
   - Rahmen?
   - Kann ich damit wandern?
   - Farben?
   - Lieferzeit vor Feiertagen?

### Trust elements that are honest at launch

These are honest at launch:
- The data source on every poster and page.
- A real Impressum (a sole proprietor in Switzerland).
- A clear made-to-order policy.
- Exact sizes and a size diagram.
- Flat renders labelled as renders.
- The preview banner.
- A responsive email contact.

These are **not** honest yet:
- reviews or stars;
- "X Poster verkauft";
- "Bestseller";
- "printed in Switzerland";
- payment logos before Stripe;
- "Lieferung bis Weihnachten" without measurement.

---

## 6. TikTok, Reels and Pinterest

Every number in a video is computed by the generator for that motif: `{n}`, `{tiefe}`, `{punkte}`. Real CHF prices only (PBV), with the "Your brand" disclosure on. No "comment to get the link".

### TikTok / Reels hooks (DE; formats from the playbook)

| # | Hook (on-screen text, frame 0) | Format | Visual |
|---|---|---|---|
| 1 | **Schau zu, wie der Eiger aus {n} Höhenlinien entsteht.** | Satisfying demo, loopable | The contours draw from the valley to the summit; the last frame equals the first |
| 2 | **So tief ist der Thunersee wirklich.** | Result first, then "how" | The lake fills band by band down to {tiefe} m; the number counts up in DM Mono |
| 3 | **Jede Höhe der Schweiz beginnt bei diesem Stein im Genfersee.** | Curiosity gap / explainer | The Pierre du Niton, «373,6 m», then a cut to a peak drawing itself; the brand reveal ends it |
| 4 | **Wenn du am Brienzersee aufgewachsen bist, erkennst du diese Form sofort.** | Audience call-out | Only the outline, then the depth bands, then the name |
| 5 | **Welcher Berg ist das? Auflösung am Schluss.** | Quiz, loop | Contours without a name; the name and height appear at the end (not engagement bait: the answer is in the video) |
| 6 | **Eiger gegen Säntis: gleicher Massstab, ganz andere Form.** | Comparison (true and provable) | A split screen with the same scale bar and interval |
| 7 | **Von {punkte} Höhenpunkten zu einem Poster in 20 Sekunden.** | Before/after process | A raw elevation grid (dots), then lines, then the colourway, then the finished poster |
| 8 | **POV: Du suchst ein Geschenk für jemanden, der jeden Sommer auf denselben Berg steigt.** | POV, gifting | A slow drawing; caption "Höhenlinien-Poster: {Gipfel}, ab CHF {Preis}" (clearly a scenario, not a customer story) |

Captions: 1 sentence with the search phrase ("Höhenlinien Poster Eiger"), then 3-5 hashtags, for example #wandern #schweizerberge #posterliebe #höhenlinien #thunersee. Place names in hooks, captions and hashtags follow the same Swissreg rule (task T4) as product titles.

### Pinterest (co-primary channel; each pin links to its product)

| # | Pin concept | Format | Title (keyword first) / board |
|---|---|---|---|
| P1 | **Poster flat render on white**, true colours | Static 2:3 | "Höhenlinien Poster Eiger 50x70, minimalistisch" / board *Berg Poster minimalistisch* |
| P2 | **The line drawing, 8-12 s**, loop | Video 2:3 or 9:16 | "Berg zeichnet sich selbst: Höhenlinien aus echten Daten" / *Berge als Wandbild* |
| P3 | **Lake depth reveal**: bands filling | Video 9:16 | "Seetiefen Poster Thunersee: so tief ist der See" / *See Poster* |
| P4 | **Three colourways side by side** (Firn, Nachtblau, Alpenglühen) | Static 2:3 | "Welcher Stil passt zu deinem Wohnzimmer? Bergposter in 3 Farben" / *Wohnzimmer Wandbild* |
| P5 | **Gift card style**: poster plus a short text «Für alle, die jeden Sommer auf den Säntis steigen» | Static 2:3 | "Geschenk für Wanderer: Höhenlinien-Poster vom Hausberg" / *Geschenkideen Wandern* |
| P6 | **True-to-scale room visualisation** (labelled «Visualisierung») | Static 2:3 | "Bilderwand mit Bergpostern 30x40 und 50x70" / *Bilderwand Ideen* |

Use German keyword titles and descriptions (Pinterest is a search engine), 1-3 new pins a day, and one master asset with several pin variants. Boards are by theme, not by product.

---

## 7. Hand-offs

- **Map-art generator** (`products/map-art/`):
  - Use `poster-palettes.json` for colours, line weights, layout, number formats and credits.
  - The TTFs are `fonts/Barlow-*.ttf` and `fonts/DMMono-*.ttf`.
  - Default palette `firn`; lead size 50x70.
  - Export per motif: the print file, a flat-render PNG on `#E8ECEA`, a detail crop, and an SVG/frames for the line-drawing animation.
- **Phase 2 store:**
  - Fork `stores/_template` to `stores/niton/` and replace its `tokens.css` with ours (fix the font url paths and copy `fonts/web/` to `public/fonts/`).
  - Use `logo-mark.svg` as the favicon.
- **Video renderer:** it reads the top-level colours in `tokens.json`, the TTFs in `fonts/` and `logo.png` (verified by simulating its loader).

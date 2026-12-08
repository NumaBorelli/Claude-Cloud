// Niton collections: by style (Gipfel, Seen, Relief) and by region.
// Membership comes from the catalog tags, so a new poster appears in its
// collections as soon as it is listed with the right tags.

/**
 * @typedef {{
 *   kind: 'style' | 'region',
 *   slug: string,
 *   tag: string,
 *   title: string,
 *   eyebrow: string,
 *   intro: string,
 *   cover?: string,
 * }} Collection
 */

/** @type {Collection[]} */
export const styles = [
  {
    kind: 'style',
    slug: 'gipfel',
    tag: 'Höhenlinien',
    title: 'Gipfel',
    eyebrow: 'Höhenlinien-Poster',
    intro:
      'Ein Berg, wie das Höhenmodell ihn misst: eine Linie alle 10 oder 20 Meter. Wo sie eng zusammenrücken, wird es steil. Keine Wege, keine Beschriftung ausser den Gipfeln.',
  },
  {
    kind: 'style',
    slug: 'seen',
    tag: 'Seetiefen',
    title: 'Seen',
    eyebrow: 'Seetiefen-Poster',
    intro:
      'Was unter der Oberfläche liegt: der Grund eines Sees in Blaustufen, alle 10 Meter eine Tiefenlinie. Je dunkler das Blau, desto tiefer.',
  },
  {
    kind: 'style',
    slug: 'relief',
    tag: 'Relief',
    title: 'Relief',
    eyebrow: 'Relief-Poster',
    intro:
      'Eine ganze Region auf einem Blatt, als schattiertes Relief. Ein Bild der Landschaft, keine Karte zum Wandern: ohne Wege, Routen und Ortsnamen.',
  },
];

/** @type {Collection[]} */
export const regions = [
  {
    kind: 'region',
    slug: 'berner-oberland',
    tag: 'Berner Oberland',
    title: 'Berner Oberland',
    eyebrow: 'Region',
    intro: 'Von Thunersee und Brienzersee bis zu Eiger, Mönch, Jungfrau und dem Aletschgletscher.',
  },
  {
    kind: 'region',
    slug: 'zentralschweiz',
    tag: 'Zentralschweiz',
    title: 'Zentralschweiz',
    eyebrow: 'Region',
    intro: 'Rund um Luzern und Zug: der Pilatus und der Zugersee.',
  },
  {
    kind: 'region',
    slug: 'ostschweiz',
    tag: 'Ostschweiz',
    title: 'Ostschweiz',
    eyebrow: 'Region',
    intro: 'Der Alpstein mit dem Säntis.',
  },
];

export const collections = [...styles, ...regions];

/** @param {'style'|'region'} kind @param {string} slug */
export const collectionPath = (kind, slug) => (kind === 'style' ? `motive/${slug}/` : `regionen/${slug}/`);

/**
 * Items of a collection (catalog order).
 * @param {Collection} c
 * @param {any[]} items
 */
export const itemsOf = (c, items) => items.filter((i) => (i.tags ?? []).includes(c.tag));

/** The style collection of an item (first match), or null. @param {any} item */
export const styleOf = (item) => styles.find((c) => (item.tags ?? []).includes(c.tag)) ?? null;

/** The region collection of an item (first match), or null. @param {any} item */
export const regionOf = (item) => regions.find((c) => (item.tags ?? []).includes(c.tag)) ?? null;

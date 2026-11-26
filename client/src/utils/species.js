/**
 * Display info per species. Keep `id`s in sync with SPECIES in
 * server/src/config/petConfig.js — that list is what the API accepts.
 */
export const SPECIES = [
  { id: 'dog', label: 'Dog', blurb: 'Loyal. Fetches bugs. Never leaves a PR unreviewed.', bg: 'bg-butter-soft' },
  { id: 'cat', label: 'Cat', blurb: 'Sits on your keyboard. Debugs at 3am.', bg: 'bg-rose-soft' },
  { id: 'owl', label: 'Owl', blurb: 'Wise, nocturnal, reads the docs.', bg: 'bg-plum-soft' },
];

export const speciesInfo = (id) => SPECIES.find((s) => s.id === id) ?? SPECIES[0];

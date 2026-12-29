// Nine stamps cut for the impressions that actually made it onto the page.
// A fragment has no accessible name or hidden DOM until the player finds it.
const cuts = [
  [
    'M7 30q3 7 13 7t14-7zm11 0q-3-6 2-9t-1-8m4 14q8-4 1-11Q21 13 21 6q-12 10-8 18l2 2M4 21l5 1M29 9l-3 4M30 19l5-2',
    'M5 36V19C5 5 35 5 35 19v17ZM11 36V20a9 9 0 0118 0v16M20 11V6M10 17l-4-2M30 17l4-2M15 35l1-12 9-3v15m-6-7h1M3 39h34',
    'M9 24q0-13 11-13t11 13l4 5H5zm1 8h20M13 22h14M14 17q6 4 12 0M17 10q2-9 6 0M6 8Q1 11 2 17m32-9q5 3 4 9M14 36q6 5 12 0',
  ],
  [
    'M4 29a16 8 0 1032 0 16 8 0 10-32 0zm16 0L25 6m-5 23-7 2M9 24l3 2m16 0 3-2m-11 9v3M8 16a12 12 0 0124 0M20 7V3M9 9 6 6m25 3 3-3',
    'M7 38V5l2-2 2 2v33M11 8q6 4 13 0t12 0l-6 7 6 8q-9-3-15 2t-10 0M16 22v-6l3-3 3 3v6m3-2v-6l3-3 3 3v5M2 38h14',
    'M35 24A16 16 0 1118 5l-1 9 6 3-4 6 6 8 5-9zm-28-4h7m-4 8 5-4m-3-13 3 6m5 11v7m13-22-6-6-2 10 9 2z',
  ],
  [
    'M3 23l9 10h16l9-10-17 6zM10 24l9-12 10 12M20 13v15M3 36q5-3 10 0t10 0t10 0M9 9h6m-3-3v6M29 8h6m-3-3v6M4 17h2',
    'M13 7h14l-1 4H14zM14 11q-10 6 0 15h12q10-9 0-15m-9 0q-4 7 0 15m6-15q4 7 0 15M13 29h14M4 33q4-2 8 0t8 0t8 0t8 0M10 37h5m5 0h10',
    'M24 5A13 13 0 1036 22Q19 26 24 5ZM7 21q-4 5 0 9 5 5 0 8m6-11q6 3 4 10M3 20l1 1m4-5 1 1m3 4 1 1m5 3 1 1m4 2 1 1M32 8v6m-3-3h6',
  ],
] as const;

export function printRelic(realm: number, index: number) {
  return `<svg width="41" height="41" viewBox="0 0 42 42" aria-hidden="true">
    <circle cx="21" cy="21" r="20" fill="currentColor" opacity=".07"/>
    <path transform="translate(3 3) scale(.89)" d="${cuts[realm]![index]}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

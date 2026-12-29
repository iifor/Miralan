import { CONTINENTS, type PlanetGeography } from '@/world/planet/geography';
import { CHARTS } from '@/world/planet/surface';
import { CONTINENT_GOAL } from '@/world/journey';
import type { Point } from '@/world/objectives';

// Relief prints of the four local charts. Use the seed's real coastline, not a
// thumbnail of the world map, so no villages, landmarks or unexplored routes leak.
const cache = new WeakMap<PlanetGeography, string[]>();
const pigment = ['#33756a', '#526779', '#327482', '#a1613a'];
const grid = 52;
const span = 1.72;
function coastlines(planet: PlanetGeography) {
  const old = cache.get(planet);
  if (old) return old;
  const result = CONTINENTS.map((_, i) => {
    const c = CHARTS[i]!;
    // Two keyed hatch layers keep the broken edge of a loaded brush at print size.
    const plate = ['', ''];
    for (let j = 0; j < grid; j++) {
      const v = span * ((j + 0.5) / grid - 0.5);
      const start = [-1, -1];
      for (let k = 0; k <= grid; k++) {
        const u = span * ((k + 0.5) / grid - 0.5);
        const d =
          k === grid
            ? -Infinity
            : planet.coast(c.x + u * planet.radius, c.z + v * planet.radius) / planet.radius;
        for (let m = 0; m < 2; m++) {
          if (d > m * 0.092) {
            if (start[m] === -1) start[m] = k;
          } else if (start[m] !== -1) {
            plate[m] += 'M' + (start[m]! * 2 - 52) + ' ' + (2 * j - 51) + 'H' + (2 * k - 52);
            start[m] = -1;
          }
        }
      }
    }
    return (
      '<g stroke="' +
      pigment[i] +
      '" stroke-linecap="round" filter="url(#tj-coasts)">' +
      '<path d="' +
      plate[0] +
      '" stroke-width="2.04" opacity=".82"/>' +
      '<path d="' +
      plate[1] +
      '" stroke-width="1.6" opacity=".74"/></g>'
    );
  });
  cache.set(planet, result);
  return result;
}

export function chartPrint(
  planet: PlanetGeography,
  p: Point,
  counts: ReadonlyMap<string, number>,
  here: string,
) {
  const plates = coastlines(planet);
  const coast = CONTINENTS.map((c, i) => {
    const current = c.name === here,
      chart = CHARTS[i]!;
    const n = counts.get(c.name) ?? 0;
    const x = (((p.x - chart.x) / planet.radius) * 104) / span,
      z = (((p.z - chart.z) / planet.radius) * 104) / span;
    const dots = Array.from(
      { length: CONTINENT_GOAL },
      (_, j) =>
        '<path d="M' +
        (j * 15 - 15) +
        ' 53l4 4-4 4-4-4z" stroke="#ad6b3b" fill="' +
        (n > j ? '#b35c39' : '#faf3db') +
        '"/>',
    ).join('');
    const marker =
      current && Math.hypot(x, z) < 55
        ? `<g transform="translate(${x.toFixed(1)} ${z.toFixed(1)})"><circle r="6" fill="#faf4dc"/><circle r="4.5" fill="#ad3527"/><circle r="1.5" fill="#fbf5dc"/></g>`
        : '';
    return `<g transform="translate(${70 + i * 140} 63)">
      <circle r="54" stroke="${current ? '#993d28' : '#887044'}" stroke-width="${current ? 1.75 : 0.6}" opacity=".8" fill="none"/>
      <circle r="50" fill="url(#tj-seas)" stroke="#976c3c" stroke-width=".8" stroke-dasharray="1 4"/>
      ${plates[i]}${marker}
      <g fill="${current ? '#863b2a' : '#4f4634'}" text-anchor="middle">
        <text y="84" font-size="19" letter-spacing="3">${c.name}</text>
        <text y="103" font-size="14">${current ? '此地 · ' : ''}${n} / ${CONTINENT_GOAL}</text>
      </g>${dots}
    </g>`;
  }).join('');
  const description = CONTINENTS.map(
    (c) => c.name + (here === c.name ? '，此地' : '') + ' ' + (counts.get(c.name) ?? 0) + '处',
  ).join('，');
  return `<svg class="tj-print tj-charts" viewBox="0 0 560 177" role="img" aria-label="${description}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="tj-coasts" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".13 .19" numOctaves="3" seed="33" result="wash"/>
        <feDisplacementMap in="SourceGraphic" in2="wash" scale="4.6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <pattern id="tj-seas" width="18" height="10" patternUnits="userSpaceOnUse"><path d="M-4 6q4-6 9 0t9 0t9 0" fill="none" stroke="#98b39e" stroke-width=".75" opacity=".65"/></pattern>
    </defs>
    <path d="M124 63h32m108 0h32m108 0h32" stroke-width="1.2" stroke="#af864d" stroke-dasharray="4 3"/>
    ${coast}
  </svg>`;
}

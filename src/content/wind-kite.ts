// The same silk pattern is printed on the leaf and stretched over the bowed
// spars. Coordinates are in millimetres on the workshop drawing, nose up.
import { WINDS } from '@/world/wind-line';

const seeds = [
  'M0 15Q-2 4 4-16M0 4Q-13 2-12-6Q-3-4 0 4M1 9Q11 7 13-1Q4 1 1 9M2-3Q-6-6-5-13Q1-12 2-3M3-7Q10-9 10-15Q4-14 3-7',
  'M0 10C-7 4-8-7 0-17C8-7 7 5 0 10M0 10Q-15 5-14-9Q-5-6 0 10M0 10Q15 5 14-9Q5-6 0 10M-13 12Q0 16 13 12',
  'M-3 15Q-3 6-9 2T-13-11M-3 10Q2-1 1-15M1 0Q10-3 9-14M-8 2Q-3 1-5-9M0 8Q13 8 14-4M7 6L8 0',
  'M-15 9L-8-7 3-15 14 4 8 13-4 15ZM-8-7L-1 2 14 4M3-15L-1 2-4 15M-1 2L-15 9',
];
export function windMark(face: number) {
  return (
    '<path d="' +
    seeds[face] +
    '" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="' +
    (face === 2 ? 3 : 1.8) +
    '"/>'
  );
}

const repeat = (template: string) => template + '<g transform="scale(-1 1)">' + template + '</g>';
const ink = '#1a3841',
  vermilion = '#cb3929',
  gold = '#f6bd51',
  pearl = '#fff1c8';

export function kitePattern(face: number) {
  const { ink: deep, silk, light } = WINDS[face]!;
  const side = repeat(`
    <path fill="${deep}" d="M20-40C52-53 92-50 137-80C137-47 131-34 117-26Q117-10 96-4Q87 14 73 14Q47 38 22 24Z"/>
    <path fill="${pearl}" stroke="none" d="M26-36Q94-49 134-74C131-28 77-34 47-1Q66-23 108-44C71-34 58-29 25-19Z"/>
    <path fill="${vermilion}" stroke="${gold}" stroke-width="2" d="M23-35C72-54 93-41 131-70Q114-41 32-7Z"/>
    <path fill="none" stroke="${light}" stroke-width="2" d="M34-1Q72-16 118-36Q82-11 39 10M46 17Q70 0 95-7"/>
    <path fill="${silk}" stroke="none" d="M46 14Q68-11 112-24Q106-12 95-9L94-14Q80 14 46 14Z"/>
    <path fill="${gold}" stroke="none" d="M68-14q11-23 31-26Q90-25 68-14M48 19q11 4 34-14Q66 24 48 19"/>
    <path fill="${gold}" d="M59-30q18-21 34-19Q72-30 59-30"/>
    <circle cx="106" cy="-51" r="3.5" fill="${pearl}" stroke-width=".9"/>
    <path fill="${deep}" d="M23-1Q31 29 68 33Q60 54 27 34Q43 49 45 63Q19 55 14 28Z"/>
    <path fill="${light}" stroke="none" d="M30 14Q36 27 62 35Q46 41 30 14M22 29Q27 46 41 55Q36 43 22 29Z"/>
    <path fill="${silk}" d="M0 44C36 53 86 65 111 124Q83 105 71 109Q63 118 49 115Q41 128 33 131L21 126Q17 144 8 153Q16 105-4 73Z"/>
    <path fill="${pearl}" stroke-width="1.3" d="M7 53Q74 74 104 116Q87 102 70 103Q41 63 7 53"/>
    <path fill="${deep}" stroke="none" d="M9 56C36 64 78 86 95 110Q53 85 35 72Q59 89 68 105Q43 68 9 56M5 64Q42 82 48 112L31 99Q42 116 33 128Q21 90 5 64Z"/>
    <path fill="${vermilion}" stroke="${gold}" stroke-width="2" d="M7 57Q57 88 62 110Q45 112 40 96Q22 69 7 64Z"/>
    <path fill="none" stroke="${light}" stroke-width="2.7" d="M4 64Q26 111 16 134M12 63Q66 89 90 106M17 76Q39 94 41 109"/>`);
  const scales = Array.from({ length: 5 }, (_, j) => {
    const count = [5, 4, 3, 3, 2][j]!;
    return Array.from({ length: count }, (_, i) => {
      const x = (i - (count - 1) * 0.5) * 13;
      return `<g transform="translate(${x} ${-10 + j * 12 - 0.008 * x * x})">
        <path fill="${j % 2 ? '#d54326' : '#ed6a2d'}" stroke="${pearl}" stroke-width="1.7" d="M-7-3Q0-10 7-3Q7 7 0 10Q-7 7-7-3Z"/>
        <path fill="none" stroke="${gold}" stroke-width="1.1" d="M-4-2Q-4 3 0 6Q4 3 4-2"/>
      </g>`;
    }).join('');
  }).join('');
  const cheek = repeat(`
    <path fill="${gold}" d="M10-61C48-82 59-62 42-41Q47-34 35-20Q23-7 10-25Z"/>
    <circle cx="34" cy="-62" r="19" fill="${vermilion}"/>
    <circle cx="34" cy="-62" r="14" fill="${pearl}" stroke-width="2.5"/>
    <circle cx="33" cy="-64" r="9.5" fill="#15292d"/>
    <circle cx="30" cy="-69" r="3.6" fill="white" stroke="none"/>
    <path fill="${deep}" d="M35-43C46-27 18-13 11-37Q17-28 24-39Q16-32 14-41Q17-48 29-44Z"/>
    <path stroke="${pearl}" stroke-width="1.8" fill="none" d="M37-40q-2 14-14 11t3-14q8 3 1 8"/>`);
  return `<g fill="${vermilion}" stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    ${side}
    <path d="M0-97Q12-101 15-91C68-66 37 33 0 68C-37 33-68-66-15-91Q-12-101 0-97Z"/>
    <path fill="${pearl}" d="M-38-29Q0 0 38-29Q25 35 0 61Q-25 35-38-29Z"/>
    ${scales}
    <path fill="${gold}" d="M-17-89Q0-83 17-89Q8-77 0-78Q-8-77-17-89Z"/>
    ${cheek}
    <g transform="translate(0 -52) scale(.77)" stroke="${pearl}">${windMark(face)}</g>
    <path fill="${light}" stroke="${deep}" stroke-width="2.1" d="M-16 49Q0 62 16 49L11 63Q0 71-11 63Z"/>
    <path stroke="${gold}" stroke-width="3" fill="none" d="M-12 54Q0 63 12 54"/>
  </g>`;
}

export function kiteSail(face: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="-144 -118 288 288">${kitePattern(face)}</svg>`;
}

// The four little silk ties follow the Bézier underneath the tail. Their
// order, starting at the fish, is the player's own route across the world.
function knots(order: readonly number[]) {
  const ties = order.length === WINDS.length ? order : [-1, -1];
  const along = (t: number, a: number, b: number, c: number, d: number) =>
    (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d;
  return ties
    .map((id, i) => {
      const t = ties.length === 2 ? 0.62 + 0.18 * i : 0.49 + 0.134 * i;
      const x = along(t, 285, 212, 223, 28),
        y = along(t, 74, 117, 181, 166);
      const dye = WINDS[id];
      const color = dye?.silk ?? vermilion;
      return `<g transform="translate(${x} ${y}) rotate(${-54 + 59 * t})" stroke="${dye?.ink ?? '#933524'}" stroke-width=".9" stroke-linejoin="round">
      <path fill="${color}" d="M0 0Q-4-6-3-14L.5-11L4-13L1 0L8 7L4 7L3 10L-1 0Z"/>
      <path fill="${dye?.light ?? gold}" d="M-2 0L0-2L2 0L0 2Z"/>
    </g>`;
    })
    .join('');
}

export function kitePlate(face: number, order: readonly number[] = []) {
  return `<svg class="tj-print tj-kite-plate" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 180" role="img" aria-label="软翅金鱼纸鸢">
    <defs>
      <filter id="tj-air" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence baseFrequency=".19" numOctaves="3" seed="28" type="fractalNoise" result="paper"/>
        <feDisplacementMap in="SourceGraphic" in2="paper" scale="1.25" xChannelSelector="R" yChannelSelector="B"/>
      </filter>
    </defs>
    <g filter="url(#tj-air)">
      <g fill="none" stroke="#677e77" opacity=".72" stroke-linecap="round">
        <path d="M8 63Q148 74 137 42Q128 27 119 43T184 47T385 25Q479 10 525 32Q506 27 427 36M0 70Q121 80 146 61M397 58Q482 30 540 40M130 100Q42 118 16 107M492 127Q552 94 382 111M415 116Q516 101 500 131"/>
        <path d="M89 34Q117 14 138 30M76 35L26 49M446 24l73-9M522 14l13-3M54 121l64-5M507 54l38-6" stroke-width="3" opacity=".45"/>
      </g>
      <path fill="none" stroke="#ab6639" stroke-width="1.25" d="M285 74C212 117 223 181 28 166"/>
      ${knots(order)}
      <g transform="translate(280 73) rotate(18) scale(.60)">${kitePattern(face)}</g>
    </g>
  </svg>`;
}

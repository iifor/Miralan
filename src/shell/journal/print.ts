import {
  INK_RUNS,
  SPRING_FLOWERS,
  SPRING_STONES,
  fishStone,
  springFlower,
  springRun,
  springStone,
} from '@/content/spring';
import type { SpringReading } from '@/world/journey';
import { WELL_POOL_RADIUS } from '@/world/wilderness/ink-wells';
import type { Cut, Rubbing } from '@/content/rubbings';
import { FISH_SPECIES, type FishKind } from '@/content/fish';

// A single rubbing in the book and in the well puzzle. The registration point
// is the centre of each eye, at y=0 in local coordinates. No raster assets.
const outline =
  'M48 3 Q77 -8 113 -21 Q164 -39 208 -14 Q224 -4 229 5 Q230 9 222 10 Q204 29 161 30 Q128 34 97 19 Q75 10 48 11 Z';
function carp(pigment: string) {
  const ribs = Array.from(
    { length: 8 },
    (_, k) => `<path d="M${100 + k * 9} ${-15 - k} q${-13 + k} -14 ${-7 + k * 2} ${-21 + k * 1.9}"/>`,
  ).join('');
  return `<g fill="${pigment}" stroke="${pigment}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M67 3 C36 2 25 -24 3 -27 Q20 -17 21 -2 L13 -7 Q26 11 34 6 Q13 14 6 33 Q29 15 44 19 L61 10Z"/>
    <path d="M105 -15 Q106 -36 91 -43 Q109 -38 116 -41 Q141 -37 155 -21 Z M119 20 Q104 41 81 38 Q100 29 92 11Z M80 12 Q73 26 54 25 Q65 19 61 7Z"/>
    <path d="${outline}"/>
    <g stroke="#faf4dc" fill="none" opacity=".64">
      ${ribs}
      <path d="M54 5 Q33 3 18 -17 M51 6 Q35 0 25 -6 M46 10 Q26 14 15 24 M51 10 Q39 16 31 15 M88 17 Q122 29 149 27 M105 24 Q103 31 91 36 M112 23 Q108 33 97 36"/>
    </g>
    <path d="M56 7 Q83 5 113 -13 Q143 -28 179 -21 Q161 5 177 18 Q140 32 98 15Z" fill="url(#tj-scales)" stroke="none"/>
    <path d="M56 6 Q115 0 140 -6 Q151 -7 160 -6" stroke="#ffefc1" fill="none" stroke-dasharray="3 3" opacity=".8"/>
    <path d="M181 -21 Q172 -15 175 -2 Q178 16 191 17 M181 -8 Q180 5 190 11 M222 8 L214 6" stroke="#fff6d8" stroke-width="1.8" fill="none"/>
    <path d="M179 14 C157 25 157 42 133 42 Q140 23 163 12Z" stroke="#f8edce"/>
    <path d="M168 16 Q145 25 139 37 M168 19 Q155 26 149 35 M207 13 Q215 12 223 9" stroke="#fff6de" fill="none"/>
    <path d="M225 7 Q250 8 236 21 Q226 26 230 30 M224 10 Q220 20 203 24" stroke-width="1.6" fill="none"/>
    <circle cx="203" cy="0" r="6.6" fill="#fff7dd"/><circle cx="203" cy="0" r="3.5" fill="#102f31" stroke="none"/>
    <circle cx="204" cy="-1" r="1.15" fill="#fff" stroke="none"/>
  </g>`;
}
const light = `<g fill="#d99543" stroke="#753725" stroke-linejoin="round">
  <path d="M-9 -20 Q-16 -17 -17 -4 T-10 15 H10 Q18 8 17 -5 T9 -20Z"/>
  <path d="M-6 -19 Q-13 -6 -6 15 M5 -19 Q12 -6 5 15 M0 -19 V15" stroke="#a8592f" fill="none"/>
  <path d="M-11 -22h22v4h-22z M-10 15h20v4h-20z M0 19v9" fill="#a5432b"/>
  <path d="M-4 40L-2 26H2L4 40Z" fill="#ab4025"/>
  <path d="M0 -11L7 -2 0 8 -7 -2Z" fill="#ffeeb9" stroke="#b7793f"/>
</g>`;
const water = Array.from({ length: 11 }, (_, i) => {
  const y = 156 + 4 * i,
    x = 8 + ((i * 97) % 378);
  return `<path d="M${x} ${y} q26 4 67 0 t68 0 m8 0h14" stroke-width="${i % 3 === 1 ? 1.5 : 0.8}"/>`;
}).join('');
function plate(inside: string, label: string) {
  return `<svg class="tj-print" viewBox="0 0 560 210" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="tj-scales" width="14" height="12" patternUnits="userSpaceOnUse"><path d="M0 -6 Q14 0 0 6 Q14 12 0 18 M7 0 Q21 6 7 12" fill="none" stroke="#fff2cc" stroke-width="1.1" opacity=".66"/></pattern>
    <linearGradient id="tj-river" x2="0" y2="1"><stop stop-color="#ced7bb" stop-opacity="0"/><stop offset=".8" stop-color="#87b2a1" stop-opacity=".5"/><stop offset="1" stop-color="#8db8a4" stop-opacity="0"/></linearGradient>
    <linearGradient id="tj-sun" x2=".2" y2="1"><stop stop-color="#a44c2e"/><stop offset=".6" stop-color="#cd803e"/><stop offset="1" stop-color="#c39959"/></linearGradient>
    <linearGradient id="tj-ink" x2=".25" y2="1"><stop stop-color="#193639"/><stop offset=".55" stop-color="#245954"/><stop offset="1" stop-color="#518677"/></linearGradient>
    <filter id="tj-grain" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09 .22" numOctaves="3" seed="13" result="wash"/><feDisplacementMap in="SourceGraphic" in2="wash" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs>
  <path d="M0 136 Q63 105 119 116 L199 91 L380 89 Q463 119 530 84 L560 90 V203 H0Z" fill="url(#tj-river)"/>
  <g stroke="#427267" fill="none" opacity=".48">${water}</g>
  ${inside}</svg>`;
}

/** White paper through the scales. A missing impression leaves only a broken waterline. */
export function twinPrint(sun: boolean, dark: boolean, a: number, b: number, lit: boolean) {
  const rules = [-3, -2, -1, 0, 1, 2, 3]
    .map((n) => {
      const x = n === 0 ? 24 : 8;
      return `<path stroke="#786035" d="M0 ${104 + 14 * n}h${x} M560 ${104 + 14 * n}h-${x}"/>`;
    })
    .join('');
  return plate(
    `
    <g fill="none" stroke="#918058" opacity=".62">
      <ellipse cx="280" cy="104" rx="253" ry="90" stroke-dasharray="1 6"/>
      <ellipse cx="280" cy="104" rx="118" ry="90" stroke-dasharray="1 6"/>${rules}
      <path stroke-width="1.5" d="M10 41V168 M550 41V168 M22 104H538" stroke-dasharray="6 4"/>
    </g>
    <path d="M9 96L20 104 9 112Z M551 96L540 104 551 112Z" fill="#b33920"/>
    ${sun ? `<g data-print="sun" transform="translate(19 ${104 + 14 * a})" filter="url(#tj-grain)">${carp('url(#tj-sun)')}</g>` : ''}
    ${dark ? `<g data-print="dark" transform="translate(541 ${104 + 14 * b}) scale(-1 1)" filter="url(#tj-grain)">${carp('url(#tj-ink)')}</g>` : ''}
    <g transform="translate(280 104)">${lit ? `<path d="M-34 8 Q0 -28 34 8 M-28 8Q0 -16 28 8" fill="none" stroke="#8d5634" stroke-width="1.5"/>${light}` : `<path d="M-6 0L0 -6 6 0 0 6Z" stroke="#975531" fill="#fff4d5"/>`}</g>`,
    lit
      ? '两尾鱼共同衔着一盏灯'
      : sun && dark
        ? '两尾鱼的眼睛与红缺口之间隔着刻度'
        : sun
          ? '白鱼拓印'
          : dark
            ? '深色鱼纹'
            : '井沿上的刻度',
  );
}

const plates = {
  summerDay: ['walk', 0, '柳荫下的同路人'],
  autumnDay: ['walk', 1, '秋日走过石桥'],
  moonWalk: ['walk', 2, '挑灯夜行'],
  springDay: ['lanes', 0, '花树下的同路人'],
  winterDay: ['lanes', 1, '寒日炊烟'],
  winterNight: ['lanes', 2, '冬夜的山路'],
  land: ['river', 0, '河湾边的村子'],
  front: ['river', 0, '河湾边的村子'],
  light: ['river', 1, '井畔纸灯'],
  echo: ['river', 1, '井畔纸灯'],
  stone: ['river', 2, '野外碑林'],
  voices: ['village', 0, '檐下说话的街坊'],
  pool: ['village', 1, '墨池里的一圈涟漪'],
  lantern: ['village', 2, '一盏垂着双穗的纸灯'],
  gate: ['mail', 0, '门边的纸灯'],
  post: ['mail', 1, '案上一封未拆的信'],
  paired: ['mail', 2, '两尾纸鱼并肩游过水面'],
} as const;
export function riverPrint(kind: keyof typeof plates) {
  const [sheet, row, label] = plates[kind];
  return `<div role="img" class="tj-landscape tj-${sheet}-art" style="--band:${row * 50}%" aria-label="${label}"></div>`;
}

/** The same proportions and pigments used by the live shoal, redrawn as brush
 * lines. Before the first sighting there is only an empty pool to look at. */
export function fishPrint(key?: FishKind, gold = false) {
  const reeds = `<g fill="#446e60" opacity=".74">
    <path d="M54 155Q53 85 4 56Q51 75 54 155M57 154Q55 87 84 69Q61 101 57 154M61 154Q69 121 109 122Q79 126 61 154"/>
    <path d="M478 84Q514 52 530 15Q520 61 478 84M482 88Q502 68 548 68Q510 75 482 88"/>
    <path fill="none" stroke="#366858" d="M37 149q-35 8 16 9t15-8M457 85q-31 6 16 5t18-6"/>
  </g>`;
  const s = FISH_SPECIES.find((r) => r.key === key);
  if (!s) {
    const gleams = Array.from({ length: 11 }, (_, i) => {
      const x = 118 + ((i * 101) % 314),
        y = 48 + ((i * 137) % 92);
      return `<path d="M${x} ${y}q7 2 18 0l-9 3z" fill="#638e87"/>`;
    }).join('');
    return plate(
      reeds +
        gleams +
        `<g fill="none" stroke="#497974" stroke-width="1.3">
      <path d="M191 102c-22 26 141 23 147-1m-15 2c-19 14-104 15-117 1m27-10c18-4 64-4 74 0m-64 8q26 7 54 0"/>
      <ellipse cx="266" cy="98" rx="6" ry="2"/><circle cx="266" cy="88" r="2"/>
    </g>`,
      '芦苇间，水面泛起一圈细波',
    );
  }
  const rgb = (v: readonly number[]) => 'rgb(' + v.join(',') + ')';
  const back = rgb(s.back),
    fin = rgb(s.fin),
    flank = rgb(s.flank),
    belly = rgb(s.belly);
  const stroke = key === 'koi' ? '#896153' : back;
  const big = key === 'carp' || key === 'koi';
  const sea = key === 'bluefin' || key === 'mackerel';
  const body =
    'M63 -4Q91 -9 132 -27Q181 -49 242 -31Q270 -24 291 -4L298 1L290 4Q269 28 218 34Q151 47 107 18Q91 9 63 5Z';
  let marks = '';
  if (key === 'koi')
    marks = `<path fill="#be4b32" d="M82-16l44-21 9 22-10 12-19 4-5-9-6 4ZM153-35q10 12 4 19t12 13q9 4 7 19q6 17 27 2t10-29q-9-4-9-19l10-12h-57ZM231-38q0 20 19 24t14 19l15-21z"/>`;
  if (key === 'trout')
    marks =
      `<path fill="none" stroke="#bd7561" opacity=".72" stroke-width="9" d="M76 2Q120 11 232 4"/>` +
      Array.from(
        { length: 42 },
        (_, i) =>
          `<circle fill="#4a4430" cx="${86 + ((i * 83) % 152)}" cy="${-31 + ((i * 79) % 46)}" r="${(i % 4) * 0.42 + 1.05}"/>`,
      ).join('');
  if (key === 'mackerel')
    marks = Array.from(
      { length: 14 },
      (_, i) =>
        `<path stroke="#254962" stroke-width="4" fill="none" d="M${96 + i * 10} -40q-9 11 -3 18t-5 ${15 + (i % 4) * 2}"/>`,
    ).join('');
  if (key === 'bluefin')
    marks = `<path stroke-width="5" stroke="#9dcbd9" d="M74-4Q157 -26 258 -16" fill="none"/>`;
  if (key === 'seabream')
    marks = Array.from(
      { length: 24 },
      (_, i) =>
        `<circle fill="#a65558" cx="${104 + ((i * 79) % 128)}" cy="${-28 + ((i * 89) % 27)}" r="1.4"/>`,
    ).join('');
  const dorsal = sea
    ? 'M129 -25Q153 -41 164 -56L178 -31M94 -11Q111 -27 114 -36L138 -27'
    : key === 'seabream'
      ? 'M114 -19L111 -37L124 -30L123 -45L138 -37L141 -51L152 -40L159 -55L169 -39L180 -52L191 -36L208 -49L225 -25'
      : 'M106-21Q136-29 145-51Q168-51 195-33L192-20Z';
  const scale = 1.03 + s.length * 0.29;
  const tail = sea
    ? 'M72-3Q33 -5 7 -47Q9 -19 28 0Q10 19 7 47Q33 5 72 3Z'
    : 'M73 -3C44 -6 29 -30 2 -35Q13 -12 28 1Q14 14 4 35Q26 30 52 12L73 3Z';
  const fins = Array.from({ length: 9 }, (_, i) => `<path d="M${112 + i * 10} -20l${6 + i} -28"/>`).join('');
  const pattern = big || key === 'crucian' || key === 'seabream';
  const lamp = gold
    ? `<g transform="translate(106 51)" filter="url(#tj-grain)">
    <g stroke="#a7792c" fill="none" stroke-width="1.2">
      <path d="M-34 2q-53 13 24 15t47-14M-33 13q25 9 67-1M-17 22q13 4 38-1"/>
    </g>
    <path d="M-24 -2q24 7 48 0l-7 10h-33Z" fill="#9c5234"/>
    <path d="M0 5Q-30 6-42-13Q-28-14-15-7L-24-28Q-5-23 0-9Q10-25 22-25L17-7Q29-16 40-11Q22 7 0 5" fill="#b44637" opacity=".93"/>
    <path d="M0 4Q-26 0-28-20Q-9-13 0-3Q10-18 29-16Q20 0 0 4" fill="#df805e"/>
    <path d="M0 2Q-16-9-9-26Q5-17 0 2M0 2Q-1-11 17-22Q16-4 0 2" fill="#edba80"/>
    <path d="M0-12Q-11-21 3-34Q8-19 0-12" fill="#d7932c"/>
  </g>`
    : '';
  return plate(
    reeds +
      lamp +
      `<defs>
    <linearGradient id="tj-wash" x2="0" y2="1"><stop stop-color="${back}"/><stop offset=".53" stop-color="${flank}"/><stop offset=".93" stop-color="${belly}"/></linearGradient>
    <clipPath id="tj-skin"><path d="${body}"/></clipPath>
    <clipPath id="tj-fin"><path d="${dorsal}"/></clipPath>
  </defs>
  <g transform="translate(282 103) rotate(-6) scale(${scale} ${scale * s.height}) translate(-150 0)" filter="url(#tj-grain)"
    stroke="${stroke}" stroke-width="1.3" fill="${fin}" stroke-linejoin="round" stroke-linecap="round">
    <g transform="translate(68 0) scale(1 ${s.tail / s.height}) translate(-68 0)">
      <path d="${tail}"/>
      <path d="M56-3Q31-10 12-27M50-2L20-14M54 4Q25 13 12 27M50 3L21 14" stroke="${belly}" fill="none"/>
    </g>
    <g transform="translate(0 -25) scale(1 ${s.dorsal / s.height}) translate(0 25)">
      <path d="${dorsal}"/>
      <g clip-path="url(#tj-fin)" stroke="${belly}" opacity=".8" stroke-width=".84">${fins}</g>
    </g>
    <path d="M128 12Q124 35 101 37Q113 22 108 9M189 30Q177 52 150 48L160 22"/>
    <path fill="url(#tj-wash)" d="${body}"/>
    ${gold ? '<path fill="none" stroke="#ad761c" stroke-width="2.4" d="' + body + '"/><path fill="none" stroke="#ffe184" stroke-width="1.6" d="M88-11Q140-35 171-36M176-37Q208-40 236-31M133 25Q188 45 233 28"/>' : ''}
    <g clip-path="url(#tj-skin)" stroke="none">${marks}
      ${pattern ? '<path fill="url(#tj-scales)" opacity=".71" d="M73 1Q156-49 234-24Q210 0 236 22Q161 47 73 1"/>' : ''}
      <path d="M69 2Q139 -3 230 -4" stroke="#f9f1da" stroke-width="1.5" stroke-dasharray="${big ? '3 4' : 'none'}" fill="none"/>
    </g>
    <path fill="none" d="M247 -23Q222 -4 249 21M242 -9Q239 9 254 13M293 3L281 2"/>
    <path d="M231 8Q223 31 183 29Q206 7 231 8Z"/>
    <path d="M222 12L196 25M224 16L207 23" stroke="${belly}"/>
    ${big ? '<path d="M297 2q19 6 8 20m-13-16q-4 10-23 14" fill="none"/>' : ''}
    <g transform="translate(268 -6) scale(.93 ${1 / s.height})"><circle r="7.2" fill="#f0db9d"/><circle r="4.7" fill="#17322c" stroke="none"/><circle cx="1.5" cy="-1.8" r="1.5" fill="white" stroke="none"/></g>
  </g>`,
    s.name + (gold ? ' · 荷灯下的金边鱼画' : ' · 水边写生'),
  );
}

export function inkCut(cut: Cut, pigment: string) {
  const lines =
    cut.strokes
      ?.map(
        (line) =>
          '<polyline points="' +
          line.map((p) => p.join(',')).join(' ') +
          '" fill="none" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" stroke="' +
          pigment +
          '"/>',
      )
      .join('') ?? '';
  const spots =
    cut.spots
      ?.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 0.92}" ry="${r}" fill="${pigment}"/>`)
      .join('') ?? '';
  return lines + spots;
}

export function stonePrint(spec: Rubbing, light: 'sun' | 'moon' | 'both') {
  const dust = Array.from({ length: 220 }, (_, i) => {
    const x = (Math.sin(i * 89.74) * 0.5 + 0.5) * 294 + 129,
      y = (Math.cos(i * 83.21) * 0.5 + 0.5) * 161 + 18;
    return `<circle cx="${x}" cy="${y}" r="${0.48 + (i % 9) * 0.14}"/>`;
  }).join('');
  return plate(
    `<defs>
    <linearGradient id="tj-hewn" x2=".17" y2="1"><stop stop-color="#31443d"/>
      <stop offset=".4" stop-color="#3a514c"/><stop offset="1" stop-color="#233c3e"/></linearGradient>
    <path id="tj-hewn-shape" d="M105 67L153 20L295 8L408 22L453 81L432 164L347 193L196 190L120 159Z"/>
    <clipPath id="tj-hewn-clip"><use href="#tj-hewn-shape"/></clipPath>
  </defs>
  <g filter="url(#tj-grain)">
    <use href="#tj-hewn-shape" transform="translate(-10 -4) rotate(-2 280 108)" fill="#967249" opacity=".17"/>
    <use href="#tj-hewn-shape" fill="url(#tj-hewn)" stroke="#7d8066" stroke-width="2"/>
    <g clip-path="url(#tj-hewn-clip)" fill="#f0e1b9" opacity=".27">${dust}
      <path fill="none" stroke="#f6eac4" d="M432 50l-23 15-17 2-21 21m18-19-8-28m-235 145l25-22 3-15 18-4m-19 8-18-1"/>
    </g>
    <path stroke="#ba6042" stroke-width="4" d="M112 104h33M415 104h30"/>
    <g transform="translate(280 104) scale(2.4)">
      ${light === 'moon' ? '' : inkCut(spec.sun, '#f3ce8c')}${light === 'sun' ? '' : inkCut(spec.moon, '#bfede3')}
    </g>
  </g>`,
    spec[light].title,
  );
}

/** A plate is a memory. Its companion survey below it is a literal top-down
 * drawing of this spring, with north at the top on both visits. */
export function springPlate(kind?: SpringReading) {
  const index = kind === 'clear' ? 2 : kind === 'seeping' ? 1 : 0;
  const label = ['山路尽头的一滴水', '墨色的泉水', '清泉岸边开花了'][index]!;
  return (
    '<div role="img" class="tj-landscape tj-spring-art" style="--band:' +
    index * 50 +
    '%" aria-label="' +
    label +
    '"></div>'
  );
}

export function springPrint(seed: number, kind: SpringReading) {
  const scale = 16,
    radius = WELL_POOL_RADIUS * scale;
  const n = (v: number) => v.toFixed(1);
  const at = (a: number, d: number) => 'translate(' + n(Math.cos(a) * d) + ' ' + n(Math.sin(a) * d) + ')';
  const points = (count: number, draw: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => draw(i)).join('');
  const ink = kind === 'seeping',
    dry = kind === 'dry',
    clear = kind === 'clear';
  const carved = fishStone(seed);
  const stones = points(SPRING_STONES, (i) => {
    const { a, size } = springStone(seed, i);
    return `<g transform="${at(a, radius + size * 0.3 * scale)} rotate(${n((a * 180) / Math.PI)}) scale(${n(size * scale)})">
      <path d="M-1.1 -.14 -.81 -.85 -.2 -1 .68 -.8 1.2 -.23 1 .67 .33 .98 -.72 .75Z" fill="${ink ? '#2f3938' : '#6e775f'}" stroke="#ede0bb" stroke-width=".08"/>
      <path d="M-1.1 -.14 -.81 -.85 -.2 -1 .68 -.8 .25 -.4 -.38 .09 -.72 .75Z" fill="#e7ddb7" opacity=".55"/>
      ${i === carved ? '<g transform="rotate(90)"><path d="M-1 -.53L-.59 -.08Q.26 -.9 1 0Q.29 .85-.59 .08L-1 .53L-.89 0Z" fill="#fef0bf" stroke="#a74e27" stroke-width=".13"/><circle cx=".55" cy="-.07" r=".15" fill="#a53828"/></g>' : ''}</g>`;
  });
  const runs = ink
    ? points(INK_RUNS, (i) => {
        const { a, reach } = springRun(seed, i);
        // Compress the outer tails into the margin but keep relative lengths.
        const len = radius + reach * 9,
          end = n(len),
          mid = n(len * 0.72);
        return `<g transform="rotate(${n((a * 180) / Math.PI)})" fill="#354443">
      <path d="M18 -12 Q30 -4 42 -8 Q${mid} -9 ${end} 0 Q${mid} 1 44 5 Q34 10 18 11Z" opacity=".67"/>
      <path d="M25 -7Q44 -1 ${n(len - 3)} -1Q${mid} -3 25 7 M31 9Q43 9 ${n(len - 5)} 4Q44 11 31 9Z" opacity=".46"/>
      <ellipse cx="${n(len + 1.8)}" cy="1.1" rx="1.2" ry=".8" opacity=".6"/></g>`;
      })
    : '';
  const flowers = clear
    ? points(SPRING_FLOWERS, (i) => {
        const { a, reach } = springFlower(seed, i);
        const pigment = ['#c16f68', '#d59c2f', '#577b91', '#e1cfa2', '#b04031'][i % 5];
        return `<g transform="${at(a, (WELL_POOL_RADIUS + reach) * scale)}" fill="${pigment}">
      <path d="M0 2Q-3 2-5 5Q0 5 0 2M1 0Q1-4 5-4Q4 0 1 0" fill="#52775d"/>
      ${points(5, (j) => `<ellipse rx="1.4" ry="2.3" cy="-1.6" transform="rotate(${j * 72})"/>`)}
      <circle r="1.2" fill="#fff2b2"/></g>`;
      })
    : '';
  const water = dry
    ? '<path d="M-22 9l12-1 7-23 3 19 14 10 7-3M-10 8l-4 8 3 4" fill="none" stroke="#694835"/>'
    : '<g stroke="#faf1d6" fill="none" stroke-dasharray="15 4 12 3" stroke-width=".8" opacity=".77"><circle r="10"/><circle r="18"/></g>';
  return `<svg viewBox="-109 -120 218 229" role="img" aria-label="泉岸俯视，北朝上" xmlns="http://www.w3.org/2000/svg">
    <circle r="102" stroke="#aa8252" stroke-width=".7" fill="#d8cda2" fill-opacity=".14"/>
    <circle r="96" stroke="#a28058" stroke-width=".7" fill="none" stroke-dasharray="1 5"/>
    ${runs}<circle r="${n(radius)}" fill="${dry ? '#c5b184' : ink ? '#24494a' : clear ? '#4c8e83' : '#7c897f'}"/>
    ${water}${stones}${flowers}
    <path d="M0 -106 L-4 -95 0 -97 4 -95Z" fill="#a44229"/>
    <text fill="#7b4f2c" font-size="13" y="-108" text-anchor="middle">北</text></svg>`;
}

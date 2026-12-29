// Palette-independent marks. u,v are local to a surface, v increases downward
// on faces and from tip to root on swept locks. Colours here are in sRGB.
import { sin, cos, PI, tau, abs, max, mix, clamp } from './forms.mjs';

const fade = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (t) => Math.exp(-t * t);
const spot = (x, y, w, h = w) => bell(x / w) * bell(y / h);
const tint = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const light = (a, k, r = 0, g = r, b = r) => [a[0] * k + r, a[1] * k + g, a[2] * k + b];
const glint = [255, 255, 255];
const brush = (v, p, w) => 1 - fade(w * 0.65, w, abs(v - p));
const fract = (x) => x - Math.floor(x);
const mirror = (x) => abs(fract(x) - 0.5) * 2;

export function finishFor(part, key, ink) {
  if (key === 'gold' || key === 'sun' || key === 'bronze') return 'gilt';
  if (ink) {
    if (key === 'soot' || key === 'light') return 'lacquer';
    if (part === 'Body' || part === 'Neck') return 'pelt';
    if (['BrushTail', 'TwinPlumes', 'Ruff', 'Ears', 'Crown', 'Markings'].includes(part)) return 'plume';
    return 'ink';
  }
  if (part === 'Features') return 'liner';
  if (['skin', 'tan', 'blush'].includes(key)) return 'skin';
  if (
    ['HairBase', 'Fringe', 'HairUp', 'Locks'].includes(part) &&
    ['hair', 'lock', 'shine', 'plum', 'cherry', 'berry'].includes(key)
  )
    return 'hair';
  if (['leather', 'russet', 'strap', 'boot', 'sole', 'cuff'].includes(key) || part === 'Bracers')
    return 'hide';
  if (['Mantle', 'Lapel', 'Coattails'].includes(part)) return 'sash';
  if (['Coat', 'Sleeves', 'Hem'].includes(part)) return 'silk';
  if (part === 'Trousers') return 'linen';
  return 'satin';
}

function portrait(base, u, v, f) {
  const x = u - 0.5,
    y = 2.858 - 0.78 * v,
    a = abs(x);
  const blush = spot(a - 0.236, y - 2.36, 0.138, 0.06);
  const rouge = base[0] > 200 ? [255, 118, 118] : [194, 72, 66];
  const glow = base[0] > 200 ? [255, 241, 216] : [234, 152, 115];
  let paint = light(base, 1 - 0.043 * fade(0.214, 0.46, a), 4, 4, 6);
  paint = tint(paint, glow, (f ? 0.425 : 0.265) * spot(a, y - 2.405, 0.36, 0.37));
  paint = tint(paint, rouge, blush * (f ? 0.342 : 0.171) + 0.173 * spot(a, y - 2.341, 0.041, 0.032));
  paint = tint(
    paint,
    [166, 69, 86],
    (f ? 0.248 : 0.117) * spot(a - 0.229, y - 2.543, 0.149, 0.043) + 0.14 * fade(2.594, 2.744, y),
  );
  const temple = fade(0.28, 0.482, a) * fade(2.143, 2.324, y);
  const plane = bell((y - 2.298 - 0.217 * a) / 0.063) * fade(0.214, 0.403, a);
  const lid = spot(a - 0.191, y - 2.511, 0.129, 0.061);
  paint = tint(paint, [140, 53, 75], 0.102 * temple + 0.073 * plane + 0.086 * lid);
  paint = tint(
    paint,
    glow,
    0.23 * spot(a - 0.189, y - 2.378, 0.088, 0.037) + 0.17 * spot(x, y - 2.147, 0.087, 0.025),
  );
  paint = tint(paint, [139, 60, 57], 0.107 * spot(a - 0.026, y - 2.322, 0.009, 0.004));
  const apple = spot(a - 0.203, y - 2.37, 0.095, 0.041);
  const jaw = spot(a - 0.185, y - 2.204, 0.177, 0.076);
  paint = light(paint, 1 + 0.036 * apple + 0.019 * jaw, 2 * apple);
  paint = tint(paint, rouge, 0.077 * spot(a - 0.32, y - 2.302, 0.082, 0.105));
  const crease = (f ? 2.59 : 2.558) - 4.69 * (a - 0.216) ** 2;
  paint = tint(paint, [151, 66, 62], 0.23 * bell((y - crease) / 0.0027) * bell((a - 0.21) / 0.075));
  // The bridge is picked out by a short slanted plane and one reflected
  // point. Leave the underside clear to keep the nose clean in profile.
  const edge = 0.009 + 0.228 * (y - 2.342);
  paint = tint(
    paint,
    [151, 68, 58],
    0.229 * spot(x - edge, y - 2.346, 0.007, 0.026) + 0.315 * spot(x - 0.003, y - 2.328, 0.011, 0.004),
  );
  paint = tint(paint, glint, 0.73 * spot(x + 0.007, y - 2.352, 0.008, 0.006));
  paint = tint(paint, glow, 0.33 * spot(x + 0.009, y - 2.39, 0.011, 0.041));
  if (f) {
    for (let j = -1; j <= 1; j++)
      paint = tint(
        paint,
        [255, 113, 116],
        0.42 * spot(a - 0.257 - 0.014 * j - 0.42 * (y - 2.36), y - 2.36, 0.0023, 0.012),
      );
    paint = tint(paint, glint, 0.66 * spot(a - 0.244, y - 2.386, 0.017, 0.0041));
  } else {
    for (const [x0, y0] of [
      [0.247, 2.361],
      [0.269, 2.352],
      [0.222, 2.349],
    ])
      paint = tint(paint, [151, 75, 55], 0.27 * spot(a - x0, y - y0, 0.0035));
  }
  const lip = f ? 2.246 : 2.236;
  paint = tint(paint, [229, 82, 96], (f ? 0.395 : 0.129) * spot(x, y - lip, 0.077, 0.019));
  paint = tint(paint, [126, 59, 63], 0.116 * spot(x, y - lip + 0.032, 0.052, 0.008));
  paint = tint(paint, glint, (f ? 0.68 : 0.238) * spot(x + 0.017, y - lip + 0.021, 0.016, 0.0034));
  if (a > 0.361) {
    const h = (y - 2.431) / (f ? 0.116 : 0.122),
      w = (a - 0.4285) / 0.052,
      r = Math.hypot(w, h);
    const bowl = spot(w + 0.105, h + 0.103, 0.396, 0.443);
    const rim = bell((r - 0.776) / 0.124);
    const fold = bell((w - 0.255 + 0.54 * (h + 0.075) ** 2) / 0.145) * bell(h / 0.51);
    const edge = bell((r - 0.579) / 0.137) * fade(-0.583, -0.07, h);
    const ear = tint(
      base,
      [185, 76, 67],
      0.104 + 0.295 * bowl + 0.165 * edge + 0.115 * fade(0.36, 0.824, -h),
    );
    const branch = bell((w + 0.85 * h - 0.322) / 0.103) * bell((h - 0.345) / 0.227);
    const tragus = spot(w + 0.49, h + 0.158, 0.14, 0.221);
    const crease = bell((r - 0.617) / 0.05) * fade(-0.48, 0.33, h);
    const reflected = light(
      ear,
      1 + 0.057 * rim + 0.189 * fold + 0.125 * branch - 0.132 * bowl - 0.109 * edge - 0.132 * crease,
      5 * rim,
      3 * rim,
      2 * rim,
    );
    paint = tint(
      paint,
      tint(reflected, glow, 0.241 * tragus + 0.201 * spot(w - 0.024, h + 0.697, 0.33, 0.175)),
      1 - fade(0.812, 1.177, r),
    );
  }
  paint = tint(light(base, 0.961, 4, 1, 3), paint, fade(2.112, 2.206, y));
  return [...paint, 0.86, 0, 0];
}

function iris(u, v, cool) {
  const x = ((u - 0.5) * 0.326) / (cool ? 0.081 : 0.07),
    y = ((v - 0.5) * 0.249 + 0.004) / (cool ? 0.084 : 0.074);
  const a = abs(x),
    r = Math.hypot(x, y),
    angle = Math.atan2(x, y);
  const top = cool ? [22, 22, 61] : [41, 25, 44],
    middle = cool ? [6, 100, 137] : [143, 64, 27];
  const low = cool ? [79, 249, 204] : [255, 184, 51],
    ray = cool ? [204, 255, 242] : [255, 244, 160];
  let wash = tint(top, middle, fade(-0.56, 0.36, y));
  wash = tint(wash, low, fade(0.074, 0.862, y));
  const radial = 0.33 * sin(33 * angle) + 0.4 * sin(47 * angle + 3 * r) + 0.36 * cos(95 * angle - r * 2);
  wash = light(wash, 1 + 0.161 * radial * bell((r - 0.72) / 0.22) * fade(-0.22, 0.45, y));
  const pupil = Math.hypot(x * 1.09, (y + 0.086) * 0.821);
  wash = tint(wash, cool ? [26, 18, 62] : [47, 21, 39], 1 - fade(0.39, 0.451, pupil));
  wash = tint(
    wash,
    cool ? [56, 64, 134] : [115, 32, 43],
    0.64 * bell((pupil - 0.36) / 0.038) * fade(0.04, 0.26, y),
  );
  wash = tint(wash, [33, 17, 44], fade(0.821, 0.992, r));
  wash = tint(wash, ray, 0.811 * bell((r - 0.715) / 0.043) * fade(0.125, 0.68, y));
  wash = tint(wash, cool ? [132, 149, 248] : [249, 152, 88], 0.51 * spot(x + 0.061, y + 0.319, 0.799, 0.077));
  wash = tint(wash, ray, 0.92 * spot(a - 0.477, y - 0.438, 0.07, 0.119));
  // A cool cast just under the lash, a pale tide line at the lower iris.
  const upper = fade(-0.23, -0.56, y - 0.175 * x * x);
  wash = tint(wash, top, 0.34 * upper);
  const pool = spot(x - 0.08, y - 0.62, 0.43, 0.13);
  wash = tint(wash, ray, 0.47 * pool);
  const sclera = tint([254, 248, 246], [163, 144, 181], 0.38 * upper + 0.44 * fade(0.1, -0.78, y));
  wash = tint(wash, sclera, fade(0.979, 1.048, r));
  const star = (a, b, w, h) => 1 - fade(0.83, 1.06, (Math.sqrt(abs(a) / w) + Math.sqrt(abs(b) / h)) ** 2);
  const flash = max(
    1 - fade(0.13, 0.161, Math.hypot(x + 0.36, y + 0.277)),
    star(x + 0.356, y + 0.28, 0.362, 0.388),
    1 - fade(0.062, 0.09, Math.hypot(x + 0.084, y + 0.428)),
    star(x - 0.391, y - 0.412, 0.206, 0.241),
    1 - fade(0.047, 0.068, Math.hypot(x - 0.601, y - 0.186)),
    0.82 * spot(x + 0.637, y - 0.091, 0.123, 0.054),
  );
  const crescent = bell((r - 0.817) / 0.052) * fade(0.18, 0.67, y);
  wash = tint(wash, ray, 0.51 * crescent + 0.29 * spot(x - 0.149, y - 0.58, 0.14, 0.037));
  wash = tint(wash, glint, flash);
  return [...wash, 0.743, 0, 0.124 + 0.757 * flash + 0.115 * pool];
}
function spiritEye(base, u, v) {
  const x=(u-.5)/.476, y=(v-.5)/.39;
  const r=Math.hypot(x*1.04,y*.836);
  const angle=Math.atan2(y,x);
  const rays=sin(angle*43+.6*cos(r*15))+cos(angle*61-.58*sin(r*19));
  const rim=fade(.61,1.03,r);
  let color=tint(light(base,.183,8,4,21),base,fade(-.95,.26,y));
  const garden=bell((r-.398)/.214);
  color=tint(color,glint,(.267+.127*rays)*garden);
  color=tint(color,[255,218,128],.489*bell((r-.313)/.039)*fade(-.13,.33,y));
  color=tint(color,glint,.352*bell((r-.683)/.055)*fade(-.12,.51,y));
  color=tint(color,[27,15,49],.81*rim);
  const slit = abs(x+.024*y)+.147*(y/.801)**2;
  color=tint(color,[17,11,37],1-fade(.153,.172,slit));
  const flash=max(1-fade(.092,.129,Math.hypot(x+.119,y+.288)),
    .91*spot(x-.239,y-.296,.053),.88*spot(x+.282,y+.175,.047));
  color=tint(color,glint,flash);
  return [...color,.39,0,.279+.71*flash];
}

// Scalloped waves and interlocking petals, laid out on the cloth before
// deformation. Neighbouring rows of the woven pattern are half a repeat apart.
function wave(u, v) {
  let value = 0;
  for (const offset of [0, 1]) {
    const x = mirror(u + offset * 0.5),
      y = 2 * fract((v + offset) * 0.5) - 1;
    const r = Math.hypot(x, y * 0.83);
    value = max(
      value,
      (brush(r, 0.943, 0.045) + 0.65 * brush(r, 0.741, 0.04) + 0.5 * brush(r, 0.54, 0.047)) *
        fade(0.41, -0.03, y),
    );
  }
  return value;
}
function flower(u, v) {
  const x = fract(u) - 0.5,
    y = fract(v) - 0.5,
    r = Math.hypot(x, y);
  const angle = Math.atan2(x, y),
    petal = cos(angle * 5);
  const radius = 0.192 + 0.134 * petal;
  const drop = spot(r - 0.371, 1 - petal, 0.049, 0.34);
  return (
    0.82 * brush(r, radius, 0.037) + 0.54 * brush(r, radius * 0.632, 0.029) + drop + 0.96 * spot(x, y, 0.043)
  );
}
function strand(u, v) {
  const t = u + 0.037 * sin(5.1 * v + 4 * u) + 0.024 * cos(7 * v);
  return (
    0.46 * sin(tau * (t * 6.18 + v * 0.73)) +
    0.33 * sin(tau * (t * 14.2 + v * 0.39)) +
    0.21 * cos(tau * (t * 27.31 - v * 0.76))
  );
}
export function sample(kind, base, u, v, f, ink) {
  if (kind === 'throat') {
    const y = 2.082 - v * 0.21,
      t = (y - 1.974) / 0.227,
      x = abs(u - 0.5) / 0.47;
    const tendon = bell((x - 0.148 - 0.926 * t) / 0.133) * bell((t - 0.52) / 0.477);
    const shadow = bell((x - 0.374 - 0.919 * t) / 0.171) * bell((t - 0.58) / 0.4);
    const dip = spot(x, y - 2.041, 0.167, 0.02);
    return [
      ...tint(
        light(base, 0.961, 4, 1, 3),
        light(base, 0.981 + 0.065 * tendon - 0.067 * shadow - 0.081 * dip, 4, 1, 3),
        fade(0.04, 0.183, v),
      ),
      0.86,
      0,
      0,
    ];
  }
  if (kind === 'muscle') {
    const t = 0.33 + 0.79 * v,
      z = (u - 0.5) / 0.47;
    const contour = spot(t - 0.656, z - 0.315, 0.111, 0.245);
    const fold = spot(t - 0.808, z - 0.96, 0.026, 0.4);
    const lit = spot(t - 0.633, z - 0.837, 0.114, 0.332) + spot(t - 0.934, z - 0.566, 0.077, 0.28);
    const shadow = 0.118 * bell((t - 0.483) / 0.035) + 0.113 * bell((t - 1.04) / 0.036);
    return [...light(base, 1 + 0.046 * lit - 0.058 * contour - 0.083 * fold - shadow, 4, 1, 2), 0.811, 0, 0];
  }
  if (kind === 'portrait') return portrait(base, u, v, f);
  if (kind === 'lagoon' || kind === 'citrine') return iris(u, v, kind === 'lagoon');
  if (kind === 'spiritEye') return spiritEye(base, u, v);
  const center = u - 0.5,
    edge = abs(center) * 2;
  const fall = 1.125 - 0.28 * v;
  switch (kind) {
    case 'scrollwork': {
      const x = u - 0.51,
        y = v - 0.354;
      const arch = abs(y + 0.106 * cos(PI * x * 2));
      const feather = wave(3.11 * u + 0.53 * v, 5.4 * v);
      const r = Math.hypot(x, y * 0.893),
        theta = Math.atan2(y * 0.893, x);
      const petals = brush(r, 0.218 + 0.065 * cos(5 * theta + 0.521), 0.011);
      const stroke = brush(arch, 0.089, 0.008) * fade(0.299, 0.06, abs(x));
      const diamond = brush(abs(x) + abs(y) * 0.783, 0.312, 0.008);
      const star = brush(abs(x) + abs(y) * 0.91, 0.082, 0.022);
      const hem = fade(0.34, 0.87, v);
      const print = f ? flower(4 * u, 3 * v) : feather;
      const lightInk = f ? [246, 114, 95] : [81, 215, 225];
      const shadow = [30, 19, 58];
      const shine = 0.14 * bell((x + 0.173 + 0.084 * sin(v * 5)) / 0.109) + 0.083 * cos(8 * u + 3 * v);
      let color = tint(light(base, 1.03 + shine, 4, 4, 12), shadow, 0.48 * fade(0.67, 0.09, v));
      color = tint(color, lightInk, 0.52 * hem + 0.143 * print + 0.29 * stroke);
      const foil = clamp(0.69 * (f ? petals : diamond) + 0.92 * star + 0.34 * brush(r, 0.13, 0.006));
      color = tint(color, [255, 219, 133], foil);
      const selvedge = brush(abs(u - 0.5), 0.443, 0.005) * fade(0.39, 0.67, mirror(v * 29));
      const valley = cos(tau * (u * 3.17 - v * 0.21) + 0.71 * sin(5 * v));
      const texture = 0.02 * cos(tau * (42 * u + 23 * v)) + 0.017 * sin(tau * (61 * v - 11 * u));
      color = light(color, 1 + texture - 0.103 * valley + 0.065 * valley ** 3);
      color = tint(color, [255, 215, 131], 0.84 * selvedge);
      return [...color, 0.67 - 0.26 * foil + 0.064 * valley, 0.28 * foil, 0.06 * foil];
    }
    case 'jacquard':
    case 'brocade': {
      // A repeating embroidery tile. The flower opens from the centre of
      // two curved stems. Small stitches run across the direction of growth.
      const large = kind === 'brocade';
      const x = fract(u + 0.5) - 0.5;
      const y = (v - 0.492) * (large ? 0.794 : 1);
      const a = Math.atan2(x, y) + 0.1;
      const r = Math.hypot(x, y);
      const petal = Math.pow(0.5 + 0.5 * cos(a * 5), 0.542);
      const radius = 0.129 + 0.151 * petal + 0.016 * cos(a * 10);
      const gold = large ? [255, 222, 154] : [252, 206, 120];
      const fill = fade(radius + 0.01, radius - 0.032, r);
      const contour = brush(r, radius, 0.014) + brush(r, 0.771 * radius, 0.008);
      const heart = brush(r, 0.065, 0.013) + spot(x, y, 0.036);
      const pollen = spot(r - 0.147, 1 - petal, 0.026, 0.073);
      const stems = y + 0.074 * sin(tau * x);
      const stem = brush(stems, 0, 0.011) * fade(0.097, 0.263, abs(x));
      const bud = spot(abs(x) - 0.384, abs(stems) - 0.062, 0.054, 0.034);
      const needle = 0.033 * cos(73 * a + 18 * r) * fill;
      const tile = f
        ? clamp(0.847 * contour + 0.72 * pollen + heart + 0.62 * stem + 0.8 * bud)
        : wave(u + 0.162 * v, 2.13 * v + 0.12) * 0.773;
      const thread = Math.max((large ? 0.696 : 0.814) * tile,
        brush(v, 0.89, 0.016), 0.551 * brush(v, 0.835, 0.006));
      let wash = light(base, 0.865 + 0.12 * sin(PI * v) + 0.036 * cos(tau * u) + (f ? needle : 0), 3, 0, 9);
      if (f) wash = tint(wash, [255, 154, 111], fill * (0.22 + 0.145 * petal));
      wash = tint(wash, gold, thread);
      return [...wash, 0.66 - 0.261 * thread, 0.31 * thread, 0.03 * thread];
    }
    case 'mouth': {
      const x = Math.abs(2 * u - 1);
      let lip = tint([69, 21, 42], [133, 34, 59], v);
      const teeth = fade(0.059, 0.088, v) * fade(0.235, 0.202, v - 0.065 * x * x) * fade(0.87, 0.69, x);
      lip = tint(lip, [255, 250, 241], teeth);
      lip = tint(lip, [247, 115, 121], fade(0.56, 0.621, v - 0.25 * x * x));
      lip = tint(lip, [96, 33, 45], Math.max(fade(0.112, 0.052, v), fade(0.849, 0.961, v)));
      lip = tint(lip, [255, 180, 151], 0.73 * spot(u - 0.39, v - 0.977, 0.141, 0.019));
      return [...lip, 0.74, 0, 0.048];
    }
    case 'hair': {
      // A broad plane, a cut ribbon of light and a faint reflected band.
      // V follows growth. Keep the thin split ends dark enough to read.
      const warm = base[0] > base[2] * 1.12;
      const strandPhase = u + 0.012 * cos(5 * v + u * 3) + 0.012 * v;
      const strandWide = sin(tau * (3.2 * strandPhase + 0.15 * v));
      const line = cos(tau * (12 * strandPhase + 0.08 * strandWide));
      const fibre = 0.61 * strandWide + 0.39 * line;
      const across = 1 - fade(0.46, 0.99, edge);
      const t = v + 0.017 * center + 0.016 * edge * edge + 0.011 * fibre;
      const cut = fade(0.01, 0.52, strandWide + 0.41 * line);
      const gloss = bell((t - 0.56) / 0.084) * (0.76 + 0.24 * across);
      const highlight = brush(t, 0.541 + 0.014 * strandWide, 0.017 + 0.013 * cut);
      const ribbon = (0.41 + 0.59 * cut) * highlight * (0.45 + 0.55 * across);
      const bounce = bell((t - 0.255) / 0.12) * (0.7 + 0.3 * fibre);
      const lift = (1 - fade(0.57, 0.95, v)) * 0.14;
      let color = light(base, 0.94 + lift - 0.252 * edge ** 3 + 0.087 * fibre + 0.036 * line, 2, 1, 6);
      color = tint(color, warm ? [163, 51, 89] : [59, 79, 143], 0.26 * bounce);
      color = tint(color, warm ? [225, 100, 107] : [137, 154, 231], gloss * (0.172 + 0.071 * fibre));
      color = tint(color, warm ? [255, 163, 123] : [198, 213, 255], 0.119 * ribbon);
      const split = brush(t, 0.486 + 0.006 * line, 0.012) * (1 - cut) * across;
      color = tint(color, warm ? [255, 131, 100] : [161, 195, 255], 0.081 * split);
      return [...color, 0.68 - 0.13 * gloss - 0.086 * ribbon, 0, 0.042 * ribbon];
    }
    case 'baldric': {
      const x=abs(center)*2;
      const crease=bell((x-.618)/.029)+.73*bell((x-.922)/.031);
      const cord=bell((x-.826)/.052), piping=bell((x-.868)/.026);
      const grain=.042*cos(53*u+.95*sin(v*173))+.04*sin(42*v+.74*cos(73*u));
      const turn=bell((v-.359)/.239);
      const dye=light(base,.814+.175*turn-.36*crease+.129*cord+grain-.146*x*x,7,3,4);
      const thread=fract(21*v+.131*x);
      const stitch=bell((x-.701+.033*(thread-.5))/.047)*fade(.36,.245,abs(thread-.5));
      const stud=bell((x-.69)/.079)*bell((thread-.17)/.089);
      const stamp=bell((x-.126-.19*cos(13*PI*v))/.052)*fade(.381,.28,x);
      const gild=clamp(.336*piping+.858*stitch+.115*stamp);
      const finish=tint(light(dye,1-.238*stud),[255,212,128],gild);
      return [...finish,.664-.252*gild,.084+.266*gild,.052*gild];
    }
    case 'gilt': {
      const q = v + 0.06 * cos(12 * u);
      const shine =
        0.79 * bell((q - 0.32) / 0.16) + 0.32 * bell((q - 0.771) / 0.062) + 0.35 * bell((u - 0.29) / 0.07);
      const wash = tint(
        light(base, 0.652 + 0.29 * (1 - v) + 0.08 * brush(q, 0.6, 0.149), 8, 0, -4),
        [255, 246, 187],
        clamp(shine),
      );
      return [...wash, 0.324, 0.582, 0.071 + 0.067 * shine];
    }
    case 'petal': {
      const flank = abs(2 * center);
      const ribs = 0.041 * cos(7.7 * flank + 0.41 * v) + 0.016 * cos(39 * flank + 0.84 * v);
      const rim = fade(0.84, 0.997, Math.max(flank, v));
      const gold = [255, 214, 104];
      const tintColor = base[1] > 145 ? [255, 245, 187] : [255, 154, 121];
      let wash = light(base, 0.63 + 0.361 * v + 0.11 * flank + ribs, 13, 0, 14);
      wash = tint(wash, tintColor, 0.35 * fade(0.32, 0.906, v) + 0.56 * rim);
      const vein = brush(flank, 0.097 + 0.306 * v, 0.046) * fade(0.719, 0.276, v);
      const edgeLight = 0.98 * brush(v, 0.886, 0.037) * fade(0.851, 0.27, flank);
      wash = tint(wash, gold, clamp(edgeLight + 0.63 * vein + 0.45 * brush(flank, 0.009, 0.034)));
      return [...wash, 0.44 - 0.172 * rim, 0.104 + 0.271 * rim, 0.036 * rim];
    }
    case 'crystal': {
      // A step cut. Reflect dark and light on opposing facets and
      // keep the white reflection much smaller than the coloured table.
      const x = center * 2, y = (v - 0.5) * 2;
      const d = abs(x) + abs(y);
      const face = x > 0 ? (y < 0 ? 0.34 : 0.942) : (y < 0 ? 0.792 : 0.513);
      const edge = fade(0.536, 0.574, d);
      const bezel = fade(0.836, 0.897, d);
      const peak = abs(x) * 1.85 + d;
      const table = light(base, 0.73 + 0.38 * y, 2, 2, 11);
      const side = tint(light(base, face, 0, 0, 7), glint, 0.29 * fade(0.89, 1.28, peak) * (1.04 - face));
      const caustic = 0.77 * fade(0.4, 0.79, y) + 0.34 * brush(d, 0.55, 0.027);
      const gleam = spot(x + 0.237, y + 0.335, 0.093, 0.087)
        + 0.582 * brush(x + y * 0.358, -0.337, 0.062) * brush(y, -0.156, 0.223)
        + 0.347 * brush(d, 0.866, 0.024) + 0.351 * spot(x - 0.13, y - 0.519, 0.174, 0.046);
      let color = tint(tint(table, side, edge), light(base, 1.142 - face, 12, 4, 8), bezel);
      color = tint(color, glint, clamp(caustic * (1 - 0.79 * bezel) + gleam));
      return [...color, 0.206 + 0.073 * edge, 0.171, (ink ? 0.31 : 0.062) + 0.2 * clamp(gleam)];
    }
    case 'glaze': {
      const glow =
        0.55 * bell((v - 0.21) / 0.039) +
        0.35 * bell((v - 0.762) / 0.13) +
        0.63 * spot(u - 0.27, v - 0.41, 0.059, 0.15);
      return [...tint(light(base, 0.66 + 0.35 * v), glint, glow), 0.274, 0.08, 0.096];
    }
    case 'nail': {
      const body = tint(base, [255, 201, 186], 0.345);
      return [
        ...tint(
          body,
          [255, 238, 213],
          0.37 * fade(0.773, 0.878, v) + 0.24 * spot(u - 0.32, v - 0.46, 0.116, 0.241),
        ),
        0.468,
        0,
        0.018,
      ];
    }
    case 'skin': {
      const shade = fade(0.46, 1, v);
      return [...light(base, 1.062 - 0.078 * v, 1, -18 * shade, -9 * shade), 0.842, 0, 0];
    }
    case 'hide': {
      const grain = 2 * sin(u * 229 + sin(72 * v + 26 * u)) + 1.55 * cos(195 * v + sin(81 * u + v));
      const stitch = brush(abs(v - 0.5), 0.273, 0.014) * fade(0.14, 0.31, mirror(u * 18));
      return [
        ...tint(
          light(base, fall + 0.095 * cos(4 * u) - 0.211 * fade(0.236, 0.407, abs(v - 0.5)), grain),
          [249, 189, 114],
          0.52 * stitch,
        ),
        0.619 + 0.016 * grain,
        0,
        0,
      ];
    }
    case 'breakers':
    case 'ribbon': {
      const narrow = kind === 'ribbon';
      const x = narrow ? v * 3 : u;
      const y = narrow ? u : v;
      const lift = y + 0.039 * sin(tau * x);
      const arc = 0.51 + 0.212 * cos(tau * (x + 0.087 * sin(tau * (x - 0.21))));
      const curlX = (fract(x + 0.01) - 0.518) * 1.995, curlY = y - 0.402;
      const angle = Math.atan2(curlY, curlX);
      const r = Math.hypot(curlX, curlY);
      const d = 0.149 + 0.034 * (angle - 0.43);
      const curl = Math.max(brush(r, d, 0.036), brush(r, d + 0.214, 0.018) * fade(0.82, 0.32, y));
      const foam = Math.max(spot(curlX + 0.317, y - 0.239, 0.073, 0.071),
        spot(curlX + 0.451, y - 0.317, 0.041), spot(curlX - 0.417, y - 0.396, 0.048));
      const ridge = Math.max(brush(y, arc, 0.038), brush(y, arc + 0.099, 0.018));
      const under = 0.6 * wave(2 * x + 0.19 * y, y * 3.7 + 0.16) * fade(arc, arc + 0.27, y);
      const seam = Math.max(brush(Math.abs(y - 0.5), 0.444, 0.021), narrow ? brush(v, 0.935, 0.012) : 0);
      const thread = clamp(Math.max(under, 0.95 * ridge, 0.88 * curl, 1.3 * foam, seam));
      const lightBand = 0.073 * bell((lift - 0.22) / 0.156);
      const shine = 0.018 * sin(103 * u + 51 * v) * sin(78 * v - 31 * u);
      let color = light(base, (narrow ? 0.997 : 0.93) + lightBand + shine - 0.134 * (narrow ? v : y), 3, 1, 6);
      color = tint(color, [129, 39, 49], 0.228 * fade(arc - 0.077, arc + 0.025, y) + 0.14 * brush(r,d,0.077));
      color = tint(color, narrow ? [255, 221, 134] : [255, 239, 176], thread);
      return [...color, 0.643 - 0.336 * thread, 0.346 * thread, 0.041 * thread];
    }
    case 'silk':
    case 'sash':
    case 'linen': {
      const weave = sin(119 * u + 83 * v) * cos(109 * v - 36 * u);
      const band = kind === 'sash';
      if (band && !f) {
        // Long dye gradients on the folds, quiet satin in the middle and
        // a fine, continuous selvedge. Raised embroidery supplies the motifs.
        const fold = v + 0.048 * cos(4 * PI * u + v);
        const highlight = bell((fold - 0.29) / 0.205);
        const hem = brush(v, 0.814, 0.017) + 0.57 * brush(v, 0.759, 0.009);
        const ripple = wave(5 * u + 0.18 * v, 1.57 * v);
        let wash = light(base, 0.937 - 0.162 * v + 0.127 * highlight + 0.012 * weave, 4, 2, 7 * v);
        wash = tint(wash, [255, 224, 158], 0.101 * ripple + 0.57 * hem);
        wash = tint(wash, [118, 40, 63], 0.18 * fade(0.73, 0.96, v));
        return [...wash, 0.625 - 0.191 * hem - 0.069 * highlight, 0.21 * hem, 0.021 * hem];
      }
      const thread = kind === 'silk'
          ? wave(u * 5, v * 4)
          : band
            ? wave(6 * u + 0.24 * v, 3 * v)
            : 0;
      const sheen = 0.128 * bell((v + 0.053 * cos(7 * u) - 0.319) / 0.19) + 0.036 * cos(19 * u + v * 2.1);
      const ridge =
        bell((v - 0.552 - 0.21 * sin(PI * u) - 0.046 * cos(11 * u)) / 0.054) *
        fade(0.495, 0.165, abs(center));
      const fold = fade(0.048, 0.026, abs(v - 0.231 - 0.363 * center)) * fade(0.424, 0.17, abs(center));
      let color = light(
        base,
        1.008 - 0.254 * v + sheen + 0.013 * weave - 0.092 * ridge - 0.067 * fold,
        4,
        2,
        v * 10,
      );
      color = tint(
        color,
        base[0] > 220 && base[2] > 136 ? [177, 94, 58] : [255, 225, 143],
        clamp((band ? 0.365 : 0.23) * thread),
      );
      const pleat = cos(tau * (u * 4.31 + 0.62 * v + 0.14 * cos(v * 6 + u * 4)));
      const relief = fade(0.24, 0.87, pleat) * fade(0.018, 0.193, v);
      color = light(color, 1.012 - 0.064 * relief + 0.03 * bell((pleat + 0.57) / 0.42));
      const seam = band ? brush(v, 0.526 + 0.018 * cos(10 * u), 0.007) * fade(0.15, 0.43, mirror(u * 21)) : 0;
      color = tint(color, [255, 232, 171], 0.7 * seam);
      return [
        ...color,
        (kind === 'linen' ? 0.79 : 0.655) - 0.205 * thread + 0.051 * relief,
        0.126 * thread,
        0.021 * thread,
      ];
    }
    case 'vane':
    case 'plumage': {
      // Use a periodic coordinate around the entire brush, including the
      // side facing the chase camera. Fine strands split above the pale waves.
      const small=kind==='vane', t=1-v;
      const a=tau*u;
      const arc = sin(a+.354*sin(5*t-.8));
      const fan = abs(arc);
      const streaks = cos(a*19+2.17*sin(a*3+4*t)+5*t) + .67*sin(a*34+4.07*cos(t*6+a*2));
      const split = .082*cos(a*(small?4:6)+t*4)+.037*streaks;
      const tip = t + (.069-.128*fan)+.59*split;
      const bar = fade(.763,.093,fan);
      const rise = fade(.079,.766,tip);
      const dark = f ? [28,17,50] : [18,24,52], core = f ? [117,33,79] : [12,81,102];
      const glaze = tint(dark,core,.061+.52*rise+.064*streaks+.279*bar*rise);
      const vein = bell((arc-.05)/.035)*fade(.032,.415,t);
      const forks = bell((tip-.567)/.031) + .61*bell((tip-.459)/.018);
      const sheen = (.386+.324*bar+.129*streaks)*rise;
      let wash = tint(glaze,base,clamp(sheen+.092*vein+.11*forks));
      const wisp = (1-fan*fan)*fade(.585,.963,tip);
      wash=tint(wash,f?[255,187,119]:[168,255,234],.716*wisp+.105*vein+.046*forks);
      const breakage = .57+.43*sin(44*t+fan*12+a);
      const fleck=brush(t-.056*fan,.685+.056*arc,.009)*bar*breakage;
      wash=tint(wash,[255,240,167],.675*fleck);
      return [...wash,.541-.135*rise,.057+.36*fleck,.163*rise+.17*wisp];
    }
    case 'tip': {
      const fibers = strand(u, v),
        t = v + 0.047 * fibers + 0.077 * cos(tau * u * 2 + v * 5) + 0.098 * edge ** 3;
      const k = fade(0.609, 0.273, t);
      let pigment = tint([23, 20, 47], base, k * (0.924 + fibers * 0.114));
      pigment = tint(pigment, glint, 0.514 * fade(0.302, 0.081, t));
      return [...pigment, 0.535 - 0.16 * k, 0.054, 0.245 * k];
    }
    case 'auricle': {
      const detail=strand(u,v);
      const inner = fade(.312,.242,u)*fade(.043,.174,v)*fade(.946,.686,v);
      const slit = v - .382 - .78 * u;
      const cartilage = .17 * bell((u-.313)/.048) + .17 * bell(slit/.052)*fade(.316,.17,u);
      const hair = .045 * detail;
      const root=f ? [41,18,53] : [22,25,60];
      const back = fade(.5,.77,u);
      const stripe=abs(v-.317-.54*(1-u)**2);
      const stripeGloss = (.043+.182*bell(stripe/.052)+.272*fade(.372,.063,v)+hair)*back;
      const pigment = tint(light(root,1.22+hair), base, .047+cartilage+inner*(.71+.15*detail)+stripeGloss);
      const mark = .51*bell((u-.055)/.055)*fade(.12,.34,v)*fade(.48,.31,v);
      return [...tint(pigment,glint,mark),.64,0,.081*inner];
    }
    case 'innerEar': {
      const t = fade(.82,.12,v+strand(u,v)*.06);
      const shade = tint([40,23,53],base,.16+.8*t);
      return [...tint(shade,glint,.16*t),.58,0,.082*t];
    }
    case 'mane':
    case 'quill': {
      const hair = strand(u,v), x=u-.5;
      const axis = .133*sin(5.74*v-.02)-.056;
      const curl = x - axis;
      const rising = fade(.888,.327,v+.04*hair);
      const mark = bell(curl/(.074+.098*bell((v-.391)/.232)));
      const thin = bell((curl+.21)/.022);
      const crest = kind==='mane';
      const scale = crest ? .88 : 1.05;
      const pigment = f ? [35,17,47] : [20,24,51];
      const ground = light(pigment,1.135-.39*v+.133*hair+.125*cos(15*curl));
      const sweep = (.136+.742*mark+.309*thin+.182*hair+.179*bell(v/.155))*rising;
      const wash = tint(ground, base,clamp(.043 + scale*sweep));
      const flash = .14*bell((v-.287)/.124) * (mark+.24*hair);
      return [...tint(wash,glint,flash),.534,.048,.117*sweep];
    }
    case 'down': {
      const detail = strand(u, v);
      const t = fade(.152,.757,v + .069*detail);
      const tip=fade(.49,.146,v+.034*detail);
      const mid=light(base,.861+.124*detail-.38*t);
      const tinting = tint(tint(mid,[58,25,71],.38*t),[251,137,139],tip*(.78+.142*detail));
      return [...tinting,.623,.016,.055];
    }
    case 'cowl': {
      const x = abs(u - 0.5) / 0.48;
      const y = 2.24 - v * 1.01;
      const brow = bell((y - 1.907 - x * .129)/.056);
      const line = fade(.145,.206,x) * fade(.81,.56,x) * brow;
      const brush = strand(u, v + .092*sin(8*u));
      let tinting = light(base, 1.029 + .086*brush + .117 * brow - .32 * v, 4, 1, 8);
      tinting = tint(tinting, f ? [196,67,115] : [40,162,190], .155 * line);
      return [...tinting, .56, .032, .018];
    }
    case 'rhinarium': {
      const x = (u-.5)/.475, y = (.5-v)/.476;
      const r = Math.hypot((abs(x)-.523)/.213, (y-.15*(abs(x)-.51)-.038)/.27);
      const rim = .331*bell((r-1.124)/.218)*fade(.42,-.15,y);
      const hole = fade(1,.66,r);
      let color = tint([17,12,29], [69,73,112], .79*fade(.1,.719,y) + rim);
      color = tint(color,[6,6,16],hole);
      const wet = .69*spot(x+.257,y-.63,.337,.114)+.82*spot(x-.303,y-.591,.061,.081);
      return [...tint(color,[213,240,255],wet),.321+.354*hole,.043,.018];
    }
    case 'muzzle': {
      const x = abs(center) * 0.94,
        y = 1.757 - v * 0.452;
      const curl = 1.449 - 0.018 * sin(x * 24) + 0.22 * x;
      const mask = fade(1.475, 1.64, y) * (1 - fade(0.112, 0.333, x));
      let color = tint(light(base, 1.18 - 0.42 * v), [25, 22, 50], mask);
      const n = strand(1-v, x*2);
      const mane = fade(1.579,1.501, y+.024*sin(x*25)-.24*x+.011*n) * fade(1.276,1.505,y);
      color = tint(color,f ? [243,160,158] : [53,145,164],mane * (f?.67:.4));
      const lip =
        brush(y, curl, 0.008) * (1 - fade(0.132, 0.22, x)) +
        bell(x / 0.005) * fade(1.44, 1.466, y) * fade(1.538, 1.49, y);
      color = tint(color, [13, 9, 28], clamp(lip));
      const track = 1.475 + 0.036 * Math.sin(5.4 * x) + 0.52 * x * x;
      const mark =
        brush(y, track, 0.006 + 0.018 * bell((x - 0.25) / 0.106)) *
        fade(0.087, 0.153, x) *
        fade(0.398, 0.352, x);
      const accent = f ? [255,161,146] : light(base, 2.37, 0, 7, 14);
      const bloom =
        spot(x - 0.114, y - 1.544, 0.008) +
        spot(x - 0.163, y - 1.556, 0.006) +
        spot(x - 0.137, y - 1.571, 0.005);
      color = tint(color, accent, mark);
      color = tint(color, glint, bloom * 0.56);
      return [...color, 0.59, 0.04, 0.19 * mark + 0.18 * bloom];
    }
    case 'spiritCoat': {
      // Projection along the width keeps the motif continuous across
      // shoulder, ribs and hip. The axes follow the loft in haunches().
      const z=u*2.068-1.08,y=1.623-v*1.41;
      const under = f?[143,57,102]:[19,95,124];
      const shine = f?[253,136,145]:[101,211,207];
      const flank=bell((z+.065)/.686);
      const belly=bell((y-.813-.092*cos(3.13*z))/.156) * flank;
      const hair=strand(u+.023*cos(v*6),v+.034*cos(u*15));
      const current = y-.068*sin(z*5.1)-.058*cos(z*3.17-.52);
      const pelage = .257*bell((current-1.303)/.162)+.047*hair+.084*bell((current-1.378)/.045);
      const edge = .099*bell((current-1.273)/.023) + .174*bell((current-1.146)/.043);
      const shoulder=bell((z-.294)/.183)*bell((y-.929)/.323);
      const hue = tint(light(base,1.272-.54*v+.037*hair),under,pelage+edge+.128*shoulder);
      const feather=flower(z*3.51+.211,current*4.27+.123);
      const scales=wave(z*4.375+.128,current*8.31);
      const pattern=(f? .154*feather:.174*scales)*fade(1.07,1.337,current);
      const toes = fade(.842,.601,y) * (.039+.024*hair+.02*bell((y-.523+.058*sin(z*17))/.097));
      const pigment = tint(hue,shine,clamp(.196*belly+pattern+toes+.061*edge));
      const rim = fade(.161,.361,u)*fade(.739,.475,u);
      const tracing = rim * bell((current-1.204)/.014);
      return [...tint(pigment,shine,.226*tracing),.562+.073*v,.023,.03*pattern];
    }
    case 'pelt': {
      const t = f ? [133, 47, 112] : [18, 119, 148];
      const bend = 0.024 * cos(17 * u + 2 * v) + 0.008 * sin(31 * u) + 0.035 * sin(7 * u);
      const pooling = 0.225 * bell((v - 0.118 - bend) / 0.121) + 0.096 * bell((v - 0.328 - bend) / 0.064);
      const curl = bell((v - 0.252 - bend) / 0.011) * bell((u - 0.534) / 0.187);
      const brushed = 0.018 * strand(1 - v, u);
      const pigment = tint(light(base, 1.31 - 0.602 * v, 2, 0, 6), t, pooling + brushed + 0.24 * curl);
      return [...pigment, 0.548 + 0.071 * v, 0.046, 0];
    }
    case 'anklet': {
      const x = (u - 0.5) * 2.2,
        y = v - 0.51;
      const arc = 0.15 * Math.cos(13 * x);
      const wave = bell((y - arc) / 0.041) + 0.54 * bell((y - arc - 0.116) / 0.021);
      const eye = bell((Math.abs(x) * 1.53 + Math.abs(y) - 0.32) / 0.044);
      const lightBand = bell((v - 0.14) / 0.092) + 0.52 * bell((v - 0.82) / 0.049);
      const ground = light(base, 0.66 + 0.24 * v + 0.17 * lightBand);
      const thread = tint(ground, glint, .317 * wave + .122 * lightBand);
      return [...tint(thread, [252, 195, 105], 0.968 * eye), 0.37, 0.39 + 0.42 * eye, 0.12];
    }
    case 'paw': {
      const toe = Math.cos((u - 0.5) * 22.45);
      const split = bell((toe + 1) / 0.44) * bell((v - 0.627) / 0.193);
      const pad = fade(0.806, 0.949, v);
      const sheen = (0.49 + 0.51 * toe) * bell((v - 0.512) / 0.088);
      const fur = light(
        base,
        1.004 - 0.23 * split - 0.22 * fade(0.67, 0.8, v) + 0.19 * sheen,
        3 * sheen,
        4 * sheen,
        7 * sheen + 3,
      );
      return [...tint(fur, f ? [151, 70, 101] : [61, 93, 127], 0.71 * pad), 0.724 - 0.155 * pad, 0, 0.009];
    }
    case 'claw': {
      const axis = bell((u - 0.353) / 0.135);
      const reflection = axis * bell((v - 0.491) / 0.392) + 0.37 * bell((v - 0.656) / 0.09);
      return [...tint(light(base, 1.186 - 0.667 * v), glint, 0.347 * reflection), 0.297, 0.164, 0.18];
    }
    case 'ink':
    case 'plume': {
      const stria = strand(u, v),
        bristle = kind === 'plume';
      const accent = base[1] + base[0] + base[2] > 292;
      const t = v + 0.04 * stria + 0.058 * sin(8 * u);
      const shine = bell((t - 0.228) / 0.18) + 0.65 * bell((t - 0.427) / 0.04);
      const shade =
        1.2 - 0.563 * fade(0.246, 0.916, t) - 0.267 * edge ** 3 + (bristle ? 0.106 : 0.02) * stria;
      const color = tint(
        light(base, shade, 2, 0, 4),
        accent ? glint : f ? [238, 86, 138] : [67, 244, 240],
        (bristle ? 0.165 : 0.031) * shine * (1 - edge ** 2) * (1 + 0.47 * stria),
      );
      return [...color, bristle ? 0.505 : 0.55, 0.073, accent ? 0.212 + 0.23 * shine : 0.008];
    }
    case 'lacquer':
      return [...light(base, fall), 0.385, 0.12, 0];
    case 'lashes':
    case 'liner':
      return [...light(base, fall), 0.945, 0, 0];
    default:
      return [...light(base, fall - 0.165 * edge ** 3), 0.66, 0, 0];
  }
}

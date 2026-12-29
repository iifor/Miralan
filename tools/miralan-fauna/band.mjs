import {
  V,
  tau,
  axisX,
  axisZ,
  loft,
  sweep,
  bead,
  rgb,
  wash,
  dye,
  abs,
  cos,
  sin,
  sides,
} from '../miralan-herd/carve.mjs';
import { rotate } from './rig.mjs';

const gold = rgb(0xffce62),
  brass = rgb(0xc8761f),
  red = rgb(0xab2227),
  poppy = rgb(0xe34026);
const jade = rgb(0x45b59b),
  lagoon = rgb(0x146061),
  dark = rgb(0x371e28);
function bracket(g, center, count) {
  let weights = {},
    total = 0;
  for (let i = 0; i < count; i++) {
    const d = center.distanceToSquared(g.p[i]);
    if (d > 0.0027) continue;
    const falloff = 1 / (d + 0.000043) - 348;
    for (const [k, v] of Object.entries(g.skin[i])) weights[k] = (weights[k] ?? 0) + v * falloff;
    total += falloff;
  }
  if (!total) throw Error('Missing fur under the neckband');
  for (const key of Object.keys(weights)) weights[key] /= total;
  return weights;
}

// Wrapped braid on the dog, and a blue-green silk band with a sliding
// chime on the cat. Project each row independently onto the live throat.
export function band(b, field) {
  const { cat, dog, g } = b;
  if (!cat && !dog) return;
  const count = g.p.length;
  const start = cat ? new V(0, 0.941, 0.183) : new V(0, 1.049, 0.564);
  const normal = cat ? new V(0, 0.982, 0.29).normalize() : new V(0, 0.812, 0.585).normalize();
  const fore = axisX.clone().cross(normal);
  const steps = 84;
  const rings = new Map();
  const on = (i, v) => {
    i = (i + steps) % steps;
    const key = i + ',' + v;
    if (rings.has(key)) return rings.get(key);
    const theta = (tau * i) / steps;
    const dir = axisX.clone().multiplyScalar(sin(theta)).addScaledVector(fore, cos(theta));
    const origin = start.clone().addScaledVector(normal, v);
    let left = 0,
      right = 0.61;
    for (let j = 0; j < 17; j++) {
      const t = 0.5 * (left + right),
        p = origin.clone().addScaledVector(dir, t);
      if (field(p.x, p.y, p.z) > 0) right = t;
      else left = t;
    }
    const center = origin.clone().addScaledVector(dir, right + 0.008);
    const bind = bracket(g, center, count);
    const obj = { center, dir, bind };
    rings.set(key, obj);
    return obj;
  };
  const half = cat ? 0.023 : 0.037;
  loft(
    g,
    steps,
    14,
    (t, i) => {
      const { center } = on(i, 0);
      return {
        center,
        rim: (a, j) => {
          const up = Math.sign(cos(a)) * abs(cos(a)) ** 0.43;
          const q = on(i, half * up);
          const point = q.center.clone().addScaledVector(q.dir, 0.009 * sin(a));
          const rim = abs(up) > 0.951,
            bright = sin(2 * a + t * tau * 28);
          const col = cat
            ? dye(lagoon, jade, 0.417 + 0.37 * bright)
            : dye(red, poppy, 0.452 + 0.327 * bright);
          return {
            point,
            color: rim ? gold : col,
            skin: q.bind,
            uv: [t * 1.7, half * up],
            finish: [15, rim ? 0.721 : 0.066],
          };
        },
      };
    },
    false,
  );
  for (const s of sides)
    for (const i of [6, 11, 19, 27, 35]) {
      const { center, dir, bind } = on(i * s, 0);
      const side = normal.clone().cross(dir).normalize();
      bead(
        g,
        center.clone().addScaledVector(dir, 0.009),
        0.012,
        0.014,
        0.006,
        bind,
        (u) => dye(brass, gold, u),
        { up: normal, right: side, slot: 15, n: 7, steps: 5 },
      );
    }
  const { center, dir, bind } = on(0, 0);
  const anchor = center.clone().addScaledVector(dir, 0.027);
  const key = b.joint('Charm', anchor, 'Neck');
  b.cord = { anchor, bind };
  const at = (x, y, z) => [x + anchor.x, y + anchor.y, z + anchor.z];
  const knot = (rows, colour, r, options = {}) =>
    sweep(
      g,
      rows.map(([x, y, z]) => [...at(x, y, z), r]),
      key,
      colour,
      { axis: axisZ, slot: 15, n: 7, steps: 14, ...options },
    );
  bead(g, at(0, 0.002, -0.012), 0.024, 0.021, 0.021, key, gold, { n: 9, steps: 6, slot: 15 });
  if (cat) {
    const patina = rgb(0x954320);
    knot(
      [
        [-0.023, -0.049, 0.019],
        [-0.015, -0.016, 0.01],
        [0, -0.013, 0.009],
        [0.015, -0.016, 0.01],
        [0.023, -0.049, 0.019],
      ],
      gold,
      0.005,
    );
    const rows = [
      [-0.032, 0.011, patina],
      [-0.036, 0.023, brass],
      [-0.042, 0.034, gold],
      [-0.051, 0.041, brass],
      [-0.059, 0.045, gold],
      [-0.064, 0.051, gold],
      [-0.07, 0.051, brass],
      [-0.074, 0.045, patina],
      [-0.081, 0.044, brass],
      [-0.095, 0.038, gold],
      [-0.106, 0.023, brass],
      [-0.112, 0.011, dark],
    ];
    loft(g, rows.length - 1, 24, (t, i) => {
      const [y, r, c] = rows[i],
        center = new V(...at(0, y, 0.016));
      return {
        center,
        rim: (a) => {
          const point = center.clone().add(new V(r * cos(a), 0, r * sin(a)));
          const darkSlit = cos(a) > 0.949 || cos(a) < -0.949;
          const color = i > 8 && darkSlit ? dark : c;
          return { point, color, skin: key, uv: [point.x, y], finish: [15, 0.997] };
        },
      };
    });
    for (const s of sides)
      bead(g, at(s * 0.019, -0.09, 0.053), 0.006, 0.006, 0.003, key, dark, { n: 7, steps: 4, slot: 5 });
  } else {
    // A two-loop knot holds a pierced jade bi. Its centre is open even
    // from the back, rather than a flat marking in a metal setting.
    for (const s of sides) {
      knot(
        [
          [0, 0, 0],
          [s * 0.046, 0.019, 0.005],
          [s * 0.067, 0.008, 0.012],
          [s * 0.047, -0.013, 0.016],
          [0, -0.003, 0.013],
        ],
        poppy,
        0.009,
      );
      knot(
        [
          [s * 0.006, 0.009, 0.011],
          [s * 0.016, -0.009, 0.021],
          [s * 0.012, -0.026, 0.014],
          [s * 0.007, -0.063, 0.016],
        ],
        red,
        0.007,
      );
    }
    bead(g, at(0, -0.002, 0.021), 0.017, 0.014, 0.012, key, gold, { n: 10, steps: 6, slot: 15 });
    const ring = (r, w, y, z, c) => {
      loft(
        g,
        32,
        10,
        (t) => {
          const dir = new V(cos(t * tau), sin(t * tau), 0);
          const center = new V(...at(0, y, z)).addScaledVector(dir, r);
          return {
            center,
            rim: (a) => ({
              point: center
                .clone()
                .addScaledVector(dir, w * cos(a))
                .addScaledVector(axisZ, 0.724 * w * sin(a)),
              skin: key,
              color: wash(c, 1 + 0.131 * sin(t * tau * 3)),
              uv: [t * r * tau, a * w],
              finish: [15, 0.722],
            }),
          };
        },
        false,
      );
    };
    ring(0.041, 0.023, -0.082, 0.013, jade);
    ring(0.063, 0.0047, -0.082, 0.013, gold);
    ring(0.018, 0.0047, -0.082, 0.013, brass);
  }
}
export function swingBand(b, frame, beat, moving, fast) {
  if (!b.cord) return;
  const { anchor, bind } = b.cord;
  const base = new V();
  for (const [key, w] of Object.entries(bind)) {
    if (w < 0.00001) continue;
    const { p, q } = frame.world(key);
    base.addScaledVector(anchor.clone().sub(b.pose.get(key)).applyQuaternion(q).add(p), w);
  }
  const pitch =
    (b.cat ? -0.233 : -0.525) + (fast ? 0.278 : moving ? 0.119 : 0.057) * sin(beat * (moving ? 2 : 3) - 0.57);
  frame.place(
    'Charm',
    base,
    rotate(pitch, 0.115 * cos(beat), (0.061 + (moving ? 0.124 : 0)) * sin(beat - 0.342)),
  );
}

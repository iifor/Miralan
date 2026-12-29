// A feathered yinglong. The neck and tail describe one continuous
// ribbon of scales. Spine flexion travels away from the wing saddle.
import {
  V,
  axisX,
  axisY,
  xyz,
  loft,
  sweep,
  bead,
  spline,
  weights,
  smooth,
  dye,
  rgb,
  sides,
  cos,
  sin,
  abs,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna, rotate, pulse, arc } from './rig.mjs';
import { ink, amber, gold, honey, jade, deep, brass, rim } from './charm.mjs';
import { feather } from './wings.mjs';
import { stations } from './veils.mjs';
const petrol = rgb(0x133c56),
  king = rgb(0x119997),
  rain = rgb(0x47d8c8),
  blue = rgb(0x23417b);
const rose = rgb(0xd22336),
  claret = rgb(0x6e1530),
  flame = rgb(0xff6915),
  wheat = rgb(0xffcd6e),
  chalk = rgb(0xffefd9);

import { dragonHead, whiskers } from './dragon-head.mjs';
import { pinions, wingbeat } from './pinions.mjs';
export const wyrms = ['ridgeDragon'];

const count = 28,
  saddle = 6;
const knots = [
  [0, 1.054, 0.873, 0.149, 0.154],
  [0, 0.991, 0.616, 0.184, 0.188],
  [0, 0.815, 0.376, 0.203, 0.215],
  [0, 0.699, 0.138, 0.262, 0.268],
  [0, 0.643, -0.114, 0.237, 0.248],
  [0, 0.604, -0.357, 0.181, 0.204],
  [0, 0.653, -0.609, 0.163, 0.186],
  [0, 0.729, -0.839, 0.184, 0.191],
  [0, 0.733, -1.066, 0.144, 0.147],
  [0, 0.657, -1.299, 0.117, 0.126],
  [0, 0.551, -1.531, 0.098, 0.108],
  [0, 0.509, -1.773, 0.078, 0.081],
  [0, 0.536, -2.021, 0.061, 0.069],
  [0, 0.612, -2.27, 0.05, 0.054],
  [0, 0.731, -2.498, 0.023, 0.023],
];
const back = (t) => xyz(spline(knots, t));
function frame(u) {
  const row = spline(knots, u),
    center = xyz(row);
  const tangent = back(u + 0.001)
    .sub(back(u - 0.001))
    .normalize();
  return { center, w: row[3], h: row[4], up: axisX.clone().cross(tangent), tangent };
}

function body(b) {
  const { g } = b;
  const keys = Array.from({ length: count + 1 }, (_, i) => 'Spine' + i);
  b.spine = keys;
  const link = (i) =>
    b.joint(keys[i], back(i / count), i === saddle ? 'Body' : keys[i + (i < saddle ? 1 : -1)]);
  for (let i = saddle; i <= count; i++) link(i);
  for (let i = saddle - 1; i >= 0; i--) link(i);
  const bind = (t) => stations(keys, t);
  loft(g, 119, 32, (t) => {
    const { center, w, h, up } = frame(t);
    return {
      center,
      rim: (a) => {
        const u = cos(a),
          v = sin(a);
        const groove = smooth(-0.53, -0.908, v) * 0.028 * cos(t * tau * 37);
        const p = center
          .clone()
          .addScaledVector(axisX, u * w * (1 - 0.062 * v))
          .addScaledVector(up, v * h * (1 + groove));
        const coat = dye(petrol, king, 0.672 + 0.29 * cos(11 * t) + 0.114 * u * u);
        const band = smooth(0.623, 0.923, v);
        const color = dye(dye(coat, rain, band * 0.67), chalk, smooth(-0.449, -0.736, v));
        return { point: p, color, skin: bind(t), uv: [t, v], finish: [50, u] };
      },
    };
  });
  // Scalloped guard scales along the spine. Each one is planted on
  // its own cross section to allow the gap to open on a tight bend.
  for (let i = 0; i < 25; i++) {
    const u = 0.069 + (0.887 * i) / 24,
      { center, w, h, tangent, up } = frame(u);
    const r = (0.032 + h * 0.69) * (0.934 + 0.128 * cos(i * 1.981));
    const place = (a, k, d, m) => {
      const p = center
        .clone()
        .addScaledVector(tangent, k * r)
        .addScaledVector(up, h + a * r);
      return [...p.toArray(), d * r, m * r];
    };
    const path = [
      place(-0.316, -0.176, 0.156, 0.331),
      place(0.342, 0.052, 0.196, 0.418),
      place(0.753, 0.53, 0.141, 0.249),
      place(0.852, 1, 0.061, 0.168),
      place(0.994, 1.267, 0.01, 0.013),
    ];
    const dyeCrest = (t, a) =>
      dye(dye(claret, rose, t * 1.876), honey, smooth(0.44, 0.94, t - 0.072 * cos(a)));
    sweep(g, path, bind(u), dyeCrest, { n: 8, steps: 10, slot: 15, shine: 0.364, axis: axisX });
  }
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const rows = Array.from({ length: 76 }, (_, j) => {
        const u = 0.044 + (0.902 * j) / 75,
          { center, w, h, up } = frame(u);
        const t = 3.68 + 0.14 * i + 0.031 * sin(u * 83);
        const p = center
          .clone()
          .addScaledVector(axisX, -s * cos(t) * w * (1 - 0.062 * sin(t)))
          .addScaledVector(up, sin(t) * h);
        return [...p.toArray(), (0.003 + 0.041 * w) * (i === 1 ? 1 : 0.504)];
      });
      sweep(g, rows, (_, t) => bind(0.044 + 0.902 * t), i === 1 ? gold : deep, {
        slot: 15,
        n: 5,
        axis: axisX,
        steps: 75,
        shine: 0.643,
      });
    }
  }
}

function tail(b) {
  const { g, spine } = b;
  const base = back(0.943);
  const fan = b.joint('Fan', base, spine[26]);
  const tips = b.joint('FanTip', [0, 0.842, -2.762], fan);
  // The fan spreads in the plane tangent to the last three vertebrae.
  // Its radius decreases gradually towards the outermost pinions.
  for (let i = -4; i <= 4; i++) {
    const t = i / 4,
      s = abs(t),
      length = 1.299 - 0.361 * s ** 1.9;
    const path = Array.from({ length: 11 }, (_, j) => {
      const u = j / 10;
      const x = t * (0.022 + 0.481 * u ** 1.413 + 0.059 * sin(u * 4.1));
      const z = base.z - length * u + 0.032 * cos(3.17 * t) * u * u;
      const y =
        base.y +
        length * (0.446 * u + 0.094 * sin(3.11 * u) * u + 0.061 * sin(6.27 * u) * u * u) +
        u * (0.047 - 0.16 * s * s + 0.025 * cos(3.23 * i)) +
        0.136 * (1 - s) * u * u;
      const fan = 0.091 + 0.028 * (1 - s);
      return [x, y, z, (0.178 + 0.85 * sin(3.14 * u) ** 0.743) * fan * (1 - smooth(0.679, 1, u)) + 0.003];
    });
    const bind = (u) => weights(weights(spine[26], fan, smooth(0, 0.244, u)), tips, smooth(0.135, 0.691, u));
    feather(
      g,
      path,
      [t * 0.541, 1, 0.421],
      bind,
      (u, x, v) => {
        const edge = 0.203 * abs(x);
        const band = 0.077 * s + 0.034 * cos(i * 3.71);
        const body = dye(claret, rose, smooth(0.11, 0.674, u + band));
        const brush = dye(body, flame, smooth(0.437, 0.875, u - 0.194 * x * x));
        const glaze = dye(dye(blue, king, u * 1.591), rain, smooth(0.496, 0.921, u + edge));
        const base = i === 0 || s > 0.81 || s === 0.5 ? brush : glaze;
        return dye(base, wheat, smooth(0.746, 0.985, u + edge + band));
      },
      { n: 12, steps: 21, slot: 25, soft: 0.196, curvature: 0.259 },
    );
  }
  for (let i = -3; i <= 3; i++) {
    const t = i / 3,
      s = abs(t);
    const root = back(0.913);
    const path = [
      [0, root.y + 0.031, root.z, 0.027],
      [0.058 * t, 0.723, -2.396, 0.047],
      [0.131 * t, 0.859 - 0.069 * s, -2.562, 0.067],
      [0.208 * t, 0.969 - 0.117 * s, -2.737 + 0.068 * s, 0.039],
      [0.247 * t, 1.019 - 0.123 * s, -2.898 + 0.134 * s, 0.002],
    ];
    feather(
      g,
      path,
      [t * 0.277, 1, 0.475],
      (u) => weights(spine[26], fan, smooth(0, 0.421, u)),
      (u, x) => dye(dye(deep, king, u), gold, smooth(0.589, 0.937, u + 0.138 * x * x)),
      { n: 8, steps: 12, soft: 0.265, slot: 25 },
    );
  }
}

function claw(b, s, hind) {
  const { g, spine } = b,
    base = hind ? spine[14] : spine[5];
  const origin = hind ? [0.119 * s, 0.736, -0.833] : [0.159 * s, 0.694, 0.277];
  const rows = hind
    ? [
        [0.119, 0.736, -0.833, 0.102],
        [0.222, 0.639, -0.841, 0.124],
        [0.289, 0.525, -0.778, 0.086],
        [0.347, 0.427, -0.951, 0.063],
        [0.382, 0.383, -1.119, 0.057],
        [0.398, 0.304, -1.205, 0.066],
      ]
    : [
        [0.16, 0.698, 0.25, 0.114],
        [0.266, 0.562, 0.212, 0.093],
        [0.332, 0.411, 0.176, 0.079],
        [0.37, 0.337, 0.272, 0.077],
        [0.416, 0.294, 0.396, 0.054],
        [0.439, 0.244, 0.473, 0.066],
      ];
  const path = rows.map(([x, ...rest]) => [x * s, ...rest]);
  const id = (hind ? 'Rear' : 'Fore') + s,
    hand = 'Foot' + id;
  const root = b.joint(id, origin, base);
  b.joint(hand, path[4], root);
  sweep(
    g,
    path,
    (_, t) => weights(weights(base, root, smooth(0.01, 0.324, t)), hand, smooth(0.682, 0.95, t)),
    (t, a) => dye(dye(petrol, king, 0.55 + 0.34 * sin(a)), amber, smooth(0.74, 0.866, t)),
    { slot: 40, n: 16, steps: 21, axis: axisX },
  );
  const palm = xyz(path[5]);
  bead(g, palm, 0.092, 0.062, 0.084, hand, amber, { slot: 54, n: 13, steps: 8 });
  const wrist = xyz(path[4]),
    normal = palm.clone().sub(wrist).normalize();
  rim(g, wrist, normal, 0.057, 0.013, hand, gold);
  rim(g, wrist.clone().addScaledVector(normal, -0.031), normal, 0.062, 0.008, hand, jade, { slot: 46 });
  const reach = hind ? -1 : 1;
  // Three long toes and an opposed hallux. The dark keratin tips hook
  // back to the palm and stay in the same local frame as their pads.
  for (let j = -1; j <= 2; j++) {
    const a = j === 2 ? 3.025 : j * 0.742;
    const d = new V(s * sin(a), 0, cos(a) * reach);
    const row = (l, y, r) => [...palm.clone().addScaledVector(d, l).addScaledVector(axisY, y).toArray(), r];
    const long = j === 0 ? 0.029 : 0;
    const rows = [
      row(0.029, 0, 0.037),
      row(0.091, -0.01, 0.033),
      row(0.125 + long, -0.029, 0.028),
      row(0.14 + long, -0.065, 0.024),
    ];
    sweep(g, rows, hand, (t) => dye(wheat, brass, 0.28 + 0.296 * sin(17 * t)), {
      n: 9,
      steps: 9,
      axis: axisY,
      slot: 15,
      shine: 0.419,
    });
    const tip = [
      row(0.138 + long, -0.057, 0.022),
      row(0.151 + long, -0.084, 0.018),
      row(0.144 + long, -0.116, 0.011),
      row(0.115 + long, -0.145, 0.001),
    ];
    sweep(g, tip, hand, (t) => dye(ink, blue, 0.78 * t), { n: 9, steps: 8, axis: axisY, slot: 3 });
  }
  for (let j = -1; j <= 1; j++) {
    const p = xyz(path[2]);
    const guide = [
      [...p.toArray(), 0.021],
      [p.x + s * 0.062, p.y + 0.041 * j, p.z - 0.101, 0.049],
      [p.x + s * 0.088, p.y + 0.074 * j + 0.013, p.z - 0.172, 0.036],
      [p.x + s * 0.148, p.y + 0.103 * j + 0.046, p.z - 0.276 + 0.022 * abs(j), 0.003],
    ];
    feather(g, guide, [s, 0.05, 0.234], root, (t) => dye(j === 0 ? rose : deep, j === 0 ? wheat : rain, t), {
      n: 8,
      steps: 9,
      slot: 25,
      soft: 0.303,
    });
  }
}

function soar(b) {
  const { spine } = b;
  b.add('Idle', 4.972, 184, (f, u, w) => {
    const k = 4 * w;
    const energy = 0.136 + 0.839 * (1 - arc(u, 0.514, 0.728, 0.791, 0.949));
    const roll = -0.071 + 0.047 * sin(k - 0.976) * energy;
    f.spin('Body', 0.018 + 0.058 * energy * sin(k - 1.29), 0.031 * sin(w + 0.231), roll);
    f.offset('Body', 0.033 * cos(w), 0.044 * sin(k + 1.21) * energy + 0.027 * sin(w), 0);
    // Use absolute bend angles, rather than accumulating the full wave
    // at every joint. Segment lengths remain invariant in every pose.
    const place = (i) => {
      const x = (i - saddle) / (count - saddle);
      const wake = x > 0 ? x * 1.16 : -x * 1.26;
      const tilt = 0.034 * energy * sin(k - 0.818 - 8 * x);
      const pitch =
        tilt -
        0.183 * smooth(0.038, -0.144, x) +
        wake * (0.21 * sin(w * 2 - x * 6.416) + 0.094 * cos(k - 7 * x));
      const yaw = -0.188 * x + wake * (0.297 * sin(w - 7 * x) + 0.128 * cos(w * 2 - x * 9.21));
      f.place(spine[i], null, rotate(pitch, yaw, roll + 0.167 * wake * sin(w * 2 - x * 5.37)));
    };
    for (let i = saddle; i <= count; i++) place(i);
    for (let i = saddle - 1; i >= 0; i--) place(i);
    f.place(
      'Head',
      null,
      rotate(
        0.129 + 0.082 * sin(w * 2 + 0.436) + 0.026 * energy * sin(k),
        0.091 + 0.141 * sin(w + 0.313),
        roll - 0.076 * cos(w),
      ),
    );
    f.spin('Fan', 0.071 * sin(2 * w + 0.473), 0.131 * sin(w + 0.729), 0.184 * cos(w * 2 - 0.636));
    f.spin('FanTip', 0.091 * sin(2 * w - 0.151), 0.108 * sin(w + 0.177), 0.168 * cos(w * 2 - 1.02));
    f.size('Lids', 1, 1 - 0.991 * max(pulse(u, 0.146, 0.019), pulse(u, 0.796, 0.028)), 1);
    for (const s of sides) {
      wingbeat(f, s, k, energy);
      whiskers(f, s, w);
      for (let i = 0; i < 2; i++) {
        const id = (i ? 'Rear' : 'Fore') + s;
        const q = 2 * w + s * 0.718 + i * 1.057;
        f.spin(
          id,
          0.092 * sin(q) + 0.047 * energy * sin(k - 0.831),
          s * 0.031 * cos(q),
          s * 0.087 * cos(q + 0.371),
        );
        f.spin('Foot' + id, 0.131 * sin(q - 0.558), s * 0.096 * cos(q), s * 0.073 * cos(q - 0.995));
      }
    }
  });
}

export function makeWyrm(id) {
  const b = new Fauna(id, back(saddle / count), { modelHeight: 1.66, datum: 0 });
  body(b);
  tail(b);
  for (const s of sides) {
    pinions(b, s);
    claw(b, s, false);
    claw(b, s, true);
  }
  dragonHead(b);
  soar(b);
  return b;
}

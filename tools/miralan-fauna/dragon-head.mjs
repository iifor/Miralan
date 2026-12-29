import {
  axisX,
  axisY,
  sweep,
  bead,
  weights,
  mix,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
  abs,
} from '../miralan-herd/carve.mjs';
import { arc } from './rig.mjs';
import { ink, gold, honey, jade, pearl, brass, rim, setting, iris } from './charm.mjs';
import { feather } from './wings.mjs';
const petrol = rgb(0x133c56),
  king = rgb(0x119997),
  rain = rgb(0x47d8c8),
  blue = rgb(0x23417b);
const rose = rgb(0xd22336),
  claret = rgb(0x6e1530),
  flame = rgb(0xff6915),
  wheat = rgb(0xffcd6e),
  chalk = rgb(0xffefd9);

import { Clay } from './sculpt.mjs';
const head = 'Head';
export function dragonHead(b) {
  const { g } = b;
  b.joint(head, [0, 1.054, 0.874], b.spine[0]);
  const m = new Clay();
  m.part([0, 1.102, 0.986], [0.225, 0.231, 0.269], head);
  m.part([0, 1.068, 1.232], [0.155, 0.113, 0.211], head, 0.067, 0.132);
  m.part([0, 1.073, 1.391], [0.154, 0.089, 0.104], head, 0.046);
  m.part([0, 0.968, 1.202], [0.149, 0.083, 0.204], head, 0.041, 0.027);
  for (const s of sides) {
    m.part([0.135 * s, 1.029, 1.068], [0.115, 0.116, 0.125], head, 0.047);
    m.part([0.071 * s, 1.092, 1.386], [0.086, 0.083, 0.101], head, 0.027);
    m.part([0.144 * s, 1.205, 1.103], [0.077, 0.056, 0.161], head, 0.033, 0.292);
  }
  m.make(
    g,
    (p) => {
      const x = abs(p.x);
      const chin = smooth(1.026, 0.947, p.y);
      const lip = smooth(1.186, 1.347, p.z);
      const ridge = smooth(0.096, 0.02, x) * arc(p.y, 1.054, 1.126, 1.233, 1.287);
      const coat = dye(king, petrol, 0.429 + 0.36 * sin(36 * p.y + 0.89));
      return dye(dye(dye(coat, rain, 0.903 * ridge), honey, 0.64 * lip), chalk, chin);
    },
    { triangles: 8540, step: 0.014, slot: 60 },
  );
  for (const s of sides) {
    const eye = [s * 0.178, 1.144, 1.154],
      out = [s * 0.736, 0.064, 0.702];
    iris(g, eye, out, 0.079, 0.059, 0.039, head, { slot: 51, tilt: -0.227 * s, color: rgb(0xffbd25) });
    const path = [
      [0.098, 1.162, 1.221, 0.019],
      [0.143, 1.193, 1.218, 0.033],
      [0.201, 1.222, 1.159, 0.031],
      [0.232, 1.242, 1.093, 0.027],
      [0.254, 1.281, 1.027, 0.019],
      [0.284, 1.327, 0.953, 0.002],
    ];
    sweep(
      g,
      path.map(([x, ...r]) => [x * s, ...r]),
      head,
      (u) => dye(claret, gold, smooth(0.259, 0.902, u)),
      { n: 10, steps: 15, slot: 15, axis: axisY },
    );
    nostril(g, s);
    antler(g, s);
    ruff(g, s);
    moustache(b, s);
  }
  setting(g, [0, 1.266, 1.169], [0, 0.741, 0.714], 0.033, 0.059, 0.021, head, rose, { rim: 0.008, slot: 15 });
  bead(g, [0, 1.305, 1.125], 0.026, 0.021, 0.021, head, honey, { slot: 15 });
  for (let i = -2; i <= 2; i++) {
    const c = i / 2,
      v = abs(c);
    const rows = [
      [0.082 * c, 0.956, 1.259, 0.032],
      [0.103 * c, 0.871, 1.257 + 0.026 * cos(c * 3.14), 0.046],
      [0.116 * c, 0.803 + 0.039 * v, 1.227, 0.039],
      [0.143 * c, 0.72 + 0.072 * v, 1.142, 0.024],
      [0.144 * c, 0.635 + 0.127 * v, 1.113 - 0.081 * v, 0.002],
    ];
    sweep(g, rows, head, (t, a) => dye(wash(pearl, 0.812 + 0.143 * sin(a)), gold, t), {
      n: 8,
      steps: 12,
      slot: 13,
      hair: 0.127,
    });
  }
}

function nostril(g, s) {
  const normal = [0.29 * s, 0.611, 0.736];
  setting(g, [0.067 * s, 1.137, 1.478], normal, 0.025, 0.014, 0.012, head, ink, {
    slot: 3,
    rim: 0.007,
    metal: gold,
  });
  const lip = [
    [0.039, 1.122, 1.463, 0.009],
    [0.034, 1.147, 1.477, 0.01],
    [0.058, 1.157, 1.467, 0.011],
    [0.08, 1.159, 1.452, 0.011],
    [0.111, 1.153, 1.43, 0.008],
    [0.122, 1.127, 1.393, 0.003],
  ];
  sweep(
    g,
    lip.map(([x, ...r]) => [s * x, ...r]),
    head,
    (t) => dye(honey, king, t),
    { n: 7, steps: 13, axis: axisY, slot: 15 },
  );
  const fang = [
    [0.092, 1.046, 1.321, 0.019],
    [0.138, 1.001, 1.316, 0.024],
    [0.157, 0.97, 1.308, 0.017],
    [0.151, 0.94, 1.294, 0.011],
    [0.147, 0.913, 1.268, 0.001],
  ];
  sweep(
    g,
    fang.map(([x, ...r]) => [s * x, ...r]),
    head,
    (u) => dye(wheat, chalk, smooth(0.014, 0.636, u)),
    { n: 11, steps: 9, axis: axisX, slot: 2 },
  );
}

function antler(g, s) {
  const rows = [
    [
      [0.113, 1.236, 0.989, 0.074],
      [0.162, 1.331, 0.889, 0.062],
      [0.184, 1.411, 0.809, 0.049],
      [0.215, 1.457, 0.688, 0.046],
      [0.248, 1.541, 0.537, 0.033],
      [0.271, 1.583, 0.406, 0.021],
      [0.248, 1.607, 0.302, 0.003],
    ],
    [
      [0.164, 1.367, 0.851, 0.047],
      [0.196, 1.462, 0.864, 0.036],
      [0.229, 1.542, 0.843, 0.028],
      [0.236, 1.607, 0.805, 0.019],
      [0.221, 1.674, 0.766, 0.003],
    ],
    [
      [0.228, 1.501, 0.621, 0.032],
      [0.318, 1.559, 0.592, 0.027],
      [0.379, 1.573, 0.533, 0.018],
      [0.417, 1.607, 0.456, 0.003],
    ],
    [
      [0.245, 1.529, 0.543, 0.031],
      [0.231, 1.604, 0.542, 0.024],
      [0.241, 1.678, 0.489, 0.016],
      [0.218, 1.714, 0.421, 0.002],
    ],
  ];
  for (const [i, row] of rows.entries()) {
    sweep(
      g,
      row.map(([x, ...r]) => [s * x, ...r]),
      head,
      (t, a) => {
        const base = wash(brass, 0.728 + 0.218 * cos(a * 6 + 0.876 * t));
        return dye(dye(base, gold, smooth(-0.084, 0.716, t)), honey, smooth(0.624, 1, t));
      },
      { n: i ? 10 : 15, steps: i ? 12 : 21, slot: 15, shine: 0.643 },
    );
  }
  const axis = [s * 0.31, 0.64, -0.675];
  rim(g, [s * 0.14, 1.286, 0.931], axis, 0.073, 0.016, head, brass);
  rim(g, [s * 0.151, 1.314, 0.906], axis, 0.065, 0.009, head, gold);
  setting(g, [0.199 * s, 1.307, 0.957], [0.762 * s, 0.101, 0.652], 0.019, 0.023, 0.011, head, jade, {
    rim: 0.004,
  });
}

function ruff(g, s) {
  // Small shell-like ear: the inside opens towards the snout, behind
  // the two ridges sweeping out from the corner of the eye.
  const ear = [
    [0.145, 1.169, 0.956, 0.061, 0.046],
    [0.228, 1.216, 0.893, 0.072, 0.047],
    [0.314, 1.262, 0.842, 0.061, 0.031],
    [0.369, 1.319, 0.801, 0.025, 0.018],
    [0.416, 1.342, 0.767, 0.003, 0.003],
  ];
  sweep(
    g,
    ear.map(([x, ...r]) => [s * x, ...r]),
    head,
    (t, a, p) => {
      const core = dye(petrol, king, 0.419 + 0.532 * t);
      return dye(core, honey, smooth(0.573, 1, t));
    },
    { axis: axisY, n: 14, steps: 14, slot: 40 },
  );
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const x = 0.156 + 0.09 * sin(3.1 * u),
      y = 0.977 + 0.234 * u;
    const endY = 0.814 + 0.488 * u + 0.029 * cos(i * 3.35);
    const z = 0.386 + 0.197 * abs(2 * u - 1) + 0.036 * cos(i * 4.524);
    const mid = 0.082 - 0.034 * abs(2 * u - 1);
    const guide = [
      [x, y, 1.088, 0.033],
      [x + 0.071, mix(y, endY, 0.284), 0.931, mid],
      [x + 0.089, mix(y, endY, 0.69) + 0.031 * cos(i * 2.74), 0.744, mid * 0.914],
      [x + 0.092, endY + 0.025 * cos(i * 2.127), mix(z, 0.745, 0.313), mid * 0.5],
      [x + 0.079, endY, z, 0.003],
    ];
    feather(
      g,
      guide.map(([x, ...r]) => [s * x, ...r]),
      [s, 0.151, 0.296],
      head,
      (t, u, v) => {
        const base =
          i % 3 === 0 ? dye(claret, rose, smooth(0.01, 0.719, t)) : dye(rose, flame, smooth(0.255, 0.86, t));
        return dye(base, i % 3 === 0 ? gold : wheat, smooth(0.558, 1, t + 0.037 * u * u));
      },
      { n: 10, steps: 12, soft: 0.551, slot: 25, curvature: 0.224 },
    );
  }
  for (let i = 0; i < 3; i++) {
    const path = [
      [0.205, 1.031 + 0.031 * i, 1.141, 0.011],
      [0.253, 1.027 + 0.034 * i, 1.038, 0.022],
      [0.288, 1.021 + 0.052 * i, 0.942, 0.012],
      [0.366, 1.004 + 0.079 * i, 0.807, 0.001],
    ];
    sweep(
      g,
      path.map(([x, ...r]) => [s * x, ...r]),
      head,
      (t) => dye(chalk, honey, t),
      { n: 7, steps: 11, axis: axisY, slot: 13 },
    );
  }
}
function moustache(b, s) {
  const { g } = b;
  const guide = [
    [0.097, 1.043, 1.402, 0.022],
    [0.136, 1.044, 1.457, 0.024],
    [0.258, 1.013, 1.501, 0.017],
    [0.459, 0.967, 1.403, 0.015],
    [0.604, 0.952, 1.177, 0.013],
    [0.704, 1.017, 0.932, 0.012],
    [0.721, 1.049, 0.816, 0.011],
    [0.692, 1.021, 0.761, 0.012],
    [0.647, 0.978, 0.798, 0.013],
    [0.634, 0.962, 0.848, 0.004],
  ];
  const rows = guide.map(([x, ...r]) => [s * x, ...r]);
  const whisker = b.joint('Barbel' + s, rows[0], head),
    curl = b.joint('Curl' + s, rows[4], whisker);
  const bind = (_, t) => weights(weights(head, whisker, smooth(0, 0.172, t)), curl, smooth(0.284, 0.619, t));
  sweep(g, rows, bind, (t) => dye(wheat, honey, t), { axis: axisX, n: 8, steps: 34, slot: 15, shine: 0.629 });
  bead(g, rows[1], 0.032, 0.031, 0.034, whisker, gold, { slot: 15, n: 12, steps: 8 });
  bead(g, rows[7], 0.024, 0.026, 0.024, curl, jade, { slot: 46, n: 12, steps: 8 });
}
export function whiskers(f, s, w) {
  f.spin(
    'Barbel' + s,
    0.069 * cos(4 * w + 0.371 * s),
    0.051 * s * sin(w * 2 - 0.178),
    0.137 * s * sin(2 * w - 0.642 * s),
  );
  f.spin(
    'Curl' + s,
    0.168 * cos(4 * w - 1.137),
    s * 0.104 * cos(2 * w + 0.394),
    s * 0.187 * sin(2 * w - 1.219),
  );
}

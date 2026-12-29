// A ginkgo grown around a cache of red cord and a jade bi. The bark
// seams wind up the trunk; the ancient crown branches off to one side.
import {
  V,
  axisX,
  axisY,
  axisZ,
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
  hypot,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna, pulse, arc } from './rig.mjs';
import { ink, amber, gold, honey, jade, red, umber, rim, setting, iris, random } from './charm.mjs';

export const elders = ['elderSpirit'];
const root = rgb(0x40241e),
  cork = rgb(0xa75531),
  sun = rgb(0xffde24),
  ochre = rgb(0xd18049),
  ivory = rgb(0xffdf9f);
const moss = rgb(0x667125),
  olive = rgb(0x8e9a20),
  young = rgb(0xc9be19),
  orange = rgb(0xee5f14);
const tree = 'Head';
const wood = (t, a) => dye(root, cork, 0.412 + 0.421 * cos(3 * a + t * 7) + 0.133 * sin(6 * a - t * 16));
const bark = (g, rows, joint, paint = wood, options = {}) =>
  sweep(g, rows, joint, paint, { n: 11, steps: 13, slot: 44, ...options });

function fan(g, at, axis, normal, size, joint, tone) {
  const start = xyz(at),
    up = xyz(axis).normalize(),
    right = up.clone().cross(xyz(normal)).normalize();
  const n = right.clone().cross(up);
  // Arching petiole continuous with a fluted, two-lobed lamina.
  const origin = start
    .clone()
    .addScaledVector(up, 0.362 * size)
    .addScaledVector(n, 0.082 * size);
  sweep(
    g,
    [
      [...start.toArray(), 0.051 * size],
      [
        ...start
          .clone()
          .lerp(origin, 0.51)
          .addScaledVector(n, -0.036 * size)
          .toArray(),
        0.033 * size,
      ],
      [...origin.toArray(), 0.021 * size],
    ],
    joint,
    olive,
    { n: 5, steps: 3, slot: 45 },
  );
  const mesh = [];
  for (let j = 0; j < 5; j++) {
    const row = [],
      t = j / 4;
    for (let i = 0; i <= 16; i++) {
      const x = i / 8 - 1;
      const theta = 1.16 * x;
      const scallop = 0.049 * cos(theta * 14.2);
      const cleft = 0.368 * smooth(0.126, 0, abs(x));
      const r = (0.051 + 0.966 * t - (cleft + scallop + 0.102 * x * x) * t * t) * size;
      const p = origin
        .clone()
        .addScaledVector(up, cos(theta) * r)
        .addScaledVector(right, sin(theta) * r * 0.893)
        .addScaledVector(n, size * t * (0.07 * sin(18.62 * x) + 0.184 * x * x - 0.33 * t * t));
      const color = dye(dye(moss, tone, smooth(0.0, 0.521, t)), honey, 0.513 * t * t + 0.092 * cos(x * 12));
      const idx = g.vertex(p, color, joint, [x, t], [45, 0.752]);
      row.push(idx);
      if (i && j) {
        const above = mesh[j - 1];
        g.face(above[i - 1], above[i], row[i - 1]);
        g.face(row[i - 1], above[i], idx);
      }
    }
    mesh.push(row);
  }
}
function foliage(b, key, top, spread, count, seed) {
  const { g } = b,
    rand = random(seed);
  const p = xyz(top);
  for (let i = 0; i < count; i++) {
    const v = i / count,
      a = i * 2.39996 + seed * 0.09;
    const size = spread * (0.674 + 0.485 * rand());
    const color = [sun, orange, young, amber][Math.floor(rand() * 4)];
    const axis = [cos(a), 0.536 + 1.03 * v - 0.703 * rand(), sin(a)];
    const normal = [0.184 * cos(a), 0.824 + 0.757 * rand(), 1];
    fan(g, p, axis, normal, size, key, color);
  }
  for (let i = 0; i < 4; i++) {
    const q = new V(0.038 * cos(i * 2 + 1), -0.047 - 0.041 * rand(), 0.038 * sin(i * 2 + 1)).add(p);
    sweep(
      g,
      [
        [...p.toArray(), 0.005],
        [...q.toArray(), 0.003],
      ],
      key,
      olive,
      { steps: 2, n: 4, slot: 45 },
    );
    bead(g, q, 0.014, 0.016, 0.014, key, i === 1 ? orange : amber, { slot: 15, n: 7, steps: 5, shine: 0.46 });
  }
}
function boughs(b) {
  const { g } = b;
  const limbs = [
    [
      [0.036, 0.821, -0.068, 0.121],
      [0.094, 1.042, -0.034, 0.094],
      [0.033, 1.159, -0.035, 0.083],
      [-0.101, 1.201, -0.052, 0.077],
      [-0.164, 1.306, -0.061, 0.052],
      [-0.114, 1.429, -0.078, 0.034],
      [-0.009, 1.503, -0.127, 0.011],
    ],
    [
      [0.136, 0.89, 0.013, 0.086],
      [0.264, 1.047, -0.018, 0.068],
      [0.394, 1.076, -0.035, 0.057],
      [0.517, 1.171, -0.076, 0.049],
      [0.506, 1.283, -0.151, 0.026],
      [0.579, 1.343, -0.166, 0.015],
    ],
    [
      [-0.174, 0.921, -0.045, 0.068],
      [-0.292, 1.098, -0.033, 0.051],
      [-0.474, 1.153, 0.076, 0.047],
      [-0.523, 1.231, 0.094, 0.031],
      [-0.529, 1.326, 0.067, 0.012],
    ],
    [
      [-0.083, 0.968, -0.201, 0.082],
      [-0.216, 1.068, -0.342, 0.051],
      [-0.162, 1.193, -0.474, 0.046],
      [-0.092, 1.244, -0.541, 0.022],
      [0.001, 1.233, -0.583, 0.011],
    ],
    [
      [0.048, 1.137, -0.055, 0.05],
      [0.176, 1.24, 0.042, 0.043],
      [0.191, 1.371, 0.071, 0.03],
      [0.269, 1.417, 0.048, 0.013],
    ],
    [
      [-0.147, 1.31, -0.067, 0.043],
      [-0.263, 1.297, -0.06, 0.032],
      [-0.367, 1.391, -0.118, 0.022],
      [-0.432, 1.396, -0.141, 0.007],
    ],
    [
      [0.347, 1.072, -0.03, 0.042],
      [0.399, 1.171, 0.055, 0.032],
      [0.374, 1.214, 0.147, 0.011],
    ],
    [
      [-0.298, 1.104, -0.036, 0.046],
      [-0.386, 1.18, -0.141, 0.034],
      [-0.413, 1.202, -0.251, 0.009],
    ],
  ];
  for (const [i, rows] of limbs.entries()) {
    const key = b.joint('Bough' + i, rows[0], tree);
    bark(g, rows, key, wood, { steps: 15, n: 12 });
    const tip = xyz(rows.at(-1));
    const leaves = b.joint('Leaves' + i, tip, key);
    foliage(b, leaves, tip, i < 3 ? 0.207 : 0.164, i < 3 ? 10 : 6, 871 + i * 62);
    const v = i % 2 ? -1 : 1;
    const q = xyz(rows[rows.length - 3]);
    bark(
      g,
      [
        [...q.toArray(), 0.021],
        [q.x + v * 0.041, q.y + 0.083, q.z - 0.004, 0.017],
        [q.x + v * 0.116, q.y + 0.117, q.z - 0.043, 0.006],
        [q.x + v * 0.139, q.y + 0.106, q.z - 0.047, 0.001],
      ],
      key,
      wood,
      { n: 7, steps: 7 },
    );
  }
}

// From a flared root to two cheeks and a chiselled brow. Knit the whole
// silhouette across the turn of the head with continuous loft normals.
const profile = [
  [0.037, 0.167, 0.134],
  [0.082, 0.317, 0.264],
  [0.149, 0.306, 0.269],
  [0.226, 0.246, 0.227],
  [0.316, 0.221, 0.214],
  [0.433, 0.255, 0.238],
  [0.543, 0.298, 0.281],
  [0.691, 0.318, 0.289],
  [0.847, 0.354, 0.268],
  [0.943, 0.318, 0.247],
  [1.038, 0.294, 0.212],
  [1.083, 0.216, 0.164],
  [1.063, 0.087, 0.071],
];
function timber(b) {
  const { g } = b;
  const neck = (p) => weights('Body', tree, smooth(0.214, 0.616, p.y));
  const point = (u, t) => {
    const [y, w, h] = spline(profile, t);
    const a = u + 0.151 * cos(t * 6 + 0.64);
    const v =
      cos(7 * a + 1.65 * sin(5 * t)) + 0.457 * cos(13 * a - 3.912 * t) + 0.449 * sin(21 * a + 6.17 * t);
    const soften = 1 - 0.792 * arc(y, 0.469, 0.6, 0.831, 0.932) * smooth(0.294, 0.873, sin(a));
    const r = 1 + 0.061 * v * soften;
    return new V(
      0.018 * sin(t * 7) + w * cos(a) * r,
      y + 0.026 * soften * cos(3 * a + 0.923),
      h * r * sin(a),
    );
  };
  loft(g, 48, 52, (t) => {
    const [y] = spline(profile, t);
    return {
      center: new V(0, y, 0),
      rim: (a) => {
        const p = point(a, t);
        const patch = smooth(0.853, 0.999, p.y + 0.092 * sin(6 * a) + 0.067 * cos(13 * a));
        const d = hypot((abs(p.x) - 0.149) * 0.863, p.y - 0.696);
        let color = dye(wood(t, a), ochre, 0.406 + 0.182 * cos(12 * a + 4 * t));
        color = dye(color, root, smooth(0.162, 0.046, d) * smooth(0.076, 0.201, p.z));
        color = dye(color, moss, patch);
        return { point: p, skin: neck(p), color, finish: [44, t] };
      },
    };
  });
  // Cambium ridges break into narrow strands near the top.
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18;
    if (sin(a) > 0.45) continue;
    const rows = Array.from({ length: 11 }, (_, j) => {
      const u = j / 10,
        t = 0.043 + 0.891 * u;
      const q = point(a, t);
      return [...q.toArray(), 0.009 + 0.025 * sin(Math.PI * u) ** 0.613];
    });
    bark(g, rows, neck, i % 3 ? wood : umber, { steps: 19, n: 7 });
  }
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10;
    const d = 0.356 + 0.092 * cos(i * 4.42);
    const rootPoint = (y, r, t, w) => [r * cos(a + t), y, r * sin(a + t), w];
    const rows = [
      rootPoint(0.261, 0.191, 0.23, 0.062),
      rootPoint(0.156, 0.257, 0.131, 0.095),
      rootPoint(0.078, 0.309, -0.049, 0.087),
      rootPoint(0.038, d, -0.069, 0.049),
      rootPoint(0.016, d + 0.107, -0.279, 0.006),
    ];
    const before = g.p.length;
    bark(g, rows, 'Body', wood, { n: 11, steps: 14 });
    for (let j = before; j < g.p.length; j++) g.p[j].y = max(0.001, g.p[j].y);
  }
  const rand = random(38119);
  for (let j = 0; j < 36; j++) {
    const a = (tau * j) / 36,
      y = 0.933 + 0.091 * rand() + 0.024 * sin(7 * a);
    const p = new V(0.305 * cos(a) - 0.019, y, 0.228 * sin(a));
    const r = 0.036 + 0.063 * rand();
    bead(
      g,
      p,
      r,
      r * 0.716,
      r * 0.823,
      tree,
      (t, phi) => dye(moss, olive, 0.618 * t + 0.264 * sin(phi * 4)),
      { n: 8, steps: 5, slot: 29 },
    );
  }
}
function face(b) {
  const { g } = b;
  for (const s of sides) {
    const pos = [s * 0.145, 0.703, 0.244],
      axis = [s * 0.514, 0, 1];
    setting(g, pos, axis, 0.101, 0.086, 0.046, tree, root, { slot: 44, rim: 0.013, metal: ochre });
    const eye = b.joint('Eye' + s, [s * 0.162, 0.701, 0.276], tree);
    iris(g, [s * 0.162, 0.701, 0.276], axis, 0.058, 0.064, 0.039, eye, {
      color: honey,
      tilt: -0.126 * s,
      slot: 51,
    });
    // Ivory cascades cut across the bark like two long calligraphic strokes.
    const brow = b.joint('Brow' + s, [s * 0.091, 0.79, 0.274], tree);
    const shapes = [
      [
        [0.043, 0.733, 0.286, 0.006],
        [0.08, 0.797, 0.311, 0.031],
        [0.166, 0.832, 0.29, 0.053],
        [0.258, 0.81, 0.229, 0.039],
        [0.327, 0.839, 0.178, 0.018],
        [0.371, 0.905, 0.126, 0.002],
      ],
      [
        [0.07, 0.753, 0.321, 0.011],
        [0.121, 0.782, 0.327, 0.017],
        [0.184, 0.785, 0.306, 0.021],
        [0.255, 0.79, 0.262, 0.009],
        [0.312, 0.835, 0.206, 0.001],
      ],
      [
        [0.059, 0.805, 0.293, 0.007],
        [0.129, 0.867, 0.268, 0.028],
        [0.216, 0.89, 0.215, 0.03],
        [0.274, 0.917, 0.157, 0.004],
      ],
    ];
    for (const r of shapes)
      sweep(
        g,
        r.map(([x, ...q]) => [s * x, ...q]),
        brow,
        (t, a) => dye(ochre, ivory, 0.61 + 0.3 * cos(a)),
        { steps: 14, n: 9, slot: 13, hair: 0.038, axis: axisY },
      );
    const beard = b.joint('Beard' + s, [s * 0.054, 0.576, 0.274], tree);
    for (let i = 0; i < 4; i++) {
      const v = i / 3;
      const stagger = [-0.009, 0.031, 0.013, 0.049][i];
      const rows = [
        [0.016 + 0.056 * v, 0.601, 0.273, 0.009],
        [0.066 + 0.026 * v, 0.571, 0.319 + 0.04 * v, 0.031],
        [0.13 + 0.073 * v, 0.521 + 0.009 * i, 0.302 + 0.054 * v, 0.047],
        [0.172 + 0.084 * v, 0.438 + 0.059 * v, 0.312 + 0.045 * v, 0.036],
        [0.134 + 0.146 * v, 0.386 + 0.061 * v + stagger, 0.342 + 0.02 * v, 0.024],
        [0.099 + 0.159 * v, 0.342 + 0.074 * v + stagger, 0.37 + 0.009 * v, 0.014],
        [0.071 + 0.181 * v, 0.317 + 0.079 * v + stagger, 0.417 + 0.019 * v, 0.001],
      ];
      sweep(
        g,
        rows.map(([x, ...q]) => [s * x, ...q]),
        beard,
        (t, a) => dye(ochre, ivory, 0.42 + 0.352 * cos(a) + 0.17 * t),
        { steps: 16, n: 9, slot: 13, hair: 0.051 },
      );
    }
    const curl = [
      [0.218, 0.532, 0.331, 0.013],
      [0.279, 0.471, 0.306, 0.019],
      [0.32, 0.502, 0.273, 0.013],
      [0.301, 0.555, 0.253, 0.007],
      [0.284, 0.527, 0.267, 0.002],
    ];
    sweep(
      g,
      curl.map(([x, ...q]) => [s * x, ...q]),
      beard,
      ivory,
      { axis: axisY, steps: 13, n: 7, slot: 13, hair: 0.021 },
    );
    const cheek = [
      [0.112, 0.632, 0.268, 0.012],
      [0.156, 0.612, 0.252, 0.027],
      [0.243, 0.621, 0.198, 0.023],
      [0.292, 0.683, 0.145, 0.009],
    ];
    bark(
      g,
      cheek.map(([x, ...r]) => [s * x, ...r]),
      tree,
      ochre,
      { n: 7, steps: 9 },
    );
  }
  bark(
    g,
    [
      [0, 0.783, 0.267, 0.019],
      [0, 0.716, 0.291, 0.051],
      [0, 0.631, 0.349, 0.063],
      [0, 0.59, 0.344, 0.036],
      [0, 0.593, 0.301, 0.033],
    ],
    tree,
    (t, a) => dye(cork, ochre, 0.37 + 0.261 * cos(a) + 0.324 * t),
    { n: 13, steps: 16 },
  );
  setting(g, [0, 0.877, 0.27], [0, 0.076, 1], 0.039, 0.066, 0.023, tree, jade, { rim: 0.009 });
  const grin = [
    [-0.075, 0.569, 0.282, 0.004],
    [-0.036, 0.55, 0.295, 0.009],
    [0, 0.546, 0.302, 0.01],
    [0.047, 0.557, 0.296, 0.009],
    [0.076, 0.586, 0.285, 0.003],
  ];
  sweep(g, grin, tree, ink, { slot: 5, n: 7, steps: 12, axis: axisY });
}

function knot(b) {
  const { g } = b;
  for (let j = 0; j < 3; j++) {
    const rows = Array.from({ length: 105 }, (_, i) => {
      const a = (tau * i) / 104;
      const r = 0.024 * cos(8 * a + (tau * j) / 3);
      return [
        (0.259 + r) * cos(a),
        0.314 + 0.027 * sin(8 * a + (tau * j) / 3) + 0.033 * cos(a),
        (0.251 + r) * sin(a),
        0.023,
      ];
    });
    sweep(g, rows, 'Body', j === 2 ? red : j ? honey : ochre, {
      steps: 104,
      n: 6,
      slot: 15,
      shine: 0.127,
      cap: false,
    });
  }
  const seed = b.joint('Pendant', [0, 0.319, 0.274], 'Body');
  rim(g, [0, 0.267, 0.3], axisX, 0.039, 0.008, seed, red);
  rim(g, [0, 0.201, 0.31], axisZ, 0.053, 0.023, seed, jade, { slot: 46, shine: 0.94 });
  rim(g, [0, 0.201, 0.31], axisZ, 0.074, 0.007, seed, gold);
  rim(g, [0, 0.201, 0.31], axisZ, 0.031, 0.006, seed, honey);
  for (const s of sides) {
    const arm = b.joint('Arm' + s, [0.242 * s, 0.62, 0], tree);
    const wrist = b.joint('Wrist' + s, [0.492 * s, 0.341, 0.143], arm);
    const rows = [
      [0.181, 0.668, 0.018, 0.055],
      [0.281, 0.596, -0.011, 0.093],
      [0.358, 0.573, -0.012, 0.101],
      [0.401, 0.496, 0.022, 0.067],
      [0.429, 0.404, 0.063, 0.091],
      [0.503, 0.357, 0.118, 0.078],
      [0.473, 0.31, 0.191, 0.058],
    ];
    bark(
      g,
      rows.map(([x, ...q]) => [s * x, ...q]),
      arm,
      wood,
      { steps: 22, n: 13 },
    );
    const tangent = [s * 0.285, -0.543, 0.779];
    for (const side of sides) {
      const at = new V(0.468 * s, 0.369, 0.099).addScaledVector(xyz(tangent), 0.016 * side);
      rim(g, at, tangent, 0.087, 0.007, arm, gold, { n: 6 });
    }
    rim(g, [0.468 * s, 0.369, 0.099], tangent, 0.092, 0.016, arm, jade, { slot: 46 });
    bead(g, [0.473 * s, 0.315, 0.181], 0.078, 0.072, 0.086, wrist, wood, { n: 13, steps: 8, slot: 44 });
    for (let k = 0; k < 3; k++) {
      const x = 0.417 + k * 0.052;
      bark(
        g,
        [
          [s * x, 0.316, 0.192, 0.029],
          [s * (x + 0.014), 0.252, 0.236, 0.026],
          [s * x, 0.203 + 0.014 * k, 0.217, 0.018],
          [s * (x - 0.014), 0.211, 0.191, 0.005],
        ],
        wrist,
        wood,
        { n: 7, steps: 10, axis: axisZ },
      );
    }
    fan(g, [s * 0.353, 0.572, 0.041], [s * 0.877, 0.287, 0.221], [0, 0.076, 1], 0.104, arm, olive);
  }
}
function motion(b) {
  const rest = (f, nod, t, hide) => {
    const awake = 1 - hide;
    f.spin(
      tree,
      0.249 * hide + 0.051 * nod,
      -0.036 * hide + 0.139 * sin(t) * awake,
      0.023 * cos(t * 2) * awake,
    );
    f.offset(tree, 0, -0.044 * hide, 0.007 * nod);
    f.spin('Pendant', -0.121 + 0.117 * sin(t * 2), 0.021, nod * 0.126);
    for (let i = 0; i < 8; i++) {
      f.spin(
        'Bough' + i,
        0.048 * sin(t * 2 + 0.82 * i),
        0.015 * cos(t * 3 + 0.77 * i),
        0.046 * sin(t + i * 1.74),
      );
      f.spin(
        'Leaves' + i,
        0.141 * sin(4 * t + 0.841 * i),
        0.101 * cos(2 * t + 1.022 * i),
        0.143 * sin(3 * t + i * 1.718),
      );
    }
    for (const s of sides) {
      f.offset('Eye' + s, -0.008 * s * hide, 0, -0.009 * hide);
      f.spin('Brow' + s, 0.237 * hide + 0.081 * nod, 0, -s * (0.221 * hide + 0.116 * nod));
      f.spin('Beard' + s, -0.086 - nod * 0.097 - 0.344 * hide, s * 0.032 * hide, s * 0.084 * nod);
      f.spin(
        'Arm' + s,
        0.104 * nod - 0.369 * awake - 0.183 * s * sin(t) * awake,
        -s * 0.093 * hide,
        0.091 * s * hide,
      );
      f.spin('Wrist' + s, 0.149 * nod - 0.139 * awake, s * 0.152 * sin(t));
    }
  };
  b.add('Idle', 5.517, 159, (f, u, w) => {
    const nod = 0.746 * sin(2 * w + 0.283) + 0.37 * sin(w);
    rest(f, nod, w, 0);
    f.size('Lids', 1, 1 - 0.962 * max(pulse(u, 0.203, 0.024), pulse(u, 0.794, 0.034)), 1);
  });
  b.add('Hide', 1.21, 75, (f, u, w) => {
    const tuck = smooth(0.044, 0.929, u);
    rest(f, -0.519 * sin(w), 0.073 * w, tuck);
    f.size('Lids', 1, 1 - 0.986 * smooth(0.231, 0.649, u), 1);
  });
}
export function makeElder(id) {
  const b = new Fauna(id, [0, 0.106, 0]);
  b.joint(tree, [0, 0.518, 0], 'Body');
  timber(b);
  face(b);
  boughs(b);
  knot(b);
  motion(b);
  return b;
}

import {
  V,
  axisY,
  loft,
  sweep,
  bead,
  spline,
  mix,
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
import { Fauna, pulse } from './rig.mjs';
import { brown, amber, red, umber, blossom, rim, iris, charm, random } from './charm.mjs';

export const sprouts = ['mushroom'];
const yolk = rgb(0xfe9d27),
  saffron = rgb(0xffefbe),
  nut = rgb(0xae5d21),
  milk = rgb(0xfff5dc);
const rose = rgb(0x981525),
  vermillion = rgb(0xee3317),
  clay = rgb(0xb56c4d);
const head = 'Head';
const shape = [
  [0.006, 1.122],
  [0.094, 1.128],
  [0.204, 1.103],
  [0.321, 1.047],
  [0.431, 0.952],
  [0.532, 0.813],
  [0.601, 0.693],
  [0.621, 0.662],
  [0.614, 0.646],
  [0.579, 0.644],
  [0.49, 0.665],
  [0.321, 0.712],
  [0.177, 0.744],
  [0.015, 0.75],
];
function cap(u, a, h = 0) {
  const [r, y] = spline(shape, u);
  const k = r * (1 + 0.027 * cos(5 * a + 0.576) + 0.019 * sin(7 * a - 1.38));
  const lift = r * (0.037 * sin(4 * a) + 0.025 * sin(7 * a) + 0.07 * sin(a - 0.831));
  return new V(k * cos(a) - 0.036 * y, y + lift + h, k * sin(a) + 0.017 * cos(y * 4));
}
function hat(b) {
  const { g } = b;
  loft(g, 44, 64, (t) => {
    const q = cap(t, 0);
    return {
      center: new V(0, q.y, 0),
      rim: (a) => {
        const point = cap(t, a);
        let color = dye(rose, vermillion, 0.394 + 0.348 * sin(a * 4.32 + 0.651) + 0.171 * sin(t * 31));
        color = dye(color, red, smooth(0.478, 0.09, t) * 0.817);
        color = dye(color, yolk, smooth(0.391, 0.581, t) * (0.694 + 0.179 * sin(a * 21)));
        color = dye(color, milk, smooth(0.568, 0.674, t));
        if (t > 0.73) color = dye(color, nut, 0.36 + 0.167 * sin(a * 26));
        return { point, skin: head, color, uv: [point.x, point.z], finish: [40, t] };
      },
    };
  });
  const rand = random(110822);
  // Flakes are raised, sloping with the cap. A few break into pairs.
  for (let j = 0; j < 145; j++) {
    const u = 0.029 + 0.476 * Math.sqrt((j + 0.211) / 145);
    const a = j * 2.39996 + 0.301 * rand(),
      p = cap(u, a);
    const w = (0.009 + 0.047 * rand() ** 2) * (1 - 0.847 * u);
    const right = cap(u, a + 0.007)
      .sub(p)
      .normalize();
    const n = right
      .clone()
      .cross(cap(u + 0.002, a).sub(p))
      .normalize();
    if (n.y < 0) n.negate();
    const up = n.clone().cross(right);
    const paint = (t) => dye(rgb(0xf9ab5d), milk, smooth(0.004, 0.493, t));
    loft(g, 4, 8, (t) => {
      const q = p.clone().addScaledVector(n, w * (t * 0.654 - 0.124));
      const radius = w * (0.91 + 0.136 * sin(t * 4) - 0.861 * t ** 3);
      return {
        center: q,
        rim: (phi) => {
          const r = radius * (0.921 + 0.19 * cos(3 * phi + a) + 0.123 * cos(4 * phi + 22 * a));
          const point = q
            .clone()
            .addScaledVector(up, 0.721 * r * cos(phi))
            .addScaledVector(right, r * sin(phi));
          return { point, color: paint(t), skin: head, finish: [42, 0.723] };
        },
      };
    });
  }
  // Each gill has a light lip and an occluded root. Some terminate early.
  for (let i = 0; i < 86; i++) {
    const a = (tau * i) / 86;
    const start = 0.667,
      end = i % 2 ? 0.787 + 0.053 * rand() : 0.889 + 0.011 * rand();
    loft(g, 9, 6, (t) => {
      const u = mix(start, end, t);
      const center = cap(u, a + 0.019 * sin(t * 2));
      const drop = 0.009 + 0.044 * sin(t * 3.14) ** 0.581;
      return {
        center,
        rim: (phi) => {
          const point = center
            .clone()
            .add(
              new V(
                -0.007 * sin(a) * cos(phi),
                -0.412 * drop - 0.69 * drop * sin(phi),
                0.007 * cos(a) * cos(phi),
              ),
            );
          const color = dye(clay, milk, 0.604 + 0.37 * sin(phi));
          return { color, point, skin: head, finish: [41, 0.513] };
        },
      };
    });
  }
}

function stem(b) {
  const { g } = b,
    body = 'Stem',
    cheeks = 'Face';
  b.joint(body, [0, 0.09, 0], 'Body');
  b.joint(cheeks, [0, 0.473, 0], 'Body');
  b.joint(head, [0, 0.678, 0], 'Body');
  const bins = [
    [0.058, 0.032],
    [0.061, 0.139],
    [0.102, 0.204],
    [0.167, 0.232],
    [0.228, 0.224],
    [0.286, 0.199],
    [0.339, 0.191],
    [0.412, 0.207],
    [0.54, 0.224],
    [0.641, 0.245],
    [0.711, 0.291],
    [0.763, 0.18],
  ];
  loft(g, 34, 46, (t) => {
    const [y, r] = spline(bins, t);
    return {
      center: new V(0, y, 0),
      rim: (a) => {
        const point = new V(r * cos(a), y, 0.993 * r * sin(a));
        const d = hypot((abs(point.x) - 0.164) * 1.04, (y - 0.404) * 1.23);
        const blush = smooth(0.068, 0.008, d) * smooth(0.09, 0.147, point.z) * 0.894;
        let color = dye(clay, milk, 0.62 + 0.378 * smooth(0.031, 0.299, abs(y - 0.296)));
        color = dye(color, blossom, blush);
        color = dye(color, nut, smooth(0.091, 0.026, y) * 0.584);
        return { point, skin: body, color, uv: [point.x, y], finish: [42, 1] };
      },
    };
  });
  loft(
    g,
    10,
    64,
    (t) => {
      const y = 0.362 - 0.128 * t,
        r = 0.202 + 0.072 * t;
      return {
        center: new V(0, y, 0),
        rim: (a) => {
          const fan = sin(a * 15 + 0.484);
          const pleat = sin(a * 31);
          const w = r + 0.007 * t * fan + 0.008 * t * pleat;
          const point = new V(w * cos(a), y + 0.013 * t * fan + 0.008 * t * pleat, w * sin(a));
          return {
            point,
            skin: body,
            color: dye(yolk, milk, 0.629 + 0.237 * pleat + 0.149 * fan),
            finish: [41, t],
          };
        },
      };
    },
    false,
  );
  rim(g, [0, 0.331, 0], axisY, 0.199, 0.018, body, red, { m: 32, shine: 0.38 });
  for (const s of sides) {
    const a = 0.112;
    iris(g, [s * a, 0.487, 0.18], [s * 0.387, 0.032, 0.966], 0.039, 0.053, 0.023, cheeks, { color: amber });
    sweep(
      g,
      [
        [0.073 * s, 0.547, 0.196, 0.002],
        [0.099 * s, 0.56, 0.201, 0.01],
        [0.125 * s, 0.557, 0.184, 0.008],
        [0.143 * s, 0.546, 0.166, 0.002],
      ],
      cheeks,
      umber,
      { slot: 5, steps: 8, n: 6, axis: axisY },
    );
    const boot = b.joint('Foot' + s, [s * 0.152, 0.086, 0.037], 'Body');
    const palm = b.joint('Hand' + s, [s * 0.194, 0.304, -0.026], 'Body');
    const guide = [
      [0.148, 0.339, -0.016, 0.04],
      [0.232, 0.318, 0.016, 0.063],
      [0.292, 0.257, 0.069, 0.058],
      [0.311, 0.212, 0.147, 0.061],
      [0.307, 0.208, 0.192, 0.052],
      [0.309, 0.207, 0.23, 0.005],
    ];
    sweep(
      g,
      guide.map(([x, ...q]) => [s * x, ...q]),
      palm,
      (t) => dye(saffron, milk, t),
      { steps: 17, n: 14, slot: 42, axis: axisY },
    );
    bead(
      g,
      [s * 0.127, 0.086, 0.102],
      0.122,
      0.086,
      0.152,
      boot,
      (t) => dye(nut, saffron, 0.179 + 0.743 * t),
      { slot: 42, steps: 10, n: 17 },
    );
    for (let i = 0; i < 3; i++) {
      const x = 0.138 + 0.021 * i;
      bead(
        g,
        [x * s, 0.436 - 0.017 * sin(i * 2), Math.sqrt(0.212 ** 2 - x * x)],
        0.006,
        0.006,
        0.006,
        cheeks,
        clay,
        { n: 6, steps: 4, slot: 5 },
      );
    }
  }
  sweep(
    g,
    [
      [-0.052, 0.447, 0.202, 0.004],
      [-0.033, 0.434, 0.209, 0.006],
      [0, 0.43, 0.211, 0.006],
      [0.029, 0.434, 0.209, 0.007],
      [0.05, 0.451, 0.201, 0.003],
    ],
    cheeks,
    brown,
    { axis: axisY, slot: 5, steps: 14, n: 6 },
  );
  charm(b, 'Seed', [0, 0.339, 0.231], body, 0.715);
}
function resting(b) {
  b.add('Idle', 3.851, 113, (f, u, w) => {
    const nod = sin(w * 2),
      peek = pulse(u, 0.305, 0.161);
    f.spin(head, 0.043 * nod, 0.126 * peek, 0.062 * cos(w));
    f.offset(head, 0.019 * cos(w), 0.015 * sin(w * 2 - 1.36), 0);
    f.spin('Seed', -0.061 - 0.054 * cos(w * 2), 0, 0.182 * sin(w));
    f.size('Lids', 1, 1 - 0.984 * max(pulse(u, 0.547, 0.034), pulse(u, 0.921, 0.037)), 1);
    for (const s of sides)
      f.spin('Hand' + s, 0.149 * nod, s * (0.132 * cos(w) + 0.041), s * (0.14 + 0.108 * nod + 0.143 * peek));
  });
  b.add('Hide', 0.491, 60, (f, u, w) => {
    const hide = smooth(0, 0.917, u),
      t = smooth(0.13, 1, u);
    f.spin(head, 0.111 * hide * (1 + 0.124 * t), 0.084 * t, 0.032 * hide);
    f.offset(head, 0, -0.468 * t, 0.024 * hide);
    const sx = 1 - 0.146 * hide,
      sy = 1 - 0.794 * t,
      sz = 1 - 0.137 * hide;
    f.size('Stem', sx, sy, sz);
    f.size('Lids', 1, 1 - 0.978 * smooth(0, 0.356, u), 1);
    f.size('Face', sx, sy, sz);
    f.offset('Face', 0, -0.383 * (1 - sy), 0);
    f.spin('Seed', -0.346 * hide);
    for (const s of sides) {
      f.spin('Hand' + s, 0.092 * hide, s * 0.058 * hide, s * 0.105 * hide);
      f.size('Hand' + s, 1 - 0.194 * hide, 1 - 0.357 * hide, 1 - 0.247 * hide);
      f.offset('Hand' + s, s * 0.027 * hide, -0.175 * hide, -0.048 * hide);
    }
  });
}
export function makeSprout(id) {
  const b = new Fauna(id, [0, 0, 0]);
  stem(b);
  hat(b);
  resting(b);
  return b;
}

import {
  V,
  xyz,
  axisY,
  axisZ,
  loft,
  sweep,
  bead,
  spline,
  weights,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
} from '../miralan-herd/carve.mjs';
import { Fauna } from './rig.mjs';
import { nose } from './fur.mjs';

const ink = rgb(0x1b1827),
  jet = rgb(0x29212c),
  umber = rgb(0x703f28),
  amber = rgb(0xee9228),
  yellow = rgb(0xffcc47);
const gossamer = rgb(0xbbd8dc),
  ivory = rgb(0xf9f4db);

export function lens(g, at, w, h, d, joint, normal, opt = {}) {
  const forward = xyz(normal).normalize(),
    right = axisY.clone().cross(forward).normalize();
  const up = forward.clone().cross(right).normalize();
  const p = xyz(at),
    slot = opt.hive ? 27 : 31;
  loft(g, opt.steps ?? 12, opt.n ?? 17, (t) => {
    const v = (t - 0.5) * 3.073,
      center = p.clone().addScaledVector(up, h * sin(v));
    return {
      center,
      rim: (a) => {
        const x = cos(v) * cos(a),
          z = cos(v) * sin(a);
        const point = center
          .clone()
          .addScaledVector(right, w * x)
          .addScaledVector(forward, z * d);
        const color = dye(ink, opt.color ?? rgb(0x545373), 0.489 + 0.432 * sin(v));
        return { point, skin: joint, color, uv: [x, sin(v)], finish: [slot, z] };
      },
    };
  });
}

// Wing planform, shallow corrugations and taper of each cell. Trace the
// venation along exactly the same mid-surface as the membrane.
function beeWing(b, s, rear) {
  const { g } = b,
    w = rear ? 0.754 : 1.125;
  const base = new V(0.118 * s, rear ? 0.463 : 0.546, rear ? -0.083 : 0.132);
  const name = b.joint((rear ? 'Fan' : 'Wing') + s, base, 'Body');
  const plan = rear
    ? [
        [0, 0, 0.016],
        [0.23, -0.084, 0.074],
        [0.527, -0.214, 0.129],
        [0.841, -0.294, 0.123],
        [0.967, -0.369, 0.059],
        [1, -0.383, 0.006],
      ]
    : [
        [0, 0, 0.021],
        [0.259, 0.03, 0.083],
        [0.487, 0.046, 0.18],
        [0.778, 0.028, 0.213],
        [0.949, 0.007, 0.15],
        [1, -0.045, 0.006],
      ];
  const at = (t, v, h = 0) => {
    const [u, z, r] = spline(plan, t);
    return new V(
      s * (0.118 + u * w),
      base.y + 0.113 * sin(u * 2.41) + 0.077 * u - 0.041 * v * v * sin(Math.PI * t) + h,
      base.z + z + r * v,
    );
  };
  loft(g, 26, 16, (t) => {
    const center = at(t, 0);
    return {
      center,
      rim: (a) => {
        const v = cos(a);
        const point = at(t, v, 0.0036 * sin(a));
        const color = dye(
          dye(gossamer, ivory, 0.41 + 0.283 * cos(t * 7 + v)),
          umber,
          smooth(0.087, 0, t) * 0.594,
        );
        return { point, color, skin: name, uv: [t * w, v * 0.239], finish: [28, sin(a)] };
      },
    };
  });
  function rib(rows, r = 0.0038, strong = false) {
    const samples = Array.from({ length: 18 }, (_, i) => {
      const [t, v] = spline(rows, i / 17);
      return [...at(t, v, 0.0007).toArray(), r * (1.153 - (0.532 * i) / 17)];
    });
    sweep(g, samples, name, (t) => dye(strong ? umber : rgb(0x906343), rgb(0x998368), t), {
      axis: axisY,
      n: 5,
      steps: 18,
      slot: 3,
      shine: 0.268,
    });
  }
  rib(
    [
      [0, 0.1],
      [0.21, 0.894],
      [0.593, 0.957],
      [0.859, 0.928],
      [0.981, 0.407],
      [0.994, 0.007],
    ],
    0.0082,
    true,
  );
  rib(
    [
      [0, -0.464],
      [0.248, -0.935],
      [0.54, -0.977],
      [0.771, -0.971],
      [0.944, -0.778],
      [0.998, -0.124],
    ],
    0.0054,
  );
  rib(
    [
      [0.012, 0.09],
      [0.256, 0.373],
      [0.478, 0.241],
      [0.646, 0.344],
      [0.842, 0.735],
      [0.89, 0.928],
    ],
    0.0062,
  );
  rib(
    [
      [0.061, -0.23],
      [0.263, -0.449],
      [0.591, -0.354],
      [0.814, -0.387],
      [0.984, -0.447],
    ],
    0.0054,
  );
  for (const t of [0.312, 0.518, 0.713]) {
    const u = t > 0.7 ? 0.459 : 0.313;
    rib([
      [t + 0.035, 0.92],
      [t, -0.013 + u],
      [t + 0.029, 0.003],
      [t + 0.046, -0.368],
      [t + 0.127, -0.954],
    ]);
  }
}

function bee() {
  const b = new Fauna('bee', [0, 0.364, 0], { modelHeight: 0.898, datum: 0 });
  const { g } = b;
  const face = b.joint('Head', [0, 0.419, 0.396], 'Body');
  const abdomen = b.joint('Abdomen', [0, 0.358, -0.157], 'Body');
  const sections = [
    [-0.872, 0.009, 0.301],
    [-0.806, 0.117, 0.28],
    [-0.661, 0.218, 0.284],
    [-0.484, 0.259, 0.297],
    [-0.327, 0.249, 0.319],
    [-0.209, 0.181, 0.342],
    [-0.143, 0.123, 0.352],
  ];
  loft(g, 40, 26, (t) => {
    const [z, w, y] = spline(sections, t),
      center = new V(0, y, z);
    return {
      center,
      rim: (a) => {
        const point = new V(cos(a) * w, y + w * 0.938 * sin(a), z);
        const edge = 0.015 * sin(a * 7 + z * 16);
        const c = dye(ink, amber, smooth(0.304, 0.343, t + edge) * smooth(0.678, 0.629, t + edge));
        const color = dye(c, ivory, smooth(0.256, 0.204, t + edge));
        return {
          point,
          skin: weights(abdomen, 'Body', smooth(0.731, 0.998, t)),
          color,
          uv: [z, point.y],
          finish: [29, point.x],
        };
      },
    };
  });
  function pile(at, width, height, length, skin, fill) {
    const start = g.p.length;
    bead(g, at, width, height, length, skin, fill, { steps: 18, n: 28 });
    for (let i = start; i < g.p.length; i++) {
      const p = g.p[i];
      g.uv[i] = [p.z, p.y];
      g.finish[i] = [29, p.x];
    }
  }
  pile([0, 0.394, 0.052], 0.272, 0.264, 0.342, 'Body', (t, a, p) => {
    const belt = smooth(0.117, 0.161, p.z) * smooth(0.347, 0.311, p.z);
    return dye(jet, dye(amber, yellow, t), belt);
  });
  pile([0, 0.408, 0.424], 0.242, 0.209, 0.206, face, (t, a) => wash(jet, 0.965 + 0.477 * t));
  for (const s of sides) {
    lens(g, [s * 0.166, 0.416, 0.507], 0.111, 0.142, 0.094, face, [s * 0.69, 0.086, 0.761], { hive: true });
    bead(g, [s * 0.044, 0.317, 0.601], 0.039, 0.042, 0.037, face, umber, { slot: 3, n: 8 });
    const key = b.joint('Antenna' + s, [s * 0.073, 0.516, 0.58], face);
    sweep(
      g,
      [
        [s * 0.073, 0.516, 0.58, 0.016],
        [s * 0.092, 0.647, 0.638, 0.013],
        [s * 0.183, 0.691, 0.717, 0.009],
        [s * 0.265, 0.633, 0.816, 0.006],
      ],
      key,
      (t, a) => dye(jet, umber, 0.236 + 0.127 * sin(111 * t)),
      { n: 7, steps: 14, slot: 3 },
    );
    bead(g, [s * 0.266, 0.633, 0.816], 0.013, 0.016, 0.017, key, nose, { n: 7, steps: 5 });
    for (let j = 0; j < 3; j++) {
      const dz = 0.199 - 0.178 * j;
      const row = [
        [0.14, 0.318, dz, 0.034],
        [j === 1 ? 0.32 : 0.258, j === 1 ? 0.183 : 0.233, dz - 0.051, 0.027],
        [
          j === 1 ? 0.414 : 0.322,
          j === 1 ? 0.092 : 0.164,
          dz + (j === 0 ? 0.121 : j === 1 ? 0.018 : -0.161),
          0.032,
        ],
        [
          j === 1 ? 0.417 : 0.29,
          j === 1 ? 0.029 : 0.058,
          dz + (j === 0 ? 0.176 : j === 1 ? -0.069 : -0.309),
          0.022,
        ],
        [
          j === 1 ? 0.445 : 0.284,
          j === 1 ? 0.021 : 0.038,
          dz + (j === 0 ? 0.259 : j === 1 ? -0.152 : -0.379),
          0.008,
        ],
      ];
      const key = b.joint('Leg' + j + '_' + s, [s * 0.14, 0.317, dz], 'Body');
      sweep(
        g,
        row.map(([x, y, z, r]) => [x * s, y, z, r]),
        key,
        (t, a) => dye(jet, umber, 0.325 + 0.214 * cos(62 * t)),
        { axis: axisY, n: 8, steps: 18, slot: 3 },
      );
      if (j === 2) {
        const center = new V(s * 0.328, 0.143, -0.344);
        bead(
          g,
          center,
          0.074,
          0.091,
          0.106,
          key,
          (t, a) => dye(amber, yellow, 0.373 + 0.344 * sin(a * 4 + t)),
          { steps: 9, n: 14, slot: 0 },
        );
        for (let k = 0; k < 18; k++) {
          const a = 2.397 * k;
          const seed = center
            .clone()
            .add(new V(s * 0.063, 0.071 * cos(a) * (1 - k / 32), 0.088 * sin(a) * (1 - k / 32)));
          bead(g, seed, 0.013, 0.016, 0.014, key, k % 3 ? yellow : amber, { n: 6, steps: 4, slot: 3 });
        }
      }
    }
    for (const rear of [true, false]) beeWing(b, s, rear);
  }
  sweep(
    g,
    [
      [0, 0.318, 0.59, 0.024],
      [0, 0.274, 0.68, 0.018],
      [0, 0.173, 0.737, 0.014],
      [0, 0.133, 0.742, 0.005],
    ],
    face,
    umber,
    { n: 7, steps: 10 },
  );
  // Small clumps at the edge of the thorax catch light outside the
  // silhouette. Keep the outer cuticle clean around the eyes.
  for (let j = 0; j < 139; j++) {
    const a = 2.397 * j,
      u = (j + 0.5) / 139,
      v = 2 * u - 1;
    const w = Math.sqrt(1 - v * v),
      n = new V(cos(a) * w, sin(a) * w, v);
    const p = new V(n.x * 0.267, 0.394 + 0.255 * n.y, 0.052 + 0.331 * n.z);
    const q = p
      .clone()
      .addScaledVector(n, 0.017 + 0.008 * sin(a * 3))
      .addScaledVector(axisZ, -0.043);
    const root = p.clone().addScaledVector(n, -0.022);
    const bright = p.z > 0.137 && p.z < 0.337;
    sweep(
      g,
      [
        [...root.toArray(), 0.011],
        [...p.toArray(), 0.007],
        [...q.toArray(), 0.0008],
      ],
      'Body',
      (t) => dye(bright ? amber : ink, bright ? yellow : umber, 0.493 * t),
      { steps: 3, n: 4, slot: 0 },
    );
  }
  b.add('Idle', 1.087, 134, (fr, u, beat) => {
    fr.offset('Body', 0, 0.023 * sin(beat * 2) + 0.006 * cos(beat * 7), 0);
    fr.spin('Body', -0.116 + 0.063 * sin(beat), 0.084 * cos(beat), 0.067 * sin(beat * 2));
    fr.spin('Head', 0.126 * cos(beat), 0.105 * sin(2 * beat));
    fr.spin('Abdomen', 0.145 * sin(beat + 0.247));
    for (const s of sides) {
      const up = beat * 7 + s * 0.023;
      fr.spin('Wing' + s, 0.233 * cos(up), s * (0.218 + 0.219 * cos(up)), s * (0.469 + 0.703 * sin(up)));
      fr.spin(
        'Fan' + s,
        0.226 * cos(up - 0.176),
        s * (0.084 + 0.159 * cos(up)),
        s * (0.309 + 0.686 * sin(up - 0.096)),
      );
      fr.spin('Antenna' + s, 0.067 * sin(beat * 3 + s), s * 0.122 * cos(beat * 3));
      for (let j = 0; j < 3; j++)
        fr.spin('Leg' + j + '_' + s, 0.076 * cos(beat * 2 + j), 0, s * 0.097 * sin(beat * 2 - j));
    }
  });
  return b;
}
export const insects = ['bee'];
export function makeInsect(id) {
  return bee();
}

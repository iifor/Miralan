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
  mix,
  smooth,
  dye,
  wash,
  rgb,
  sides,
  cos,
  sin,
  abs,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna, pulse } from './rig.mjs';
import {
  ink,
  amber,
  gold,
  honey,
  jade,
  deep,
  foam,
  red,
  brass,
  umber,
  rim,
  setting,
  iris,
  charm,
  random,
} from './charm.mjs';

export const ores = ['oreSpirit'];
const body = 'Body',
  head = 'Head';
const bronze = rgb(0xb96c27),
  verdigris = rgb(0x246365),
  bottle = rgb(0x14525e),
  azure = rgb(0x459ade);
const aqua = rgb(0x47d9cc),
  cyan = rgb(0x9cfbdd),
  midnight = rgb(0x233143),
  lapis = rgb(0x125379);
const beryl = rgb(0x21a077);
const antique = (u, a) =>
  dye(verdigris, bronze, 0.477 + 0.124 * sin(a * 5 + 7 * u) + 0.217 * cos(2 * a + 8 * u));
function crystal(g, at, axis, size, r, bind, tint, seed, pyrite = false) {
  const rand = random(seed),
    q = xyz(at),
    up = xyz(axis).normalize();
  const right = up.clone().cross(axisZ).normalize(),
    fwd = right.clone().cross(up);
  const n = pyrite ? 4 : 6;
  const theta = tau * rand();
  const rings = [];
  const slopes = Array.from({ length: n }, () => rand() - 0.5);
  for (const [k, aspect] of pyrite
    ? [
        [0, 0.93],
        [0.057, 1],
        [0.892, 1],
        [1, 0.84],
      ]
    : [
        [0, 0.75],
        [0.264, 0.968],
        [0.708, 1],
        [0.736, 0.931],
        [1, 0.081],
      ]) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const angle = theta + (tau * i) / n;
      const width = aspect * r;
      const p = q
        .clone()
        .addScaledVector(right, width * cos(angle))
        .addScaledVector(fwd, width * sin(angle))
        .addScaledVector(up, (k + (k === 0.708 || k === 0.736 ? 0.123 : 0.019) * slopes[i]) * size);
      row.push(p);
    }
    rings.push(row);
  }
  const tip = rings
    .at(-1)
    .map((p, i) =>
      g.vertex(p, tint, bind, [cos((tau * i) / n), sin((tau * i) / n)], [pyrite ? 15 : 47, 0.96]),
    );
  for (let j = 2; j < n; j++) g.face(tip[0], tip[j - 1], tip[j]);
  // Facets have distinct normals and a second, very narrow bevel.
  for (let j = 1; j < rings.length; j++) {
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const edge = j > rings.length - 3;
      const hi = pyrite
        ? dye(gold, honey, 0.242 + 0.354 * rand())
        : dye(
            wash(tint, 0.829 + 0.285 * cos(j * 0.081 + i * 1.75)),
            cyan,
            edge ? 0.066 + 0.539 * rand() : 0.194 * rand(),
          );
      const add = (row, col, u) => {
        const light = row / (rings.length - 1);
        const pigment = dye(pyrite ? brass : deep, hi, 0.213 + 0.733 * light ** 0.816);
        return g.vertex(rings[row][col], pigment, bind, [u, light], [pyrite ? 15 : 47, edge ? 0.977 : 0.718]);
      };
      const a = add(j - 1, i, 0),
        b = add(j - 1, k, 1),
        c = add(j, i, 0),
        d = add(j, k, 1);
      g.face(a, b, c);
      g.face(b, d, c);
    }
  }
}
function vein(b) {
  const { g } = b;
  const main = [
    [-0.072, 0.775, -0.081, 0.834, 0.143, -0.231, -0.124, beryl],
    [0.167, 0.761, -0.129, 0.617, 0.142, 0.437, -0.273, lapis],
    [-0.258, 0.688, -0.201, 0.46, 0.113, -0.811, -0.428, azure],
    [-0.161, 0.719, 0.093, 0.389, 0.078, -0.161, 0.631, foam],
    [0.084, 0.738, 0.181, 0.349, 0.111, 0.25, 0.266, beryl],
    [0.041, 0.712, -0.384, 0.346, 0.11, -0.248, -0.633, lapis],
    [-0.367, 0.604, 0.041, 0.296, 0.089, -0.797, 0.107, aqua],
    [0.357, 0.649, 0.023, 0.223, 0.092, 0.883, 0.186, aqua],
  ];
  for (const [i, [x, y, z, h, r, u, w, tint]] of main.entries())
    crystal(g, [x, y, z], [u, 1, w], h, r, body, tint, 9321 + i);
  const rand = random(13906);
  for (let i = 0; i < 53; i++) {
    const a = (tau * i) / 53,
      x = cos(a),
      z = sin(a),
      big = i % 3 !== 0;
    const r = 0.021 + 0.051 * rand(),
      size = big ? 0.057 + 0.083 * rand() : 0.132 + 0.234 * rand();
    const k = rand(),
      tint = [bottle, azure, beryl, aqua, lapis][Math.floor(rand() * 5)];
    crystal(
      g,
      [(0.212 + 0.126 * k) * x, 0.776 - 0.062 * k, (0.273 + 0.159 * k) * z - 0.078],
      [x * 0.83, 1, z * 0.764],
      size,
      r,
      body,
      big ? gold : tint,
      733 + i,
      big,
    );
  }
}
function carapace(b) {
  const { g } = b;
  const bins = [
    [0.173, 0.069, 0.134],
    [0.241, 0.374, 0.49],
    [0.376, 0.493, 0.633],
    [0.424, 0.539, 0.676],
    [0.467, 0.562, 0.682],
    [0.503, 0.531, 0.669],
    [0.563, 0.513, 0.653],
    [0.651, 0.461, 0.586],
    [0.769, 0.34, 0.447],
    [0.831, 0.201, 0.287],
    [0.844, 0.03, 0.061],
  ];
  loft(g, 35, 60, (t) => {
    const [y, w, h] = spline(bins, t),
      center = new V(0, y, -0.073);
    return {
      center,
      rim: (a) => {
        const point = new V(w * cos(a), y + 0.017 * sin(8 * a) * sin(Math.PI * t), -0.073 + h * sin(a));
        const color = t < 0.332 ? dye(bronze, brass, t * 2) : dye(bottle, lapis, smooth(0.57, 0.877, t));
        return { point, color, skin: body, uv: [point.x, point.z], finish: [53, t] };
      },
    };
  });
  for (const u of [0.281, 0.34, 0.427, 0.464]) {
    const [y, w, h] = spline(bins, u);
    const rows = Array.from({ length: 65 }, (_, i) => {
      const a = (tau * i) / 64;
      return [
        (w + 0.007) * cos(a),
        y + 0.017 * sin(8 * a) * sin(Math.PI * u),
        -0.073 + (h + 0.007) * sin(a),
        u === 0.427 ? 0.021 : 0.013,
      ];
    });
    sweep(g, rows, body, u === 0.34 ? honey : gold, { steps: 64, axis: axisY, n: 8, slot: 15, cap: false });
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * tau,
      x = cos(a),
      z = sin(a);
    const p = [0.56 * x, 0.458, -0.073 + 0.682 * z];
    setting(g, p, [x, 0.031, z], i % 2 ? 0.023 : 0.034, 0.025, 0.015, body, i % 2 ? gold : jade, {
      n: 10,
      steps: 6,
      rim: 0.006,
    });
  }
  vein(b);
}

function beast(b) {
  const { g } = b;
  b.joint(head, [0, 0.423, 0.554], body);
  const snout = b.joint('Jaw', [0, 0.438, 0.879], head);
  const hold = (p) => weights(body, head, smooth(0.321, 0.641, p.z));
  sweep(
    g,
    [
      [0, 0.317, 0.246, 0.084],
      [0, 0.334, 0.48, 0.151],
      [0, 0.439, 0.681, 0.144],
      [0, 0.503, 0.814, 0.171],
      [0, 0.529, 0.96, 0.113],
    ],
    hold,
    antique,
    { steps: 21, n: 18, slot: 54 },
  );
  const bins = [
    [0.688, 0.571, 0.088, 0.109],
    [0.763, 0.571, 0.204, 0.206],
    [0.89, 0.596, 0.291, 0.261],
    [1.013, 0.609, 0.283, 0.243],
    [1.135, 0.592, 0.224, 0.171],
    [1.237, 0.579, 0.198, 0.127],
    [1.328, 0.561, 0.146, 0.08],
    [1.365, 0.548, 0.016, 0.021],
  ];
  const smile = (z) => 0.411 + 0.31 * (z - 0.961) + 0.043 * smooth(1.103, 0.941, z);
  loft(g, 37, 40, (t) => {
    const [z, y, w, h] = spline(bins, t);
    return {
      center: new V(0, y, z),
      rim: (a) => {
        const v = sin(a),
          x = cos(a);
        const lower = y - (y - smile(z) - 0.006) * max(0.0, -v) ** 0.633;
        const point = new V(x * w, v >= 0 ? y + h * v : mix(y + h * v, lower, smooth(0.932, 1.186, z)), z);
        let color = dye(bronze, honey, 0.437 + 0.335 * v + 0.211 * sin(5 * a + 11 * t));
        color = dye(color, bottle, 0.382 * smooth(0.266, 0.688, v) * smooth(0.632, 0.316, t));
        color = dye(color, brass, 0.595 * smooth(-0.562, -0.978, v));
        return { point, color, skin: head, finish: [54, t] };
      },
    };
  });
  loft(g, 29, 34, (t) => {
    const [z, y, w, h] = spline(bins, 0.261 + 0.736 * t);
    const joint = smooth(0, 0.241, t);
    const r = 0.874 * w * (0.104 + 0.893 * joint);
    const center = new V(0, smile(z) - 0.023, z - 0.016);
    return {
      center,
      rim: (a) => {
        const v = sin(a);
        const depth = v > 0 ? 0.088 * (1 - 0.693 * smooth(0.721, 1, t)) : 0.41 * h;
        const point = center.clone().add(new V(cos(a) * r, depth * v * (0.137 + 0.857 * joint), 0));
        let color = dye(amber, honey, smooth(-0.781, -0.328, v));
        color = dye(color, umber, smooth(-0.114, 0.139, v));
        return { point, color, skin: snout, finish: [54, 0.129] };
      },
    };
  });
  setting(g, [0, 0.822, 1.047], [0, 0.812, 0.421], 0.046, 0.086, 0.021, head, jade, { rim: 0.011 });
  for (const s of sides) {
    const q = [0.241 * s, 0.641, 1.082],
      n = new V(0.754 * s, 0.023, 0.696).normalize();
    setting(g, q, n, 0.124, 0.114, 0.037, head, deep, { metal: gold, rim: 0.011, n: 19 });
    iris(g, xyz(q).addScaledVector(n, 0.023), n, 0.093, 0.086, 0.051, head, {
      color: aqua,
      tilt: 0.142 * s,
      slot: 51,
    });
    setting(g, [s * 0.106, 0.658, 1.288], [s * 0.39, 0.829, 0.621], 0.034, 0.021, 0.011, head, ink, {
      slot: 5,
      rim: 0.007,
    });
    const horn = [
      [0.147, 0.721, 0.872, 0.087],
      [0.22, 0.788, 0.802, 0.081],
      [0.301, 0.802, 0.73, 0.056],
      [0.327, 0.867, 0.616, 0.042],
      [0.293, 0.938, 0.582, 0.019],
      [0.298, 0.959, 0.517, 0.001],
    ];
    const brow = [
      [0.086, 0.699, 1.124, 0.012],
      [0.14, 0.768, 1.071, 0.047],
      [0.24, 0.764, 1.012, 0.041],
      [0.32, 0.756, 0.94, 0.023],
      [0.337, 0.807, 0.877, 0.017],
      [0.293, 0.823, 0.852, 0.006],
    ];
    const tuft = [
      [0.178, 0.487, 1.121, 0.013],
      [0.217, 0.498, 1.092, 0.029],
      [0.314, 0.552, 1.019, 0.031],
      [0.379, 0.56, 0.891, 0.021],
      [0.391, 0.51, 0.821, 0.007],
    ];
    for (const rows of [horn, brow, tuft]) {
      const tone =
        rows === horn
          ? (t, a) => dye(bottle, aqua, t)
          : rows === brow
            ? (t, a) => dye(amber, bronze, 0.426 - 0.421 * cos(a))
            : antique;
      sweep(
        g,
        rows.map(([x, ...q]) => [s * x, ...q]),
        head,
        tone,
        { n: 12, steps: 17, axis: axisY, slot: rows === horn ? 46 : 54 },
      );
    }
    const gate = b.joint('Ribbon' + s, [s * 0.184, 0.534, 1.161], head);
    const cord = [
      [0.184, 0.534, 1.161, 0.017],
      [0.26, 0.447, 1.133, 0.016],
      [0.276, 0.377, 1.047, 0.013],
      [0.267, 0.337, 0.977, 0.011],
    ];
    sweep(
      g,
      cord.map(([x, ...q]) => [s * x, ...q]),
      gate,
      red,
      { n: 7, steps: 13, axis: axisX, slot: 15, shine: 0.318 },
    );
    charm(b, 'Drop' + s, [s * 0.267, 0.337, 0.977], gate, 0.791);
  }
}
function toes(b) {
  const { g } = b;
  for (const s of sides)
    for (const front of [true, false]) {
      const key = (front ? 'Arm' : 'Hip') + s,
        end = (front ? 'Claw' : 'Foot') + s;
      const z = front ? 0.282 : -0.338;
      const anchor = [s * 0.291, 0.339, z];
      b.joint(key, anchor, body);
      const q = new V(s * 0.593, 0.139, z + (front ? 0.071 : -0.112));
      b.joint(end, q, key);
      const rows = [
        [...anchor, 0.076],
        [s * 0.422, 0.279, z, 0.108],
        [s * 0.49, 0.181, z - 0.039, 0.119],
        [s * 0.551, 0.153, q.z, 0.091],
        [...q.toArray(), 0.069],
      ];
      sweep(g, rows, key, antique, { steps: 14, n: 13, axis: axisZ, slot: 54 });
      rim(g, q, new V(s, -0.263, front ? 0.581 : -0.661), 0.105, 0.022, key, gold);
      const palm = q.clone().add(new V(0.057 * s, -0.035, front ? 0.069 : -0.049));
      bead(g, palm, 0.118, 0.081, 0.104, end, antique, { n: 13, steps: 8, slot: 54 });
      for (let j = 0; j < 3; j++) {
        const p = palm.clone().add(new V((j - 1) * 0.067 * s, -0.019, front ? 0.061 : -0.051));
        const tip = p.clone().add(new V(s * 0.056, -0.054, (front ? 1 : -1) * (0.131 - 0.039 * abs(j - 1))));
        sweep(
          g,
          [
            [...p.toArray(), 0.034],
            [...p.clone().lerp(tip, 0.55).addScaledVector(axisY, 0.013).toArray(), 0.025],
            [...tip.toArray(), 0.002],
          ],
          end,
          (t) => dye(brass, honey, t),
          { steps: 7, n: 7, axis: axisX, slot: 15 },
        );
      }
    }
  const tail = b.joint('Tail', [0, 0.332, -0.606], body);
  sweep(
    g,
    [
      [0, 0.349, -0.493, 0.111],
      [0, 0.278, -0.72, 0.082],
      [0, 0.31, -0.878, 0.052],
      [0, 0.432, -0.921, 0.048],
      [0, 0.489, -0.866, 0.027],
      [0, 0.469, -0.8, 0.005],
    ],
    tail,
    antique,
    { n: 11, steps: 17, slot: 54 },
  );
}

function hover(b) {
  b.add('Idle', 5.087, 138, (f, u, w) => {
    const turn = sin(w),
      pad = w * 2,
      dip = 0.717 * cos(pad);
    f.spin(body, 0.076 * dip, 0.089 * turn, 0.049 * sin(pad + 0.461));
    f.spin(head, -0.124 * dip + 0.127 * pulse(u, 0.516, 0.124), -0.298 * turn, 0.084 * sin(w * 3));
    f.spin('Jaw', 0.082 * pulse(u, 0.577, 0.153));
    f.spin('Tail', 0.106 * sin(pad), 0.35 * sin(pad + 0.431));
    f.size('Lids', 1, 1 - 0.985 * max(pulse(u, 0.317, 0.022), pulse(u, 0.842, 0.029)), 1);
    for (const s of sides) {
      f.spin('Ribbon' + s, 0.178 * cos(pad + 0.116 * s), 0.14 * sin(pad), 0.079 * sin(w * 3) * s);
      f.spin('Drop' + s, -0.092 * cos(pad - 0.523), -0.112 * sin(pad), 0.21 * sin(w * 3 - 0.831 * s));
      for (const front of [true, false]) {
        const phase = pad + 0.73 * s + (front ? 0 : Math.PI);
        const x = cos(phase),
          y = sin(phase);
        f.spin((front ? 'Arm' : 'Hip') + s, 0.197 * x, 0.323 * y * s, (0.157 * x - 0.138) * s);
        f.spin((front ? 'Claw' : 'Foot') + s, 0.206 * y, 0.192 * x * s, 0.169 * sin(phase + 0.632));
      }
    }
  });
}
export function makeOre(id) {
  const b = new Fauna(id, [0, 0.446, -0.034], { modelHeight: 1.602, datum: 0 });
  carapace(b);
  beast(b);
  toes(b);
  hover(b);
  return b;
}

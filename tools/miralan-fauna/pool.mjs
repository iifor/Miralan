// A spring's wandering messenger. Paired butterfly lobes and the flowing
// fins of a veil-tail. The water-lily sits in a small chased gold setting.
import {
  V,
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
  rgb,
  sides,
  cos,
  sin,
  abs,
  hypot,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna } from './rig.mjs';
import { brown, amber, gold, honey, jade, foam, pearl, blossom, rim, setting, iris } from './charm.mjs';
import { silk, stations, petal } from './veils.mjs';
export const springs = ['springSpirit'];
const scarlet = rgb(0xf72a19),
  milk = rgb(0xfff4dd),
  orange = rgb(0xff6716),
  coral = rgb(0xf45a69),
  blue = rgb(0x3f8eab);
const glass = rgb(0x9adee4),
  lilac = rgb(0xeeabd8),
  carmine = rgb(0xd13338),
  breeze = rgb(0x3abcb3);
const body = 'Body',
  head = 'Head',
  tail = 'Caudal';

function fish(b) {
  const { g } = b;
  b.joint(head, [0, 0.572, 0.316], body);
  b.joint(tail, [0, 0.472, -0.331], body);
  b.joint('Lip', [0, 0.552, 0.753], head);
  const bins = [
    [0.764, 0.553, 0.016, 0.022],
    [0.749, 0.563, 0.097, 0.084],
    [0.683, 0.597, 0.167, 0.172],
    [0.582, 0.618, 0.235, 0.244],
    [0.424, 0.615, 0.279, 0.298],
    [0.266, 0.589, 0.328, 0.396],
    [0.079, 0.552, 0.364, 0.433],
    [-0.154, 0.511, 0.338, 0.384],
    [-0.352, 0.491, 0.246, 0.298],
    [-0.529, 0.479, 0.134, 0.184],
    [-0.66, 0.484, 0.083, 0.092],
    [-0.731, 0.482, 0.038, 0.048],
  ];
  loft(g, 54, 49, (t) => {
    const [z, y, w, h] = spline(bins, t);
    const center = new V(0, y, z);
    return {
      center,
      rim: (a) => {
        const x = cos(a),
          v = sin(a);
        const point = new V(w * x, y + h * v, z);
        const skin =
          z > 0
            ? weights(body, head, smooth(0.148, 0.491, z))
            : weights(body, tail, smooth(-0.227, -0.573, z));
        let color = dye(milk, foam, smooth(-0.447, -1, v) * 0.287);
        const patch = sin(10 * z + 2.631 * x) + 0.372 * sin(7 * a + 5 * z) + 0.208 * sin(42 * z - 4 * a);
        const lacquer = smooth(-0.204, 0.384, patch) * smooth(-0.885, 0.115, v);
        const mark = smooth(0.201, 0.154, hypot(point.x * 1.25, z - 0.561)) * smooth(-0.041, 0.533, v);
        color = dye(color, dye(scarlet, orange, smooth(0.557, -0.243, v)), max(mark, lacquer));
        return { point, skin, color, uv: [z, x], finish: [48, v] };
      },
    };
  });
  for (const s of sides) {
    const gaze = [s * 0.748, 0.079, 0.693];
    const p = new V(s * 0.16, 0.661, 0.614);
    setting(g, p, gaze, 0.106, 0.109, 0.06, head, carmine, { metal: amber, rim: 0.01, slot: 40 });
    const eye = p.clone().addScaledVector(xyz(gaze), 0.034);
    iris(g, eye, gaze, 0.094, 0.094, 0.066, head, { color: jade, slot: 52 });
    // Paired gill covers, inset with gold and a small bead of water.
    const q = [s * 0.263, 0.577, 0.372];
    const up = new V(s * 0.917, 0.089, 0.388).normalize();
    setting(g, q, up, 0.139, 0.184, 0.068, head, orange, { slot: 40, metal: gold, rim: 0.007, n: 22 });
    for (let j = 0; j < 3; j++) {
      const side = new V(s * 0.403, 0, -0.917).normalize();
      const r = 0.084 + 0.019 * j;
      const wave = Array.from({ length: 16 }, (_, i) => {
        const a = mix(-2.031, 1.433, i / 15);
        const point = xyz(q).addScaledVector(up, 0.07 * Math.sqrt(max(0, 1 - (r / 0.139) ** 2)) - 0.004);
        point.addScaledVector(side, cos(a) * r).addScaledVector(axisY, sin(a) * r * 1.312);
        return [...point.toArray(), 0.003 + 0.002 * sin(i * 0.207)];
      });
      sweep(g, wave, head, j === 2 ? gold : amber, { steps: 15, n: 6, axis: up, slot: 15 });
    }
    const oval = xyz(q).addScaledVector(up, 0.07);
    setting(g, oval, up, 0.034, 0.048, 0.019, head, jade, { rim: 0.006 });
  }
  const lip = new V(0, 0.551, 0.76);
  bead(g, lip, 0.056, 0.018, 0.013, 'Lip', brown, { n: 22, steps: 11, slot: 5 });
  const ring = Array.from({ length: 29 }, (_, i) => {
    const a = (i * tau) / 28,
      x = 0.061 * cos(a);
    return [
      x,
      0.551 + 0.022 * sin(a) + 0.008 * cos(2 * a),
      0.773 - 0.019 * cos(a) ** 2,
      0.011 + 0.002 * sin(3 * a + 0.9),
    ];
  });
  sweep(g, ring, 'Lip', (t, a) => dye(blossom, carmine, 0.427 + 0.231 * cos(a)), {
    axis: axisZ,
    n: 10,
    steps: 28,
    slot: 40,
    cap: false,
  });
}

function lily(b) {
  const { g } = b;
  const center = new V(0, 0.916, 0.334);
  const flower = b.joint('Bloom', center, head);
  rim(g, center, axisY, 0.122, 0.018, head, gold, { m: 26 });
  bead(g, center, 0.146, 0.038, 0.137, head, jade, { slot: 46, n: 17, steps: 7 });
  for (let i = 0; i < 15; i++) {
    const tall = i >= 8;
    const a = tall ? ((i - 8) * tau) / 7 + 0.367 : (i * tau) / 8;
    const d = tall ? 0.111 : 0.219;
    const q = new V(d * cos(a), tall ? 0.228 : 0.112 + 0.037 * sin(4.56 * i), d * sin(a));
    petal(g, center, q, tall ? 0.072 : 0.082, flower, tall ? milk : blossom, tall ? blossom : milk, {
      curl: -0.043,
    });
  }
  for (let i = 0; i < 10; i++) {
    const p = new V(
      0.056 * cos((i * tau) / 10),
      1.097 + 0.024 * sin(4 * i),
      0.334 + 0.056 * sin((i * tau) / 10),
    );
    sweep(
      g,
      [
        [...center.toArray(), 0.009],
        [...p.toArray(), 0.004],
      ],
      flower,
      honey,
      { steps: 4, n: 5, slot: 15 },
    );
    bead(g, p, 0.012, 0.02, 0.012, flower, gold, { slot: 15, n: 7, steps: 4 });
  }
  setting(g, [0, 1.097, 0.334], axisY, 0.031, 0.031, 0.069, flower, jade, { rim: 0.006 });
  for (const s of sides) {
    const a = [s * 0.102, 0.536, 0.707];
    const rows = [
      [0.093, 0.551, 0.704, 0.017],
      [0.136, 0.522, 0.775, 0.013],
      [0.254, 0.479, 0.821, 0.011],
      [0.311, 0.379, 0.768, 0.009],
      [0.338, 0.311, 0.699, 0.007],
      [0.428, 0.276, 0.716, 0.006],
      [0.469, 0.322, 0.751, 0.004],
      [0.451, 0.343, 0.771, 0.003],
    ];
    const tendril = b.joint('Barbel' + s, a, head);
    const drop = b.joint('Drop' + s, [s * 0.313, 0.377, 0.777], tendril);
    sweep(
      g,
      rows.map(([x, ...q]) => [x * s, ...q]),
      (p, t) => weights(tendril, drop, smooth(0.331, 0.547, t)),
      (t) => dye(amber, honey, t),
      { n: 7, steps: 27, axis: axisY, slot: 15 },
    );
    bead(g, [0.444 * s, 0.345, 0.771], 0.021, 0.021, 0.022, drop, glass, {
      n: 10,
      steps: 7,
      slot: 46,
      shine: 0.99,
    });
  }
}
function veils(b) {
  const { g } = b;
  for (const s of sides) {
    // Paired upper and lower lobes of each half of the caudal fan.
    const base = b.joint('Veil0_' + s, [0.024 * s, 0.487, -0.635], tail);
    const keys = [base];
    for (let i = 1; i <= 5; i++)
      keys.push(
        b.joint('Veil' + i + '_' + s, [s * (0.022 + 0.102 * i), 0.48, -0.637 - i * 0.194], keys[i - 1]),
      );
    const tone = (u, v) => {
      const band = 0.183 * sin(19.3 * v + u * 3.08) + 0.131 * sin(27 * v - 6.27 * u);
      let hue = dye(scarlet, honey, smooth(0.061, 0.677, u + band));
      hue = dye(hue, pearl, smooth(0.414, 0.713, u + 0.351 * band));
      hue = dye(hue, glass, smooth(0.637, 0.969, u) * (0.963 - 0.573 * v));
      hue = dye(hue, breeze, smooth(0.933, 0.998, u) * 0.792);
      return hue;
    };
    const membrane = (u, v) => {
      const wedge = 2 * v - 1,
        crest = sin(v * 13 * tau);
      const k = 0.022 + 0.963 * u;
      const d = u * (0.937 - 0.379 * abs(wedge) ** 3 + 0.094 * sin(9 * v + 0.235) + 0.006 * crest);
      const h = 0.009 * crest * u + 0.089 * sin(9 * v + 1.6 * u);
      return new V(
        s * (0.024 + 0.56 * d + 0.145 * sin(u * 3.61) * cos(4 * v) + h * u),
        0.487 + wedge * k * (0.491 + 0.198 * u) - 0.071 * d + 0.062 * sin(3.14 * d),
        -0.64 - d + 0.084 * u * wedge + 0.087 * sin(v * 4.32) * u,
      );
    };
    silk(g, membrane, tone, (u) => stations(keys, u), {
      u: 24,
      v: 65,
      folds: 13,
      rim: 0,
      edge: milk,
      flip: s < 0,
    });
    const rib = b.joint('Pectoral' + s, [s * 0.301, 0.472, 0.242], body);
    const wrist = b.joint('Fan' + s, [s * 0.487, 0.433, 0.059], rib);
    const fin = (u, v) => {
      const spread = u * (0.473 + 0.453 * sin(v * Math.PI) ** 0.694);
      const vein = 0.009 * sin(v * 8 * tau) * u;
      return new V(
        s * (0.291 + 0.566 * spread + 0.019 * v - 0.031 * u * v),
        0.468 - 0.137 * u + 0.139 * u * v + 0.117 * sin(u * 4.31) - 0.076 * (1 - v) * u + vein,
        0.242 + (0.021 + 0.621 * u) * (v - 0.5) - 0.513 * u + 0.071 * sin(4.1 * u) * v,
      );
    };
    silk(g, fin, tone, (u) => weights(rib, wrist, smooth(0.046, 0.732, u)), {
      u: 23,
      v: 40,
      folds: 8,
      flip: s < 0,
      edge: milk,
      rim: 0,
    });
    const pelvic = b.joint('Streamer' + s, [s * 0.114, 0.249, 0.196], body);
    const tassel = b.joint('Frill' + s, [s * 0.246, 0.023, -0.152], pelvic);
    const flutter = (u, v) =>
      new V(
        s * (0.113 + 0.163 * sin(2.147 * u) + 0.104 * u * v + 0.007 * sin(tau * 4 * v) * u),
        0.249 - 0.436 * u + 0.031 * sin(6.414 * u) + 0.07 * v * u,
        0.196 - 0.858 * u + 0.625 * sin(2.987 * u) * (0.37 - 0.397 * v),
      );
    silk(g, flutter, tone, (u) => weights(pelvic, tassel, smooth(0.244, 0.63, u)), {
      u: 23,
      v: 18,
      folds: 4,
      rim: 0,
    });
  }
  const crest = b.joint('Dorsal', [0, 0.905, -0.053], body);
  const fan = (u, v) =>
    new V(
      0.041 * u * sin(9.37 * v + 1.64 * u) + 0.008 * sin(tau * 9 * v),
      0.817 + 0.081 * sin(3.14 * v) + u * (0.383 - 0.129 * v) * sin(0.061 + v * 3) ** 0.684 - 0.115 * v * v,
      0.234 - 0.547 * v - u * (0.233 + 0.051 * v),
    );
  silk(g, fan, (u, v) => dye(dye(carmine, gold, v), milk, smooth(0.469, 1, u)), crest, {
    u: 17,
    v: 48,
    folds: 11,
    rim: 0,
    edge: gold,
  });
}

function glide(b) {
  b.add('Idle', 4.34, 152, (f, u, w) => {
    const beat = 4 * w,
      stroke = sin(beat),
      dip = cos(w * 2);
    f.spin(body, 0.106 * dip, 0.051 * stroke, 0.096 * sin(beat * 0.5));
    f.offset(body, 0.02 * cos(beat), 0.028 * cos(w * 2), 0);
    f.spin(head, -0.128 * dip, -0.109 * stroke, 0.037 * cos(w * 3));
    f.size('Lip', 1, 0.787 + 0.252 * sin(w * 7), 1);
    f.offset('Lip', 0, -0.002 * cos(w * 7), 0.004 * sin(w * 7));
    f.spin('Bloom', 0.127 * cos(beat - 0.44), 0.013, 0.086 * sin(2 * w));
    f.spin('Dorsal', -0.063 * stroke, 0, 0.169 * cos(beat - 1.18));
    f.spin(tail, 0.11 * cos(beat - 0.861), 0.237 * sin(beat - 0.791), 0.137 * sin(beat - 1.142));
    for (const s of sides) {
      f.spin(
        'Pectoral' + s,
        -0.189 * cos(beat),
        s * 0.171 * sin(beat),
        s * (0.156 + 0.373 * sin(beat + 0.541)),
      );
      f.spin('Fan' + s, 0.113 * sin(beat), s * 0.107 * cos(beat), s * 0.383 * sin(beat - 0.678));
      f.spin('Barbel' + s, 0.172 * cos(beat + 0.88), s * 0.123 * sin(beat), s * 0.107 * sin(w * 3));
      f.spin('Drop' + s, 0.116 * sin(beat), s * 0.07 * cos(beat), s * 0.139 * cos(w * 4));
      f.spin(
        'Streamer' + s,
        -0.099 + 0.151 * sin(beat - 0.442),
        s * 0.15 * sin(beat - 1.8),
        s * 0.096 * sin(w),
      );
      f.spin('Frill' + s, 0.202 * sin(beat - 1.679), 0.14 * cos(beat - 0.88));
      for (let i = 0; i <= 5; i++) {
        const weight = i === 0 ? 0.125 : 0.076;
        const t = beat - 1.315 - i * 0.521;
        f.spin(
          'Veil' + i + '_' + s,
          0.056 * cos(t + 0.161 * s),
          weight * sin(t) + 0.031 * s * cos(t),
          0.027 * cos(t - 0.554 * s),
        );
      }
    }
  });
}
export function makeSpring(id) {
  const b = new Fauna(id, [0, 0.49, -0.032], { modelHeight: 1.586, datum: 0 });
  fish(b);
  lily(b);
  veils(b);
  glide(b);
  return b;
}

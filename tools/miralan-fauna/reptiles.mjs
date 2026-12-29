// A reed-green racer, following the cross-section from the snout to a
// sharp taper. The dorsal scales share continuous coordinates through
// every segment of the T-pose, including the elevated throat.
import {
  V,
  axisY,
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
  min,
  max,
  tau,
} from '../miralan-herd/carve.mjs';
import { Fauna, pulse } from './rig.mjs';

export const reptiles = ['grassSnake'];
const pine = rgb(0x32764d),
  reed = rgb(0x7cac37),
  pea = rgb(0x9abc53),
  yellow = rgb(0xf4d574);
const porcelain = rgb(0xffeabe),
  dark = rgb(0x29212b),
  charcoal = rgb(0x1e1323),
  pink = rgb(0xe74e68);
const turns = 24,
  links = 44,
  step = 0.147,
  span = step * links,
  amplitude = 0.831;
const rise = (s) => 0.568 * smooth(1.732, 0.017, s) + 0.071 * smooth(1.177, 0.73, s);
const girth = (s) =>
  (0.109 + 0.027 * smooth(0.111, 1.33, s) - 0.016 * smooth(2.461, 4.097, s)) *
  (1 - 0.981 * smooth(4.029, span, s));
const high = (s) => rise(s) + 0.861 * girth(s) + 0.004;
const joint = (i) => 'Spine' + i;
const pivot = (i) => 'Steer' + i;
function bind(p) {
  const q = min(links, max(0, -p.z / step)),
    i = min(links - 1, Math.floor(q));
  const skin = weights(joint(i), joint(i + 1), q - i);
  return p.z > -0.382 ? weights('Head', skin, smooth(0.049, -0.364, p.z)) : skin;
}
function model(b) {
  const { g } = b;
  const head = b.joint('Head', [0, high(0), 0], joint(0));
  // Snout, upper labial, jaw, neck.
  const crown = [
    [0.579, 0.009, 0.733, 0.012],
    [0.574, 0.061, 0.734, 0.042],
    [0.53, 0.104, 0.736, 0.069],
    [0.45, 0.127, 0.746, 0.088],
    [0.347, 0.142, 0.754, 0.11],
    [0.237, 0.159, 0.744, 0.121],
    [0.119, 0.151, 0.744, 0.114],
    [0.061, 0.126, 0.738, 0.107],
    [0, girth(0), high(0), girth(0)],
  ];
  const nose = 39,
    n = 225;
  loft(g, nose + n, 31, (t, i) => {
    const s = ((i - nose) / n) * span;
    const [z, w, y, h] = i < nose ? spline(crown, i / nose) : [-s, girth(s), high(s), girth(s)];
    const center = new V(0, y, z);
    return {
      center,
      rim: (a) => {
        const x = cos(a),
          v = sin(a);
        const flat = smooth(-0.15, 0.071, z);
        const lateral = x * (1 + 0.089 * smooth(0.174, -0.362, v)) * (1 + flat * 0.097 * abs(v));
        const depth = v < 0 ? v * (0.862 + 0.136 * (1 + v)) : v;
        const scale = girth(max(0, -z));
        const point = new V(w * lateral, y + h * depth, z);
        let color = dye(pine, reed, 0.489 + 0.291 * cos(z * 8 + a) + 0.153 * cos(z * 12 - 2 * a));
        color = dye(color, pea, smooth(0.329, 0.814, v) * (0.421 + 0.241 * sin(z * 8.7)));
        color = dye(color, yellow, 0.713 * smooth(-0.118, -0.352, v));
        color = dye(color, porcelain, smooth(-0.303, -0.621, v));
        // v=sin(a) and cos(a) on independent varyings avoid a seam on
        // the underside of this long and narrow mesh.
        return { point, skin: bind(point), color, uv: [z, x], finish: [37, v] };
      },
    };
  });
  for (const side of sides) {
    const center = new V(side * 0.129, 0.776, 0.339);
    const gaze = new V(side, 0.152, 0.304).normalize();
    const right = axisY.clone().cross(gaze).normalize();
    const up = gaze.clone().cross(right);
    bead(g, center, 0.059, 0.057, 0.033, head, (t) => dye(dark, yellow, t), {
      n: 20,
      steps: 13,
      up,
      right,
      slot: 32,
    });
    const at = center.clone().addScaledVector(gaze, 0.017);
    loft(g, 18, 24, (t) => {
      const a = (t - 0.5) * 3.089;
      const center = at.clone().addScaledVector(up, 0.049 * sin(a));
      return {
        center,
        rim: (b) => {
          const x = cos(a) * cos(b),
            z = cos(a) * sin(b);
          const point = center
            .clone()
            .addScaledVector(gaze, z * 0.036)
            .addScaledVector(right, x * 0.051);
          return { point, skin: head, color: yellow, uv: [x, sin(a)], finish: [38, z] };
        },
      };
    });
    const rim = Array.from({ length: 18 }, (_, i) => {
      const a = -0.123 + (i / 17) * 3.643;
      const q = at
        .clone()
        .addScaledVector(right, cos(a) * 0.055)
        .addScaledVector(up, sin(a) * 0.047);
      return [...q.toArray(), 0.004 + 0.008 * sin(a)];
    });
    sweep(g, rim, head, (t, a) => dye(pine, pea, 0.249 + 0.491 * sin(a)), {
      axis: gaze,
      steps: 23,
      n: 9,
      slot: 32,
    });
    bead(g, [side * 0.083, 0.768, 0.54], 0.011, 0.009, 0.012, head, charcoal, { n: 11, steps: 7, slot: 3 });
  }
  const fork = b.joint('Flick', [0, 0.716, 0.544], head);
  sweep(
    g,
    [
      [0, 0.716, 0.544, 0.013],
      [0, 0.716, 0.651, 0.012],
      [0, 0.708, 0.748, 0.009],
      [0, 0.73, 0.842, 0.007],
    ],
    fork,
    (t) => dye(dark, pink, 0.212 + 0.41 * t),
    { steps: 16, n: 9, slot: 32 },
  );
  for (const s of sides) {
    const key = b.joint('Tongue' + s, [0, 0.73, 0.827], fork);
    sweep(
      g,
      [
        [0, 0.727, 0.822, 0.007],
        [0.014 * s, 0.746, 0.866, 0.006],
        [0.03 * s, 0.748, 0.924, 0.004],
        [0.066 * s, 0.741, 0.991, 0.001],
      ],
      key,
      (t) => dye(pink, dark, 0.622 + 0.353 * t),
      { steps: 15, n: 7, slot: 32 },
    );
  }
}
function sense(f, u, beat) {
  const peek = pulse(u, 0.244, 0.134) + pulse(u, 0.733, 0.157);
  const yaw = 0.179 * sin(beat) + 0.241 * peek * sin(beat * 3);
  f.spin('Head', -0.034 * sin(beat * 3) - 0.071 * peek, yaw, 0.041 * sin(beat * 2));
  const length = peek * (0.742 + 0.248 * cos(beat * 15));
  f.size('Flick', 0.844 + 0.156 * length, 0.613 + 0.387 * length, 0.047 + 0.972 * length);
  f.spin('Flick', sin(beat * 21) * 0.059 - 0.087 * peek, 0.077 * cos(beat * 7));
  for (const s of sides) f.spin('Tongue' + s, sin(beat * 15) * 0.337, s * 0.26 * cos(beat * 13));
}
// A constant arc length per vertebra, with a sinusoidal heading rather
// than a lateral translation. One full beat advances exactly one wave.
const travel = Array.from({ length: turns }, (_, i) => step * cos(amplitude * sin((tau * i) / turns))).reduce(
  (a, b) => a + b,
);
function wave(f, phase) {
  let x = 0,
    z = 0,
    meanX = 0,
    meanZ = 0;
  let angle = 0,
    previous = 0;
  for (let i = 0; i <= links; i++) {
    angle = amplitude * sin(phase - (tau * (i + 0.5)) / turns);
    f.spin(joint(i), 0, angle - previous);
    previous = angle;
    if (i < turns) {
      meanX += x;
      meanZ += z;
      x -= step * sin(angle);
      z += travel / turns - step * cos(angle);
    }
  }
  f.offset('Body', -meanX / turns, 0, -meanZ / turns);
}
export function makeReptile(id) {
  const b = new Fauna(id, [0, high(0), 0], { strideLength: [travel, travel], modelHeight: 1, datum: 0 });
  for (let i = 0; i <= links; i++) {
    const q = [0, high(i * step), -i * step];
    const steer = b.joint(pivot(i), q, i ? joint(i - 1) : 'Body');
    b.joint(joint(i), q, steer);
  }
  model(b);
  b.add('Idle', 2.74, 87, (f, u, w) => {
    wave(f, 0.523 + 0.054 * sin(w));
    sense(f, u, w);
  });
  b.add('Walk', 1.314, 68, (f, u, w) => wave(f, 0.523 + w));
  b.add('Sense', 2.74, 173, sense);
  return b;
}

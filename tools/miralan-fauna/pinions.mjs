// The scapulars sit above the elbow. Secondaries are rooted along the
// ulna and slow down before the fan of primaries changes direction.
import {
  axisZ,
  xyz,
  sweep,
  spline,
  weights,
  mix,
  smooth,
  dye,
  rgb,
  cos,
  sin,
  abs,
  tau,
} from '../miralan-herd/carve.mjs';
import { gold, honey, jade, deep, foam, brass, setting } from './charm.mjs';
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

export function pinions(b, s) {
  const { g, spine } = b,
    side = s === 1 ? '_R' : '_L';
  const root = b.joint('Wing1' + side, [s * 0.137, 0.807, 0.106], spine[6]);
  const elbow = b.joint('Wing2' + side, [s * 0.587, 0.968, -0.048], root);
  const wrist = b.joint('Wing3' + side, [s * 0.994, 1.045, 0.184], elbow);
  const finger = b.joint('Wing4' + side, [s * 1.236, 1.078, 0.182], wrist);
  const bind = (x) =>
    weights(
      weights(weights(root, elbow, smooth(0.422, 0.732, x)), wrist, smooth(0.874, 1.149, x)),
      finger,
      smooth(1.146, 1.446, x),
    );
  const rows = [
    [0.123, 0.832, 0.097, 0.133, 0.13],
    [0.349, 0.892, 0.052, 0.201, 0.135],
    [0.603, 0.971, -0.013, 0.291, 0.097],
    [0.826, 1.032, 0.054, 0.263, 0.087],
    [1.056, 1.064, 0.168, 0.192, 0.06],
    [1.273, 1.064, 0.182, 0.124, 0.054],
    [1.453, 1.103, 0.192, 0.062, 0.031],
    [1.56, 1.156, 0.213, 0.002, 0.003],
  ];
  const p = ([x, ...more]) => [s * x, ...more];
  sweep(
    g,
    rows.map(p),
    (q) => bind(abs(q.x)),
    (u, a) => dye(petrol, king, 0.535 + 0.421 * cos(a)),
    { n: 18, steps: 32, axis: axisZ, slot: 40 },
  );
  const at = (t) => spline(rows, t);
  function flight(i, primary, layer) {
    const n = primary ? 10 : 11;
    const u = i / (n - 1),
      inner = 1 - u;
    const from = primary ? mix(0.541, 0.804, u) : mix(0.045, 0.525, u);
    const [x, y, z, r, h] = at(from);
    const length = layer === 0 ? 1 : layer === 1 ? 0.672 : 0.382;
    const w = primary ? 0.123 + 0.041 * inner : 0.092;
    const to = primary
      ? [
          1.393 + 0.816 * sin(1.952 * u) + 0.157 * u - 0.179 * smooth(0.806, 1, u),
          0.944 + 0.211 * u - 0.172 * sin(u * 3.65),
          -1.049 + 1.216 * u + 0.028 * sin(18.53 * u),
        ]
      : [0.354 + 1.014 * u, 0.721 + 0.167 * u - 0.039 * sin(tau * u), -0.336 - 0.703 * smooth(0.07, 0.98, u)];
    const lift = layer === 0 ? 0 : layer === 1 ? 0.088 : 0.174;
    const a = xyz([x, y + 0.012 + 0.013 * (i % 2), z + 0.391 * r]);
    const e = a.clone().lerp(xyz(to), length);
    const inset = (t, dx, dy, dz, k) => {
      const q = a.clone().lerp(e, t);
      return p([q.x + dx, q.y + dy + lift * (0.45 + 0.55 * t), q.z + dz, w * k]);
    };
    const u0 = primary ? u * 0.87 + 0.11 : 0.071;
    const billow = (primary ? 0.082 : 0.067) * length;
    const guide = [
      inset(0, 0, 0, 0, 0.23),
      inset(0.28, 0.039, billow, 0.086 * u0, 0.785),
      inset(0.545, 0.063, billow * 1.176, 0.142 * u0, 1),
      inset(0.817, 0.039, billow * 0.643, 0.075 * u0, primary ? 0.573 : 0.881),
      inset(0.963, 0.006, 0.011, 0.004, primary && i > 3 ? 0.197 : 0.528),
      inset(1, 0, 0, 0, 0.021),
    ];
    const tone = (t, d, v) => {
      const edge = smooth(0.818, 0.981, abs(d));
      if (layer === 2) return dye(dye(deep, king, t), foam, smooth(0.659, 0.936, t - 0.097 * d * d));
      if (layer === 1) {
        const scarlet = dye(claret, rose, smooth(0.086, 0.732, t));
        return dye(scarlet, honey, smooth(0.673, 0.911, t + 0.095 * d * d));
      }
      const blueVane = dye(petrol, blue, 0.545 + 0.313 * cos(i * 2.46));
      const base = dye(blueVane, king, smooth(0.456, 0.839, t));
      const white = smooth(0.729, 0.983, t + 0.121 * d * d);
      return dye(base, primary && i > 6 ? gold : foam, 0.866 * white + 0.19 * edge);
    };
    // At the long tips the roll can lag behind the wrist, but it is
    // governed by distance from the wrist, not position within the vane.
    const skin = (t, _, v, q) => bind(x + 0.677 * (abs(q.x) - x));
    feather(g, guide, [-0.123 * s, 1, -0.219], skin, tone, {
      n: 8,
      steps: layer === 0 ? 13 : 9,
      slot: 25,
      soft: layer === 0 ? 0.136 : 0.232,
      curvature: 0.148,
      asymmetry: -0.186 * s,
    });
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 11; i++) flight(i, false, layer);
    for (let i = 0; i < 10; i++) flight(i, true, layer);
  }
  // The contour feathers wrap under the leading edge. Three lengths
  // cover the fleshy shoulder, elbow and hollow below the wrist.
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const u = 0.074 + 0.586 * t;
    const [x, y, z, w, h] = at(u);
    const fall = 0.407 + 0.321 * sin(2.844 * t);
    const path = [
      [x, y, z + 0.75 * w, 0.027],
      [x + 0.018, y - 0.747 * h, z + 0.612 * w, 0.068],
      [x + 0.051, y - 1.08 * h, z + 0.086 * w, 0.105],
      [x + 0.123, y - 1.171 * h, z - 0.318 * fall, 0.081],
      [x + 0.173, y - 1.244 * h + 0.041 * t, z - 0.486 * fall, 0.057],
      [x + 0.239, y - 1.281 * h + 0.04 * t, z - 0.601 * fall, 0.002],
    ];
    feather(
      g,
      path.map(p),
      [s * 0.169, -1, 0.022],
      (t, u, v, q) => bind(abs(q.x)),
      (t, x, v) => {
        const edge = smooth(0.641, 0.95, t + 0.194 * x * x);
        return dye(dye(petrol, king, 0.661 + 0.296 * t), t > 0.37 ? honey : rain, edge);
      },
      { n: 8, steps: 11, soft: 0.147, curvature: 0.243, asymmetry: 0.07 * s },
    );
  }
  // A gold spur on the leading edge where the wrist folds.
  const spur = [
    [0.899, 1.082, 0.237, 0.049],
    [1.041, 1.115, 0.307, 0.059],
    [1.199, 1.122, 0.346, 0.046],
    [1.273, 1.166, 0.404, 0.036],
    [1.237, 1.231, 0.439, 0.004],
  ];
  sweep(
    g,
    spur.map(p),
    (q) => bind(abs(q.x)),
    (u) => dye(brass, honey, u),
    { steps: 13, n: 9, slot: 15 },
  );
  setting(g, [1.064 * s, 1.123, 0.349], [s * 0.156, 0.712, 0.76], 0.047, 0.043, 0.039, wrist, jade, {
    rim: 0.011,
  });
}

export function wingbeat(f, s, w, energy) {
  const side = s === 1 ? '_R' : '_L';
  const wave = (t) => sin(w - t) + 0.074 * sin(2 * (w - t) + 0.385);
  f.spin(
    'Wing1' + side,
    0.027 + 0.079 * energy * wave(1.347),
    s * (0.061 + 0.094 * energy * wave(1.782)),
    s * (-0.041 + 0.427 * energy * wave(0.021)),
  );
  f.spin(
    'Wing2' + side,
    0.033 * energy * wave(0.19),
    s * 0.086 * energy * wave(1.647),
    s * (0.086 + 0.149 * energy * wave(0.923)),
  );
  f.spin(
    'Wing3' + side,
    0.088 * energy * wave(1.284),
    s * (0.055 + 0.172 * energy * wave(1.868)),
    s * (-0.217 + 0.224 * energy * wave(2.041)),
  );
  f.spin(
    'Wing4' + side,
    0.036 * wave(1.149),
    s * 0.051 * energy * wave(0.261),
    s * (0.034 + 0.158 * energy * wave(2.798)),
  );
}

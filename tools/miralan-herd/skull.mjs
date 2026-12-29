import {
  V,
  Hide,
  rgb,
  dye,
  wash,
  smooth,
  max,
  abs,
  sin,
  cos,
  hypot,
  sides,
  spline,
  loft,
  sweep,
  weights,
  axisZ,
} from './carve.mjs';

// Sagittal stations [along face, half width, top of bridge, jaw line].
// The masseter bulges below and behind the orbit, not at the poll.
const horse = [
  [-0.149, 0.027, 0.044, -0.065],
  [-0.115, 0.097, 0.109, -0.117],
  [-0.057, 0.13, 0.141, -0.168],
  [0.016, 0.147, 0.153, -0.187],
  [0.074, 0.142, 0.154, -0.17],
  [0.125, 0.119, 0.139, -0.139],
  [0.17, 0.101, 0.123, -0.111],
  [0.209, 0.085, 0.103, -0.098],
  [0.261, 0.079, 0.091, -0.093],
  [0.317, 0.081, 0.079, -0.092],
  [0.355, 0.09, 0.076, -0.096],
  [0.385, 0.101, 0.077, -0.094],
  [0.418, 0.104, 0.073, -0.086],
  [0.442, 0.097, 0.065, -0.078],
  [0.461, 0.08, 0.051, -0.066],
  [0.475, 0.052, 0.029, -0.049],
  [0.48, 0.025, 0.011, -0.029],
  [0.482, 0.007, -0.001, -0.018],
];
const ox = [
  [-0.176, 0.035, 0.049, -0.062],
  [-0.116, 0.129, 0.142, -0.123],
  [-0.04, 0.184, 0.177, -0.163],
  [0.036, 0.192, 0.177, -0.179],
  [0.093, 0.18, 0.148, -0.174],
  [0.14, 0.156, 0.126, -0.149],
  [0.169, 0.136, 0.111, -0.135],
  [0.207, 0.124, 0.099, -0.126],
  [0.246, 0.114, 0.086, -0.118],
  [0.28, 0.113, 0.08, -0.11],
  [0.312, 0.119, 0.078, -0.113],
  [0.34, 0.126, 0.079, -0.107],
  [0.363, 0.131, 0.074, -0.102],
  [0.382, 0.124, 0.069, -0.089],
  [0.395, 0.11, 0.063, -0.084],
  [0.406, 0.079, 0.055, -0.076],
  [0.412, 0.035, 0.041, -0.057],
  [0.414, 0.007, 0.019, -0.024],
];
const vixen = [
  [-0.201, 0.048, 0.042, -0.071],
  [-0.164, 0.156, 0.125, -0.121],
  [-0.098, 0.204, 0.183, -0.16],
  [-0.023, 0.206, 0.198, -0.179],
  [0.054, 0.194, 0.193, -0.162],
  [0.112, 0.176, 0.156, -0.144],
  [0.165, 0.141, 0.119, -0.112],
  [0.207, 0.109, 0.077, -0.097],
  [0.25, 0.092, 0.054, -0.092],
  [0.309, 0.079, 0.041, -0.087],
  [0.365, 0.073, 0.037, -0.071],
  [0.398, 0.061, 0.033, -0.059],
  [0.416, 0.053, 0.036, -0.043],
  [0.429, 0.048, 0.036, -0.032],
  [0.438, 0.043, 0.032, -0.023],
  [0.446, 0.032, 0.024, -0.013],
  [0.451, 0.019, 0.021, -0.006],
  [0.453, 0.006, 0.014, 0.002],
];
function faceTint(b, x, y, z, dx, dy) {
  const { base, cream, honey, shadow, ink, umber, cow, fox, ass } = b;
  const ax = abs(x),
    freckle = 0.0036 * sin(93 * x + 65 * z) + 0.002 * sin(131 * y - 52 * x);
  const muzzle = smooth(0.256, 0.423, z);
  const forehead = smooth(0.033, 0.122, y);
  let paint = dye(base, honey, 0.264 + 0.186 * sin(6 * z) - 0.173 * forehead);
  const eye = hypot(dx, dy);
  if (fox) {
    const cheek = -0.042 + 0.032 * sin(11 * z + 0.45) - 0.021 * smooth(0.142, 0.243, z) + freckle;
    const side = smooth(0.17, 0.068, z) * smooth(0.083, 0.187, ax);
    paint = dye(paint, honey, 0.263 + 0.198 * side);
    paint = dye(paint, cream, smooth(cheek + 0.024, cheek - 0.012, y) * 0.988);
    const stripe = hypot((dx - 1.038) * 1.66, dy + 1.139 - 0.442 * dx);
    paint = dye(paint, ink, 0.819 * smooth(1.137, 0.15, stripe));
    paint = dye(paint, shadow, 0.4 * smooth(0.06, 0.007, ax) * forehead);
    paint = dye(paint, cream, 0.54 * smooth(0.936, 0.204, hypot(0.779 * dx, dy - 1.389)));
    paint = dye(paint, umber, 0.49 * smooth(0.36, 0.436, z) * smooth(-0.012, 0.042, y));
  } else if (cow) {
    const cap = smooth(-0.13, -0.011, z);
    const border = 0.144 + freckle + 0.025 * sin(z * 22 + 0.412) - 0.044 * smooth(0.054, 0.146, z);
    let blaze = max(smooth(border + 0.012, border - 0.017, ax) * cap, smooth(-0.091, -0.137, y));
    blaze = max(blaze, smooth(0.278, 0.344, z));
    paint = dye(paint, cream, blaze);
    paint = dye(paint, honey, 0.22 * smooth(0.082, -0.029, z) * forehead);
    paint = dye(paint, umber, smooth(1.986, 1.183, eye) * 0.841);
    paint = dye(paint, shadow, 0.46 * smooth(0.069, 0.151, y) * (1 - blaze));
  } else if (ass) {
    const snip = z + 0.023 * sin(y * 41 - 0.3) + 0.017 * cos(x * 28) + freckle;
    const white = max(smooth(0.19, 0.295, snip), smooth(-0.052, -0.119, y));
    paint = dye(paint, cream, white);
    paint = dye(paint, cream, 0.84 * smooth(2.707, 1.46, eye));
    paint = dye(paint, umber, 0.34 * smooth(0.133, 0.012, ax) * forehead);
  } else {
    // Broken star, feathered blaze, charcoal muzzle.
    const star = hypot((x - 0.004) * 0.834, z - 0.067);
    const line = 0.011 + 0.006 * sin(31 * z) + freckle;
    const blaze = max(
      smooth(0.058, 0.038, star + freckle + abs(x - z * 0.22) * 0.22),
      smooth(line + 0.007, line - 0.004, abs(x - 0.012 * sin(18 * z))) *
        smooth(0.036, 0.087, z) *
        smooth(0.298, 0.246, z),
    );
    paint = dye(paint, cream, blaze * forehead);
    paint = dye(paint, honey, 0.58 * smooth(0.219, 0.31, z));
    paint = dye(paint, shadow, 0.74 * smooth(0.249, 0.397, z));
    paint = dye(paint, ink, 0.56 * smooth(0.301, 0.437, z));
    paint = dye(paint, shadow, 0.39 * smooth(2.365, 0.946, eye));
  }
  paint = dye(paint, ink, (ass ? 0.79 : 0.69) * smooth(1.469, 0.689, eye));
  const cheekPlane = smooth(0.039, 0.139, ax) * smooth(0.109, -0.06, y);
  return wash(paint, 0.98 + 0.087 * cheekPlane - 0.155 * smooth(-0.08, -0.161, y) - 0.051 * muzzle);
}
export function face(g, nose, b) {
  const { fox, cow, ass, skull } = b;
  const stations = fox ? vixen : cow ? ox : horse;
  const [ex, ey, ez, rx, ry, slope] = fox
    ? [0.132, 0.05, 0.17, 0.046, 0.023, 0.653]
    : cow
      ? [0.152, 0.037, 0.137, 0.045, 0.024, 0.51]
      : [0.112, 0.049, 0.128, 0.04, 0.023, 0.487];
  const [nr, boost, cy] = fox ? [0.84, 0.092, 0.149] : cow ? [0.823, 0.061, 0.293] : [0.743, 0.066, 0.326];
  const count = 64,
    steps = 87;
  const shape = new Hide();
  loft(shape, steps, count, (t) => {
    const [z, w, top, low] = spline(stations, t),
      avg = (top + low) * 0.5,
      h = (top - low) * 0.5;
    return {
      center: skull(0, avg, z),
      rim: (a, j) => {
        const side = cos(a) > 0 ? 1 : -1;
        let phi = Math.asin(sin(a));
        // Closely spaced angular stations along the commissure of the lips.
        if (abs(phi + 0.491) < 0.135) phi = -0.491 + (phi + 0.491) * 0.469;
        const sy = sin(phi),
          sx = cos(phi) * side;
        let x = w * sx * (1 - 0.108 * sy),
          y = avg + h * sy;
        const ax = abs(x);
        // Evaluate the eye on a tangent plane in standing space. Forward
        // follows the cheek around the eye, vertical follows gravity.
        const along = (z - ez) * cos(b.pitch) + (y - ey) * sin(b.pitch);
        const vertical = (y - ey) * cos(b.pitch) - (z - ez) * sin(b.pitch);
        const dx = (along - (ax - ex) * slope * smooth(0.16, 0.054, abs(along))) / rx;
        const dy = vertical / ry;
        const lens = smooth(1.295, 0.095, hypot(dx, dy));
        const brow = smooth(1.209, 0.111, hypot(dx * 0.787, dy - 1.263));
        const hollow = smooth(1.913, 0.951, hypot(dx, dy));
        x += side * (0.011 * lens + 0.013 * brow - 0.005 * hollow) * smooth(0.037, 0.084, ax);
        y += 0.009 * brow;
        if (fox) {
          const cheek = smooth(0.117, -0.061, z) * smooth(-0.198, -0.111, z) * smooth(0.104, 0.189, ax);
          const tufts = 0.036 + 0.004 * sin(phi * 21 - 0.47) + 0.007 * cos(phi * 9);
          x += side * cheek * tufts;
          y -= cheek * 0.019;
        }
        const zone = smooth(fox ? 0.175 : cow ? 0.226 : 0.244, fox ? 0.267 : 0.326, z);
        const seam = phi + 0.49 + zone * 0.227 * smooth(0.93, 1, t);
        const cut = smooth(0.115, 0, abs(seam)) * zone;
        x *= 1 - 0.084 * cut;
        y += 0.013 * zone * smooth(0.43, 0.602, t) * smooth(0.713, 0.49, t) * smooth(0.201, 0.061, abs(seam));
        let paint = faceTint(b, x, y, z, dx, dy);
        if (fox) paint = dye(paint, b.cream, smooth(0.042, -0.032, y) * smooth(0.138, 0.319, z));
        // The nostril turns from lateral to frontal along the arc of the nose.
        let q = (t - nr) / boost,
          r = (phi - cy) / (fox ? 0.344 : cow ? 0.277 : 0.411);
        if (fox || cow) r -= 0.361 * q - 0.384 * q * q;
        else q += 0.193 * r - 0.382 * r * r;
        const radius = hypot(q, r),
          inside = smooth(1.056, 0.547, radius);
        const edge = smooth(0.431, 0.036, abs(radius - 1.038));
        const relief = (fox ? 0.009 : cow ? 0.018 : 0.02) * (0.414 * edge - inside);
        const furrow =
          smooth(fox ? 0.006 : 0.012, 0.001, abs(x)) * smooth(0.939, 0.991, t) * smooth(0.041, -0.019, y);
        const alongNose = smooth(0.613, 0.959, t);
        const pad = fox
          ? smooth(0.707, 0.749, t + 0.059 * sy)
          : cow
            ? smooth(0.62, 0.733, t + 0.086 * sy)
            : smooth(0.493, 0.696, t);
        const dyeNose = fox ? rgb(0x251d25) : cow ? rgb(0x493438) : ass ? rgb(0x594441) : rgb(0x39272e);
        const dark = wash(dyeNose, 0.827 + 0.218 * sy + 0.317 * edge + 0.114 * sx * sx);
        paint = dye(paint, dark, pad);
        paint = dye(paint, rgb(0x100e18), inside + 0.672 * furrow + 0.928 * cut);
        const dz =
          relief * alongNose -
          (fox ? 0.002 : 0.005) * furrow -
          (fox ? 0.026 : 0) * smooth(0.117, -0.061, z) * smooth(-0.198, -0.111, z) * smooth(0.104, 0.189, ax);
        x += side * relief * (1 - alongNose * 0.853);
        const jaw = smooth(-0.32, -0.676, phi) * zone;
        return {
          point: skull(x, y, z + dz),
          color: paint,
          skin: weights('Head', 'Jaw', jaw),
          uv: [0.13 + dx * 0.038, 0.022 + dy * 0.024],
          finish: [fox ? 9 : cow ? 12 : ass ? 11 : 10, side],
        };
      },
    };
  });
  shape.normalise();
  const split = count * 6 * Math.floor(steps * (fox ? 0.644 : 0.616));
  const endCaps = count * 3;
  g.copyFaces(shape, 0, split);
  g.copyFaces(shape, shape.tri.length - endCaps * 2, shape.tri.length - endCaps);
  nose.copyFaces(shape, split, shape.tri.length - endCaps * 2);
  nose.copyFaces(shape, shape.tri.length - endCaps, shape.tri.length);
  for (const s of sides) ear(g, b, s);
}

function ear(g, b, s) {
  const { fox, cow, ass, base, cream, ink, honey, boot, shadow } = b;
  const key = 'Ear' + s,
    root = b.pose.get(key);
  const dir = (
    fox
      ? new V(s * 0.339, 1, -0.173)
      : cow
        ? new V(s, -0.235, 0.134)
        : ass
          ? new V(s * 0.312, 1, -0.271)
          : new V(s * 0.226, 1, 0.096)
  ).normalize();
  const normal = new V(0.455 * s, 0.321, 1).normalize();
  const across = dir.clone().cross(normal).normalize();
  normal.crossVectors(across, dir);
  const len = fox ? 0.28 : cow ? 0.241 : ass ? 0.337 : 0.202;
  const wid = fox ? 0.105 : cow ? 0.069 : ass ? 0.066 : 0.049;
  const shell = fox ? ink : ass ? boot : shadow;
  const lining = fox ? rgb(0xbd6c51) : cow ? rgb(0xb44d35) : rgb(0x9d5440);
  const stations = fox
    ? [
        [0.58, 0.41],
        [0.982, 0.527],
        [0.921, 0.452],
        [0.68, 0.315],
        [0.396, 0.201],
        [0.158, 0.12],
        [0.024, 0.028],
      ]
    : [
        [0.45, 0.398],
        [0.746, 0.476],
        [1, 0.46],
        [0.913, 0.372],
        [0.71, 0.27],
        [0.387, 0.17],
        [0.061, 0.042],
      ];
  loft(g, 18, 22, (t) => {
    const center = root
      .clone()
      .addScaledVector(dir, t * len)
      .addScaledVector(normal, wid * (0.352 * t * t - 0.259 * sin(t * 3.1)));
    const [w, d] = spline(stations, t);
    return {
      center,
      rim: (a) => {
        const u = cos(a),
          v = sin(a),
          k = smooth(0.009, 0.238, t) * smooth(0.997, 0.72, t);
        const rise = v - 0.963 * k * smooth(0.045, 0.988, v);
        const x = u * w * wid;
        const point = center
          .clone()
          .addScaledVector(across, x)
          .addScaledVector(normal, rise * d * wid);
        const hollow = k * smooth(0.066, 0.87, v);
        const guard = smooth(0.84, 0.348, abs(u));
        let color = dye(base, shell, smooth(fox ? 0.133 : 0.542, 0.973, t));
        color = dye(color, cream, 0.902 * k * smooth(-0.36, 0.261, v));
        color = dye(color, lining, hollow * guard);
        color = dye(color, boot, (0.3 + 0.535 * (1 - t)) * hollow * guard);
        return {
          point,
          color,
          skin: weights('Head', key, smooth(-0.03, 0.264, t)),
          uv: [x, t * len],
          finish: [6, 1],
        };
      },
    };
  });
  if (!cow) return;
  const anchor = b.skull(0.099 * s, 0.101, -0.029);
  const shape = [
    [0, 0, 0, 0.059],
    [0.076, 0.011, -0.01, 0.056],
    [0.137, 0.026, 0.004, 0.043],
    [0.183, 0.058, 0.029, 0.033],
    [0.214, 0.106, 0.069, 0.021],
    [0.224, 0.152, 0.111, 0.012],
    [0.219, 0.179, 0.143, 0.001],
  ];
  const path = shape.map(([x, y, z, w]) => [anchor.x + s * x, anchor.y + y, anchor.z + z, w]);
  sweep(
    g,
    path,
    'Head',
    (u, a) => {
      const enamel = dye(rgb(0xc79562), cream, smooth(0.014, 0.426, u));
      return dye(wash(enamel, 0.936 + (0.066 * sin(92 * u)) / (1 + 8 * u)), ink, smooth(0.489, 0.911, u));
    },
    { steps: 24, n: 14, axis: axisZ, slot: 2, shine: (t) => 0.638 * t },
  );
}

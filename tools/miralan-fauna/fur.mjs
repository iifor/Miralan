import {
  V,
  xyz,
  axisX,
  axisY,
  loft,
  sweep,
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
  hypot,
  min,
  max,
} from '../miralan-herd/carve.mjs';
export const milk = rgb(0xffefd8),
  charcoal = rgb(0x211d2b),
  rose = rgb(0xdc8274),
  nose = rgb(0x37212a);
export function sockets(
  g,
  { center, guide, eye, slot, paint, pitch = 0, joint = 'Head', rings = 36, n = 44 },
) {
  const [zEye, yEye, rx, ry, slope] = eye;
  const make = (x, y, z) => new V(x, y, z).applyAxisAngle(axisX, pitch).add(center);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) * 0.5;
    if (spline(guide, t)[0] < zEye) lo = t;
    else hi = t;
  }
  const [, ew, up, base] = spline(guide, lo),
    vert = (2 * yEye - base - up) / (up - base);
  const xEye = ew * Math.sqrt(max(0, 1 - vert * vert)) * (1 - 0.087 * vert);
  loft(g, rings, n, (t) => {
    const [z, w, top, bottom] = spline(guide, t);
    const avg = (top + bottom) * 0.5,
      h = (top - bottom) * 0.5;
    return {
      center: make(0, avg, z),
      rim: (a) => {
        const side = cos(a) > 0 ? 1 : -1,
          sy = sin(a),
          y = avg + h * sy;
        let x = w * cos(a) * (1 - 0.087 * sy);
        const dx = (z - zEye - slope * (abs(x) - xEye) * smooth(rx * 3.54, rx * 1.08, abs(z - zEye))) / rx;
        const dy = (y - yEye) / ry;
        const radius = hypot(dx, dy);
        const orbit = rx * (0.278 * smooth(1.36, 0.09, radius) - 0.053 * smooth(1.67, 0.965, radius));
        const brow = rx * 0.174 * smooth(0.92, 0.092, hypot(dx * 0.861, dy - 1.273));
        const relief = (brow + orbit) * smooth(0.026, 0.087, abs(x));
        const point = make(x + side * relief, y + relief * 0.179, z + relief * 0.287);
        const color = paint(x, y, z, dx, dy, a);
        return { point, color, skin: joint, uv: [dx, dy], finish: [slot ?? 18, side] };
      },
    };
  });
  return make;
}

// Cup the inner surface behind a rolled guard-hair rim. The first ring
// starts inside the skull, and the root is shared with the head.
export function ear(g, b, key, at, axis, aim, w, back, lining, options = {}) {
  const { parent = 'Head', n = 18, steps = 12, type = 'point', tip = back, curve = 0 } = options;
  const base = xyz(at),
    dir = xyz(axis),
    len = dir.length();
  b.joint(key, base, parent);
  const lateral = dir.clone().cross(xyz(aim)).normalize();
  const forward = lateral.clone().cross(dir).normalize();
  const round = type === 'round',
    hare = type === 'hare',
    pig = type === 'pig';
  const profile = round
    ? [0.654, 0.879, 0.987, 0.936, 0.745, 0.48, 0.031]
    : hare
      ? [0.417, 0.647, 0.889, 1, 0.869, 0.536, 0.027]
      : pig
        ? [0.537, 1, 0.894, 0.771, 0.464, 0.217, 0.033]
        : [0.741, 1, 0.859, 0.683, 0.469, 0.224, 0.036];
  loft(g, steps, n, (t) => {
    const yaw = curve * w * sin(t * 2.444);
    const center = base.clone().addScaledVector(dir, t).addScaledVector(forward, yaw);
    const rim = spline(
      profile.map((v) => [v]),
      t,
    )[0];
    return {
      center,
      rim: (a) => {
        const x = cos(a),
          y = sin(a),
          k = smooth(0.013, 0.246, t) * smooth(0.997, 0.769, t);
        const inset = y - 0.968 * k * smooth(0.115, 0.961, y);
        const point = center
          .clone()
          .addScaledVector(lateral, x * rim * w)
          .addScaledVector(forward, w * rim * inset * (hare ? 0.499 : 0.451));
        let color = dye(back, tip, smooth(0.596, 0.989, t));
        const lip = smooth(-0.182, 0.353, y) * k;
        color = dye(color, options.rim ?? milk, lip);
        color = dye(color, lining, smooth(0.256, 0.85, y) * k);
        color = wash(color, 1 - 0.466 * k * smooth(0.31, 0.95, y) * (1 - 0.611 * t));
        return {
          point,
          color,
          skin: weights(parent, key, smooth(0.012, 0.284, t)),
          uv: [x * w, t * len],
          finish: [6, 0.4],
        };
      },
    };
  });
}
export function whiskers(g, make, at, len, n = 3, skin = 'Head', tone = milk) {
  const [x, y, z] = at;
  for (const s of sides)
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1),
        span = len * (0.871 + 0.12 * cos(j * 3.296));
      const start = make(s * x, y + 0.018 * (t - 0.5), z - 0.017 * t);
      const rows = [
        [0, 0, 0, 0.00233],
        [0.29, 0.114 * (t - 0.5), 0.061, 0.00208],
        [0.633, 0.333 * (t - 0.5), -0.035, 0.0016],
        [1, 0.673 * (t - 0.5) - 0.031, -0.235, 0.00048],
      ];
      sweep(
        g,
        rows.map(([u, v, w, r]) => [start.x + u * span * s, start.y + span * v, start.z + span * w, r]),
        skin,
        (u) => dye(wash(tone, 0.678), tone, u),
        { axis: axisY, n: 4, steps: 6, slot: 5 },
      );
    }
}
export function snout(g, make, { w, h, d = 0, z, y, paint = nose, split = false, skin = 'Head' }) {
  loft(g, 13, 20, (t) => {
    const a = (t - 0.5) * 3.08,
      r = cos(a),
      v = sin(a);
    const center = make(0, y + v * h, z);
    return {
      center,
      rim: (u) => {
        const f = sin(u),
          x = cos(u),
          k = 1 + (split ? 0.023 : 0.351) * v;
        const side = abs(x);
        const pit = split
          ? smooth(0.392, 0.129, hypot((side - 0.496) * 1.34, v + 0.092)) * smooth(0.276, 0.541, f)
          : 0;
        const point = make(x * r * w * k, y + v * h, z + d * (f * r - pit * 0.262));
        const color = dye(wash(paint, 0.979 + 0.153 * v), charcoal, pit);
        return {
          point,
          color,
          skin,
          uv: split ? [x * r, v] : [x * w, v * h],
          finish: split ? [23, f] : [3, 0.66 - 0.538 * pit],
        };
      },
    };
  });
}

// A longitudinal profile doubles as an implicit skull, so the nape and
// throat can share the very same surface and envelope as the shoulders.
export function skullField(m, { center, guide, eye, pitch, slot, paint }, size = 1) {
  const make = (x, y, z) => new V(x, y, z).multiplyScalar(size).applyAxisAngle(axisX, pitch).add(center);
  const local = (p) =>
    p
      .clone()
      .sub(center)
      .applyAxisAngle(axisX, -pitch)
      .multiplyScalar(1 / size);
  const [zEye, yEye, rx, ry, angle] = eye;
  const first = guide[0][0],
    last = guide.at(-1)[0];
  const table = Array.from({ length: 719 }, (_, i) => {
    let low = 0,
      high = 1;
    const z = mix(first, last, i / 718);
    for (let j = 0; j < 17; j++) {
      const t = (low + high) * 0.5;
      if (spline(guide, t)[0] < z) low = t;
      else high = t;
    }
    const [, w, top, base] = spline(guide, low);
    return [w, 0.5 * (top + base), 0.5 * (top - base)];
  });
  const lookup = (z) => max(0, min(718, ((z - first) * 718) / (last - first)));
  const [ew, cy, hh] = table[Math.round(lookup(zEye))],
    ey = (yEye - cy) / hh;
  const xEye = ew * (1 - 0.106 * ey) * Math.sqrt(max(0, 1 - ey * ey));
  const nx = cos(angle),
    nz = sin(angle);
  const orbit = (x, y, z) => [((z - zEye) * nx - (abs(x) - xEye) * nz) / rx, (y - yEye) / ry];
  const mid = cos(pitch),
    sn = sin(pitch);
  const distance = (X, Y, Z) => {
    X = (X - center.x) / size;
    Y = (Y - center.y) / size;
    Z = (Z - center.z) / size;
    const x = abs(X),
      y = mid * Y + sn * Z,
      z = mid * Z - sn * Y;
    if (z < first - 0.17 || z > last + 0.15 || x > 0.514 || abs(y) > 0.453) return 0.397;
    const a = lookup(z),
      i = min(717, Math.floor(a)),
      f = a - i,
      A = table[i],
      B = table[i + 1];
    const w = mix(A[0], B[0], f),
      h = mix(A[2], B[2], f);
    const dy = (y - mix(A[1], B[1], f)) / h;
    const dx = x / (w * max(0.755, 1 - 0.106 * dy));
    let d = (Math.sqrt(dx * dx + dy * dy) - 1) * min(w, h);
    d = max(first - z, z - last, d);
    const zz = z - zEye,
      xx = x - xEye;
    if (abs(zz) < rx * 3.3 && abs(xx) < rx * 2.5) {
      const q = (zz * nx - xx * nz) / rx,
        v = (y - yEye) / ry;
      const orbit = Math.sqrt(q * q + v * v);
      const bulge = rx * (0.232 * smooth(1.16, 0.066, orbit) - 0.113 * smooth(1.67, 1.091, orbit));
      const brow = ry * 0.28 * smooth(1.13, 0.179, Math.sqrt(0.477 * q * q + (v - 1.347) ** 2));
      d -= (brow + bulge) * smooth(rx * 2.31, rx, abs(xx * nx + zz * nz));
    }
    return d * size;
  };
  m.low.min(make(-0.38, -0.41, first - 0.03));
  m.high.max(make(0.38, 0.391, last + 0.03));
  m.volumes.push({ distance, blend: 0.094 * size, bind: 'Head' });
  const island = (p) => {
    const { x, y, z } = local(p);
    if (abs(z - zEye) > 3.27 * rx || abs(x) < 0.023) return;
    const uv = orbit(x, y, z);
    if (hypot(...uv) > 2.688 || abs(nx * (abs(x) - xEye) + nz * (z - zEye)) > rx * 2.36) return;
    return { uv, finish: [slot, x > 0 ? 1 : -1] };
  };
  const face = (p, coat) => {
    const { x, y, z } = local(p),
      d = distance(p.x, p.y, p.z);
    const alpha = smooth(0.109, 0.008, d / size);
    return alpha ? dye(coat, paint(x, y, z, ...orbit(x, y, z)), alpha) : coat;
  };
  return { make, face, island };
}

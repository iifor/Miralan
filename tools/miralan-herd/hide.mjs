import { sculpt } from '../miralan-duo/sculpt.mjs';
import {
  V,
  sides,
  spline,
  rgb,
  smooth,
  mix,
  sat,
  dye,
  wash,
  weights,
  abs,
  min,
  max,
  sin,
  cos,
  sweep,
  loft,
  bead,
} from './carve.mjs';
import { neckSkin, tailShape } from './anatomy.mjs';

// The same surface crosses the shoulder blade, breast and upper leg.
// Each field primitive has its own elliptical section and join radius.
export function musculature(b) {
  const { fox, cow, ass, horse, legs, neck } = b;
  const forms = [];
  function muscle([ya, za], [yb, zb], w, h, r = 0.06, side = 0, w2 = w, h2 = h, shift = 0) {
    const y = yb - ya,
      z = zb - za,
      l = y * y + z * z + shift * shift,
      inv = l ? 1 / l : 0;
    const reach = max(w, w2, h, h2) + max(r, 0.102);
    const yMin = min(ya, yb) - reach,
      yMax = max(ya, yb) + reach,
      zMin = min(za, zb) - reach,
      zMax = max(za, zb) + reach;
    forms.push((x, v, u, dist) => {
      if (v < yMin || v > yMax || u < zMin || u > zMax) return dist;
      x -= side;
      v -= ya;
      u -= za;
      const t = sat((x * shift + y * v + z * u) * inv),
        width = mix(w, w2, t),
        height = mix(h, h2, t);
      x -= shift * t;
      v -= y * t;
      u -= z * t;
      const d =
        (Math.sqrt((x * x) / (width * width) + (v * v + u * u) / (height * height)) - 1) * min(width, height);
      const k = max(0, 1 - abs(dist - d) / r);
      return min(dist, d) - 0.25 * r * k * k;
    });
  }
  // Long thoracic volume with a tucked flank. Distinct croup, paired
  // gluteals, scapula, ridge of the spine, windpipe and throat.
  if (fox) {
    muscle([1.02, -0.386], [0.99, 0.411], 0.206, 0.166, 0.08, 0, 0.224, 0.221);
    muscle([0.982, 0.307], [0.945, 0.608], 0.189, 0.242, 0.123);
    muscle([1.058, -0.441], [1.081, -0.16], 0.198, 0.199, 0.11);
    muscle([1.157, 0.328], [1.107, 0.651], 0.162, 0.146, 0.125);
    muscle([1.09, 0.639], [1.258, 1.089], 0.19, 0.211, 0.132, 0, 0.15, 0.153);
    muscle([0.868, 0.762], [1.109, 0.987], 0.14, 0.082, 0.12, 0, 0.126, 0.102);
  } else if (cow) {
    muscle([0.961, -0.828], [0.988, 0.113], 0.318, 0.312, 0.09, 0, 0.309, 0.347);
    muscle([0.953, -0.42], [0.922, -0.089], 0.36, 0.371, 0.139);
    muscle([1.116, -0.956], [1.134, 0.111], 0.247, 0.186, 0.137, 0, 0.214, 0.222);
    muscle([1.214, -1.032], [1.257, -0.903], 0.208, 0.096, 0.071, 0.018);
    muscle([0.945, 0.186], [0.952, 0.362], 0.271, 0.289, 0.105);
    muscle([1.072, 0.225], [1.144, 0.821], 0.224, 0.242, 0.137, 0, 0.149, 0.159);
    muscle([0.802, 0.263], [0.947, 0.754], 0.079, 0.117, 0.074, 0, 0.058, 0.031);
    muscle([1.25, 0.025], [1.19, 0.53], 0.133, 0.135, 0.101, 0, 0.086, 0.073);
    muscle([0.784, -0.72], [0.751, -0.514], 0.161, 0.142, 0.109);
  } else {
    const low = ass ? -0.069 : 0;
    muscle(
      [1.056 + low, -0.644],
      [1.009 + low, 0.17],
      ass ? 0.267 : 0.239,
      ass ? 0.296 : 0.257,
      0.069,
      0,
      ass ? 0.316 : 0.277,
      0.333,
    );
    muscle([1.013 + low, -0.236], [0.996 + low, 0.136], ass ? 0.315 : 0.284, 0.333, 0.118);
    muscle([1.097 + low, ass ? -0.782 : -0.717], [1.103 + low, -0.56], ass ? 0.283 : 0.27, 0.291, 0.144);
    muscle([1.006 + low, 0.194], [0.974 + low, 0.344], 0.231, 0.262, 0.115, 0, 0.215, 0.21);
    muscle([1.21 + low, 0.021], [1.29 + low, 0.242], 0.153, 0.123, 0.09);
    muscle([1.13 + low, 0.273], [neck[3].y - 0.024, neck[3].z - 0.016], 0.187, 0.232, 0.104, 0, 0.111, 0.143);
    muscle([1.287 + low, 0.236], [neck[3].y + 0.065, neck[3].z - 0.06], 0.118, 0.134, 0.119, 0, 0.061, 0.067);
    muscle([1.051 + low, 0.462], [neck[3].y - 0.145, neck[3].z - 0.051], 0.136, 0.1, 0.053, 0, 0.078, 0.067);
    // Brachiocephalicus and the triangular plane beneath the poll.
    muscle(
      [0.998 + low, 0.371],
      [neck[3].y - 0.084, neck[3].z - 0.082],
      0.089,
      0.093,
      0.061,
      0.121,
      0.047,
      0.053,
      -0.031,
    );
  }
  for (const { front, x, leg, side } of legs) {
    if (side < 0) continue;
    const [a, b, c, d, e] = leg.map((v) => [v.y, v.z]);
    const size = fox ? 0.692 : cow ? 1.017 : ass ? 0.831 : 0.932;
    const k = (a, b, w, h, r, x, w2, h2, dx) =>
      muscle(a, b, w * size, h * size, r, x, w2 * size, h2 * size, dx);
    if (front) {
      k([a[0] + (fox ? 0.174 : 0.197), a[1] - 0.139], a, 0.123, 0.135, 0.102, x * 0.91, 0.131, 0.16, 0.012);
      k(a, b, 0.122, 0.141, 0.077, x, 0.077, 0.097, 0);
      k([b[0] + 0.025, b[1] + 0.035], c, 0.09, 0.103, 0.069, x, 0.041, 0.044, 0.002);
      k(
        [b[0] + 0.024, b[1] - 0.011],
        [0.43 * b[0] + 0.57 * c[0], c[1] - 0.056],
        0.054,
        0.062,
        0.037,
        x,
        0.036,
        0.043,
        0,
      );
    } else {
      k(
        [a[0] + 0.027, a[1] - 0.065],
        b,
        fox ? 0.161 : 0.151,
        0.212,
        0.093,
        x * 0.87,
        fox ? 0.104 : 0.111,
        0.124,
        0.015,
      );
      k(
        [a[0] + 0.039, a[1] - 0.108],
        [a[0] - 0.181, a[1] - 0.13],
        0.129,
        0.163,
        0.086,
        x * 0.84,
        0.113,
        0.111,
        0.019,
      );
      k(
        [a[0] - 0.115, a[1] - 0.13],
        [c[0] + 0.099, c[1] + 0.039],
        0.122,
        0.145,
        0.067,
        x * 0.87,
        0.041,
        0.05,
        0.02,
      );
      if (fox) k([0.936, -0.32], [0.751, -0.33], 0.143, 0.184, 0.06, x, 0.103, 0.161, 0);
      k(b, c, 0.101, 0.105, 0.091, x, 0.042, 0.059, 0);
    }
    // Cannon bone, suspensory ligament, pastern. Keep a flatter face
    // on the bone than the round coronet at its base.
    k(c, c, 0.049, front ? 0.059 : 0.062, 0.049, x, 0.049, 0.05, 0);
    const mid = [mix(c[0], d[0], 0.51), mix(c[1], d[1], 0.51)];
    k(c, mid, 0.041, 0.051, 0.032, x, 0.034, 0.044, 0);
    k(mid, d, 0.034, 0.044, 0.028, x, 0.039, 0.044, 0);
    k(d, d, 0.047, 0.052, 0.025, x, 0.04, 0.05, 0);
    k(d, [e[0] + 0.017, e[1] - 0.009], 0.041, 0.045, 0.027, x, 0.053, 0.053, 0);
  }
  if (fox) {
    // The brush flows directly out of the sacrum. Its base belongs to
    // the same isosurface as the croup, even at full extension.
    const radii = [0.117, 0.148, 0.171, 0.18, 0.168, 0.125, 0.006];
    const guide = b.tail.map(({ y, z }, i) => [z, y, radii[i]]);
    const samples = Array.from({ length: 256 }, (_, i) => spline(guide, i / 255));
    let index = 0;
    forms.push((x, y, z, d) => {
      if (z > -0.548 || y < 0.218) return d;
      while (index < 254 && z < samples[index + 1][0]) index++;
      while (index > 0 && z > samples[index][0]) index--;
      const [s, h, r] = samples[index],
        [a, m, w] = samples[index + 1];
      const t = sat((z - s) / (a - s)),
        slope = (m - h) / (a - s);
      const field =
        Math.sqrt(x * x + (y - mix(h, m, t)) ** 2 / (1 + slope * slope) + max(0, b.tail.at(-1).z - z) ** 2) -
        mix(r, w, t);
      const k = max(0, 1 - abs(field - d) / 0.142);
      return min(d, field) - 0.0355 * k * k;
    });
  }
  return (x, y, z) => {
    let d = 1.2;
    for (const f of forms) d = f(abs(x), y, z, d);
    return d;
  };
}

function brushPosition(b, p) {
  const tail = b.tail;
  for (let i = 1; i < tail.length; i++) {
    const a = tail[i - 1],
      d = tail[i];
    if (p.z >= d.z) {
      const k = sat((p.z - a.z) / (d.z - a.z));
      return (i - 1 + k) / (tail.length - 1);
    }
  }
  return 1;
}
function brushWeight(b, p) {
  if (!b.fox || p.z > -0.429) return 0;
  return max(smooth(-0.506, -0.853, p.z) * smooth(0.674, 0.919, p.y), smooth(-0.715, -0.957, p.z));
}
function coat(b, p) {
  const { fox, cow, ass, horse, honey, base, boot, ink, cream, shadow, head } = b;
  const { x, y, z } = p,
    side = abs(x),
    front = z > 0;
  const d =
    sin(z * 13 + y * 19) * 0.006 + cos(45 * x - 26 * y + 8 * z) * 0.004 + sin(z * 73 - y * 71) * 0.002;
  const throat = z > 0 ? smooth(0.3, head.z, z) : 0;
  const flank = y - throat * (head.y - 1) + d;
  const saddle = 1 - smooth(0.029, 0.197, side);
  const back = smooth(1.16, 1.36, flank) * (ass ? 0.62 : fox ? 0.48 : cow ? 0.21 : 0.3);
  let color = dye(base, honey, 0.13 + 0.32 * smooth(1.24, 0.818, flank) + 0.084 * sin(z * 4.138 + y * 3.2));
  color = dye(color, shadow, back * (0.39 + 0.61 * saddle));
  let edge = fox ? 0.79 : cow ? 0.635 : ass ? 0.77 : 0.69;
  if (cow) edge += 0.073 * cos(z * 6.1 + 0.23) + 0.094 * smooth(0.12, 0.43, z);
  if (fox) edge += 0.052 * cos(z * 5.7 + 0.5) + 0.109 * smooth(0.42, 0.83, z);
  if (ass) edge += 0.049 * cos(z * 5 - 0.3);
  let pale = smooth(edge + 0.088, edge - 0.041, flank);
  const distance = abs(z - (front ? (fox ? 0.575 : 0.304) : fox ? -0.413 : cow ? -0.911 : -0.694));
  const leg = smooth(0.286, 0.12, distance) * smooth(0.992, 0.585, y);
  if (fox || horse) pale *= 1 - leg;
  if (fox) {
    const bib = smooth(0.556, 0.924, z + 0.61 * (1.19 - y)) * (1 - smooth(0.1, 0.236, side));
    pale = max(pale, bib);
    color = dye(color, honey, 0.38 * smooth(0.955, 0.751, y));
    color = dye(color, shadow, 0.414 * smooth(0.992, 1.229, y) * smooth(0.76, 0.15, z));
    const auburn = 0.265 + 0.124 * cos(57 * x + 18 * y + 9 * z);
    color = dye(color, rgb(0x76432e), auburn * smooth(0.852, 1.138, y) * smooth(0.601, 0.174, z));
    const socks = smooth(
      front ? 0.77 : 0.63,
      front ? 0.538 : 0.49,
      y + 0.096 * (z - (front ? 0.526 : -0.435)) + 0.42 * d,
    );
    color = dye(color, boot, socks);
    color = dye(color, ink, 0.81 * smooth(0.45, 0.15, y));
    pale *= smooth(0.48, 0.75, y);
  } else if (ass) {
    // Dorsal stripe and the characteristic cross over the withers.
    const bar = abs(z - 0.138 + 0.38 * (1.188 - y) + d * 1.8);
    const mark = max(
      (1 - smooth(0.029, 0.063, bar)) * smooth(0.931, 1.164, y),
      saddle * saddle * smooth(1.124, 1.266, y),
    );
    color = dye(color, ink, 0.76 * mark);
    pale *= 1 - 0.608 * smooth(0.09, 0.252, side) * leg;
    color = dye(color, shadow, 0.613 * leg);
    pale = max(pale, smooth(0.486, 0.215, y) * 0.73);
  } else if (cow) {
    color = dye(color, shadow, 0.27 * smooth(1.04, 0.81, flank));
    pale *= 1 - 0.931 * leg;
    const sock = (front ? 0.328 : 0.255) + (x > 0 ? 0.041 : 0) + 0.036 * sin(22 * z + 8 * x) + d;
    pale = max(pale, smooth(sock + 0.038, sock - 0.02, y));
    pale = max(pale, 0.59 * smooth(0.139, 0.037, side) * smooth(0.295, 0.677, z) * smooth(1.111, 0.985, y));
  } else {
    color = dye(color, shadow, 0.242 + 0.232 * smooth(0.904, 1.312, y));
    color = dye(color, boot, smooth(0.721, 0.403, y + 0.026 * sin(z * 23)) * smooth(0.686, 0.517, y));
    const sock = front ? (x > 0 ? 0.116 : 0.26) : x > 0 ? 0.39 : 0.181;
    pale = max(
      0.48 * pale,
      smooth(sock + 0.012, sock - 0.014, y - 0.034 * sin(32 * x + 9 * z) - 0.027 * cos(19 * z) - d),
    );
  }
  color = dye(color, cream, pale);
  if (fox && z < -0.498) {
    const t = brushPosition(b, p),
      c = tailShape(b, t).p;
    const up = (y - c.y) / 0.168;
    let brush = dye(base, honey, 0.411 - 0.332 * up);
    brush = dye(brush, shadow, 0.867 * smooth(-0.041, 0.872, up) * smooth(0.046, 0.519, t));
    brush = dye(
      brush,
      cream,
      smooth(0.708, 0.778, t + 0.021 * cos(43 * x + 11 * y) - 0.024 * up + 0.016 * sin(34 * y - 16 * x)),
    );
    color = dye(color, brush, brushWeight(b, p));
  }
  const fold = smooth(0.11, 0.034, side) * smooth(0.9, 0.68, y) * (fox ? smooth(-0.89, -0.49, z) : 1);
  const waist = 1 - smooth(0.027, 0.212, abs(z + (fox ? 0.15 : cow ? 0.55 : 0.443)));
  return wash(
    color,
    (1 - 0.323 * fold) *
      (1 - 0.097 * waist * smooth(0.978, 0.818, y)) *
      (1 + 0.021 * sin(p.z * 23 + p.y * 16 + 3 * p.x)),
  );
}

// Blend along the actual surface (never across opposing inner legs).
function diffuse(g) {
  const links = g.p.map(() => new Set());
  for (let j = 0; j < g.tri.length; j += 3)
    for (let i = 0; i < 3; i++) {
      const a = g.tri[j + i],
        b = g.tri[j + ((i + 1) % 3)];
      links[a].add(b);
      links[b].add(a);
    }
  for (let i = 0; i < 15; i++) {
    const previous = g.skin;
    g.skin = previous.map((binding, id) => {
      if (g.p[id].y < 0.36 || (i > 5 && g.p[id].y < 0.484)) return binding;
      const total = {};
      for (const other of links[id]) {
        for (const [k, w] of Object.entries(previous[other]))
          if (w > 0.00002) total[k] = (total[k] ?? 0) + w / links[id].size;
      }
      return weights(binding, total, 0.81);
    });
  }
}
function musculatureSkin(b, p) {
  const leg = b.legs.find((l) => l.front === p.z > 0 && l.side === Math.sign(p.x || 1));
  const {
    front,
    keys,
    leg: [a, bend, joint, ankle, hoof],
  } = leg;
  const y = p.y,
    z = p.z;
  const center = mix(mix(a.z, bend.z, smooth(a.y, bend.y, y)), joint.z, smooth(bend.y + 0.018, joint.y, y));
  const distance = abs(z - center);
  // Let the inner contour fall away from the midline only once it
  // reaches a leg. Otherwise the sternum follows whichever hoof is nearer.
  const lateral = smooth(0.041, 0.174, abs(p.x));
  const shoulder = front ? 0.198 : 0.223;
  const bottom = b.cow ? 0.543 : b.fox ? 0.704 : b.ass ? 0.587 : 0.651;
  const low = smooth(bottom + 0.223, bottom - 0.156, y);
  const span = front ? 0.244 : 0.356;
  const flat = smooth(span + 0.041, 0.058, distance);
  const inPlane = smooth(0.002, 0.195, front ? z : -z);
  let w = smooth(a.y + shoulder, bend.y - 0.029, y) * (0.984 * flat + 0.016) * lateral * inPlane;
  const separated = smooth(bottom + 0.126, bottom - 0.036, y) * smooth(0.024, 0.121, abs(p.x)) * inPlane;
  const far = front ? 0.281 : 0.391;
  const skirt = smooth(far + 0.032, 0.098, distance);
  w = mix(w, 1, skirt * separated);
  const outer = smooth(0.043, 0.171, abs(p.x));
  w = mix(w, 1, low * skirt * outer * inPlane);
  w = mix(w, 1, smooth(bottom - 0.038, bottom - 0.105, y));
  w *= smooth(0.006, 0.092, abs(p.x));
  const near = smooth(a.y - 0.288, a.y + 0.156, y + 0.502 * (z - a.z));
  const core = weights('Body', neckSkin(b, p), near);
  let skin = weights(core, keys[0], w);
  const projected = y + (front ? -1 : 1) * 0.096 * (z - bend.z);
  const lower = smooth(bend.y + 0.103, bend.y - 0.139, projected);
  skin = weights(skin, keys[1], lower * w);
  skin = weights(skin, keys[2], smooth(joint.y + 0.078, joint.y - 0.056, y));
  skin = weights(skin, keys[3], smooth(ankle.y + 0.047, ankle.y - 0.042, y));
  skin = weights(skin, keys[4], smooth(hoof.y + 0.054, hoof.y - 0.011, y));
  if (b.fox && z < -0.51) skin = weights(skin, tailShape(b, brushPosition(b, p)).skin, brushWeight(b, p));
  return skin;
}

export function body(g, b) {
  sculpt(g, {
    box: [-0.433, -0.043, b.fox ? -2.251 : -1.48, 0.433, 1.906, b.fox ? 1.407 : 1.21],
    step: b.fox ? 0.022 : 0.0245,
    field: musculature(b),
    paint: (p) => coat(b, p),
    bind: (p) => musculatureSkin(b, p),
    tint: (p) => {
      // Rotate the fibre direction along the lower leg. The third
      // coordinate is carried by the unused finish channel.
      const brush = brushWeight(b, p);
      const drop = smooth(0.776, 0.529, p.y) * (1 - brush);
      const axis = p.z > 0 ? (b.fox ? 0.59 : 0.31) : b.fox ? -0.448 : b.cow ? -0.931 : -0.741;
      const z = p.z - axis,
        y = p.y - 0.653;
      const plane = brush > 0 ? (tailShape(b, brushPosition(b, p)).p.y - 1.084) * brush : 0;
      return [p.z + drop * (y - z), p.y - drop * (z + y) + 0.033 * sin(6.1 * p.z) - plane];
    },
    longitude: (p) => [b.fox ? 14 : 16, p.x],
  });
  diffuse(g);
  for (const l of b.legs) feet(g, b, l);
}

function feet(g, b, l) {
  const { keys, leg } = l,
    skin = keys.at(-1),
    foot = leg.at(-1),
    { x, y, z } = foot;
  if (b.fox) {
    const toes = dye(b.boot, b.ink, 0.65);
    bead(g, [x, 0.053, z - 0.016], 0.059, 0.051, 0.078, skin, (u, a) => wash(toes, 0.66 + 0.381 * u));
    for (let i = -1.5; i <= 1.5; i++) {
      const dx = x + 0.027 * i,
        dz = z + 0.066 - 0.013 * i * i;
      bead(g, [dx, 0.034, dz], 0.021, 0.033, 0.039, skin, (u, a) => wash(b.boot, 0.42 + 0.667 * u), {
        steps: 5,
        n: 7,
      });
      sweep(
        g,
        [
          [dx, 0.032, dz + 0.022, 0.008],
          [dx + 0.002 * i, 0.024, dz + 0.039, 0.007],
          [dx + 0.003 * i, 0.012, dz + 0.047, 0.001],
        ],
        skin,
        rgb(0x504149),
        { slot: 3, n: 5, steps: 3 },
      );
    }
    return;
  }
  const scale = b.ass ? 0.913 : b.cow ? 0.953 : 1;
  const outer = dye(b.ink, rgb(0x614a3f), b.cow ? 0.31 : 0.46);
  for (const s of b.cow ? sides : [0]) {
    const rows = [
      [0.001, 0.071, 0.097, 0.016],
      [0.008, 0.073, 0.099, 0.016],
      [0.021, 0.071, 0.094, 0.011],
      [0.054, 0.065, 0.081, 0.001],
      [0.073, 0.061, 0.074, -0.005],
      [0.08, 0.059, 0.069, -0.006],
      [0.088, 0.054, 0.059, -0.007],
      [0.101, 0.044, 0.047, -0.013],
    ];
    loft(g, rows.length - 1, b.cow ? 12 : 16, (t, i) => {
      let [h, w, r, offset] = rows[i];
      const anchor = x + s * scale * (0.038 - 0.004 * t),
        center = new V(anchor, h * scale, z + scale * offset);
      const tint = [0.58, 0.87, 0.98, 1.16, 1.19, 0.89, 0.83, 0.73][i];
      return {
        center,
        rim: (a) => {
          const nose = sin(a),
            lateral = cos(a);
          const width = w * (s ? 0.49 : 1) * (0.957 + 0.079 * nose);
          const inner = s && lateral * s < 0;
          const pos = center
            .clone()
            .add(new V(width * lateral + s * 0.007 * nose, 0, r * nose).multiplyScalar(scale));
          return {
            point: pos,
            skin,
            uv: [pos.x, pos.y],
            finish: [3, 0.38],
            color: wash(outer, tint * (inner ? 0.764 : 1)),
          };
        },
      };
    });
    if (b.cow)
      bead(g, [x + s * 0.035, 0.117, z - 0.07], 0.019, 0.026, 0.023, skin, outer, {
        slot: 3,
        n: 7,
        steps: 4,
      });
  }
}

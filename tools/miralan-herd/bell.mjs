import { V, rgb, sin, cos, abs, dye, wash, loft, sweep, bead, axisX, axisZ, tau } from './carve.mjs';
import { musculature } from './hide.mjs';
import { Quaternion as Q } from 'three';

// Find the outline at the base of the dewlap, then borrow the surrounding
// skin weights. The woven band must keep following the throat when it bends.
function strap(g, b) {
  const field = musculature(b),
    n = 72;
  const { p, skin } = g;
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const a = (tau * i) / n,
      dir = new V(sin(a), -cos(a), 0.277 * cos(a));
    const start = new V(0, 1.063, 0.617);
    let min = 0.06,
      max = 0.463;
    for (let k = 0; k < 14; k++) {
      const t = (min + max) * 0.5;
      const pt = start.clone().addScaledVector(dir, t);
      if (field(pt.x, pt.y, pt.z) < 0) min = t;
      else max = t;
    }
    const center = start.clone().addScaledVector(dir, max + 0.009);
    const bind = {};
    let sum = 0;
    for (let k = 0; k < p.length; k++) {
      const d = p[k].distanceToSquared(center);
      if (d > 0.0022) continue;
      const w = 1 / (d + 0.00006);
      for (const [j, v] of Object.entries(skin[k])) bind[j] = (bind[j] ?? 0) + w * v;
      sum += w;
    }
    if (!sum) throw Error('Collar misses the coat');
    for (const k of Object.keys(bind)) bind[k] /= sum;
    rows.push({ center, bind });
  }
  const leather = rgb(0x862928),
    trim = rgb(0xf2b657),
    thread = rgb(0xd04c28);
  const axis = new V(0, 0.277, 1).normalize();
  loft(
    g,
    n,
    12,
    (t, i) => {
      const { center, bind } = rows[i];
      const line = rows[(i + 1) % n].center
        .clone()
        .sub(rows[(i - 1 + n) % n].center)
        .normalize();
      const out = line.clone().cross(axis).normalize();
      const stud = Math.round(t * 36) % 2;
      return {
        center,
        rim: (a) => {
          const across = Math.sign(cos(a)) * abs(cos(a)) ** 0.53;
          const up = Math.sign(sin(a)) * abs(sin(a)) ** 0.61;
          const point = center
            .clone()
            .addScaledVector(out, 0.014 * up)
            .addScaledVector(axis, 0.029 * across);
          const border = abs(across) > 0.882;
          const color = border ? trim : up > 0 && stud ? thread : leather;
          return {
            point,
            color: wash(color, 0.832 + 0.168 * up),
            skin: bind,
            uv: [t * 1.473, across * 0.029],
            finish: [15, 0.254],
          };
        },
      };
    },
    false,
  );
  for (let i = 3; i < n; i += 6) {
    const { center, bind } = rows[i];
    const offset = center.clone().addScaledVector(new V(sin((i * tau) / n), -cos((i * tau) / n), 0), 0.013);
    bead(g, offset, 0.009, 0.009, 0.009, bind, trim, { n: 6, steps: 4, slot: 15, shine: 1 });
  }
  b.pose.get('Bell').copy(rows[0].center);
  b.tie = rows[0].bind;
}

export function collar(g, b) {
  if (!b.cow) return;
  strap(g, b);
  const skin = 'Bell',
    p = b.pose.get(skin);
  const brass = rgb(0xcf842c),
    gold = rgb(0xffce69),
    verdigris = rgb(0x3b6459),
    dark = rgb(0x4e2a24);
  const at = (x, y, z) => [x + p.x, y + p.y, z + p.z];
  // The arch passes under the binding. The return edge of the lip,
  // interior and swinging tongue remain visible from a low camera.
  sweep(
    g,
    [
      [-0.031, -0.068, 0],
      [-0.023, -0.023, 0],
      [0, -0.011, 0],
      [0.023, -0.023, 0],
      [0.031, -0.068, 0],
    ].map((row) => [...at(...row), 0.008]),
    skin,
    (t, a) => dye(brass, gold, 0.48 + 0.35 * sin(a)),
    { steps: 12, n: 7, axis: axisZ, slot: 15 },
  );
  const rows = [
    [-0.042, 0.004, dark],
    [-0.047, 0.032, brass],
    [-0.058, 0.045, gold],
    [-0.064, 0.048, dark],
    [-0.065, 0.049, brass],
    [-0.075, 0.052, brass],
    [-0.102, 0.058, brass],
    [-0.117, 0.062, verdigris],
    [-0.121, 0.063, dark],
    [-0.124, 0.069, gold],
    [-0.132, 0.07, brass],
    [-0.137, 0.067, brass],
    [-0.137, 0.059, dark],
    [-0.074, 0.044, dark],
    [-0.062, 0.027, dark],
    [-0.061, 0.004, dark],
  ];
  loft(g, rows.length - 1, 24, (t, i) => {
    const [y, w, tone] = rows[i],
      center = new V(...at(0, y, 0));
    return {
      center,
      rim: (a) => {
        const point = new V(...at(w * cos(a), y + 0.00247 * cos(4 * a), w * 0.774 * sin(a)));
        const engraving = i === 6 && cos(12 * a) > 0;
        const color = engraving ? dye(brass, verdigris, 0.882) : tone;
        return {
          point,
          skin,
          color: wash(color, 0.892 + 0.116 * sin(4 * a)),
          uv: [a * 0.04, y],
          finish: [15, engraving ? 0.37 : 0.899],
        };
      },
    };
  });
  sweep(
    g,
    [
      [...at(0, -0.056, 0), 0.006],
      [...at(0, -0.136, 0.001), 0.007],
    ],
    skin,
    dark,
    { steps: 3, slot: 15 },
  );
  bead(g, at(0, -0.138, 0.001), 0.015, 0.016, 0.014, skin, brass, { slot: 15, n: 8, steps: 5 });
}

export function suspension(b, frame, u, travel, nod) {
  if (!b.cow) return;
  const anchor = b.pose.get('Bell');
  const point = new V(),
    neckPose = new Map();
  function transform(name) {
    if (neckPose.has(name)) return neckPose.get(name);
    const j = b.joints.find((j) => j.name === name),
      v = frame[name];
    const p = v.translation ? new V().fromArray(v.translation) : j.p.clone().sub(b.pose.get(j.parent));
    const q = new Q().fromArray(v.rotation);
    if (j.parent) {
      const parent = transform(j.parent);
      p.applyQuaternion(parent.q).add(parent.p);
      q.premultiply(parent.q);
    }
    const entry = { p, q };
    neckPose.set(name, entry);
    return entry;
  }
  for (const [key, w] of Object.entries(b.tie)) {
    if (w < 0.0001) continue;
    const { p, q } = transform(key);
    point.addScaledVector(anchor.clone().sub(b.pose.get(key)).applyQuaternion(q).add(p), w);
  }
  const base = transform('Neck1'),
    inv = base.q.clone().invert();
  const swing = -0.21 + 0.126 * travel * sin(u * tau * 2 - 0.839) - 0.228 * nod;
  frame.Bell.translation = point.sub(base.p).applyQuaternion(inv).toArray();
  frame.Bell.rotation = inv
    .multiply(new Q().setFromAxisAngle(axisZ, (0.076 * travel + 0.027) * sin(u * tau - 0.53)))
    .multiply(new Q().setFromAxisAngle(axisX, swing))
    .toArray();
}

// Small ornaments shared by the spirits. The band and jewel sit in
// the same local frame; the bail is modelled even on the smallest bell.
import {
  axisX,
  axisY,
  axisZ,
  xyz,
  loft,
  sweep,
  bead,
  smooth,
  dye,
  wash,
  rgb,
  cos,
  sin,
  abs,
  min,
  tau,
} from '../miralan-herd/carve.mjs';
export const ink = rgb(0x291829),
  brown = rgb(0x74322a),
  amber = rgb(0xe89023),
  gold = rgb(0xf6c456),
  honey = rgb(0xffde82);
export const jade = rgb(0x10a694),
  deep = rgb(0x1b4c54),
  foam = rgb(0x9ce5c7),
  red = rgb(0xd13125),
  pearl = rgb(0xfff4d4);
export const brass = rgb(0x985326),
  umber = rgb(0x563532),
  blossom = rgb(0xff8c82);

export function rim(g, p, axis, r, thick, bind, color = gold, opt = {}) {
  const { slot = 15, shine = 0.89, n = 7, m = 21, ellipse = 1 } = opt;
  const normal = xyz(axis).normalize(),
    center = xyz(p);
  const right = normal
    .clone()
    .cross(abs(normal.x) < 0.911 ? axisX : axisY)
    .normalize();
  const tangent = right.clone().cross(normal);
  const rows = Array.from({ length: m + 1 }, (_, i) => {
    const a = (tau * i) / m;
    const q = center
      .clone()
      .addScaledVector(right, r * cos(a))
      .addScaledVector(tangent, r * ellipse * sin(a));
    return [...q.toArray(), typeof thick === 'function' ? thick(a) : thick];
  });
  sweep(g, rows, bind, color, { axis: normal, steps: m, n, slot, shine, cap: false });
}

export function setting(g, at, normal, rx, ry, h, bind, color = jade, opt = {}) {
  const n = xyz(normal).normalize(),
    q = xyz(at);
  const right = (abs(n.y) > 0.91 ? axisZ : axisY).clone().cross(n).normalize(),
    up = n.clone().cross(right);
  const m = opt.n ?? 15;
  bead(
    g,
    q,
    rx,
    ry,
    h,
    bind,
    (t, a) => dye(wash(color, 0.711 + 0.478 * t), pearl, 0.183 * smooth(0.69, 1, t)),
    {
      right,
      up,
      steps: opt.steps ?? 9,
      n: m,
      slot: opt.slot ?? 46,
      shine: opt.shine ?? 0.96,
    },
  );
  if (opt.rim !== false) {
    const rows = Array.from({ length: m + 1 }, (_, i) => {
      const a = (tau * i) / m;
      const p = q
        .clone()
        .addScaledVector(right, rx * cos(a))
        .addScaledVector(up, ry * sin(a));
      return [...p.toArray(), opt.rim ?? min(rx, ry) * 0.164];
    });
    sweep(g, rows, bind, opt.metal ?? gold, { n: 6, slot: 15, steps: m, cap: false, axis: n });
  }
}

export function iris(g, at, axis, w, h, d, bind, opt = {}) {
  const n = xyz(axis).normalize(),
    origin = xyz(at),
    right = axisY.clone().cross(n).normalize();
  const up = n.clone().cross(right).normalize();
  const tilt = opt.tilt ?? 0;
  up.applyAxisAngle(n, tilt);
  right.applyAxisAngle(n, tilt);
  const color = opt.color ?? amber;
  loft(g, opt.steps ?? 14, opt.n ?? 22, (t) => {
    const v = 3.108 * (t - 0.5),
      center = origin.clone().addScaledVector(up, h * sin(v));
    return {
      center,
      rim: (a) => {
        const x = cos(v) * cos(a),
          z = cos(v) * sin(a);
        const point = center
          .clone()
          .addScaledVector(right, w * x)
          .addScaledVector(n, d * z);
        return {
          point,
          skin: bind,
          color: typeof color === 'function' ? color(t, a) : color,
          uv: [x, sin(v)],
          finish: [opt.slot ?? 43, z >= 0 ? 1 : -1],
        };
      },
    };
  });
}
export function charm(b, id, p, parent, s = 1) {
  const { g } = b;
  const base = xyz(p),
    joint = b.joint(id, base, parent);
  const down = base.clone().addScaledVector(axisY, -0.096 * s);
  rim(g, base, axisX, 0.029 * s, 0.008 * s, joint, red);
  rim(g, base.clone().addScaledVector(axisY, -0.034 * s), axisZ, 0.024 * s, 0.0071 * s, joint, brass);
  bead(g, down, 0.052 * s, 0.056 * s, 0.052 * s, joint, (u) => dye(brass, gold, smooth(0.065, 0.581, u)), {
    n: 13,
    steps: 9,
    slot: 15,
    shine: 0.92,
  });
  rim(g, down, axisY, 0.051 * s, 0.006 * s, joint, honey);
  setting(
    g,
    down.clone().addScaledVector(axisZ, 0.048 * s),
    axisZ,
    0.017 * s,
    0.017 * s,
    0.008 * s,
    joint,
    jade,
    { rim: false, n: 9 },
  );
  return joint;
}
export function random(seed) {
  let v = seed;
  return () => {
    v = (Math.imul(1664525, v) + 1013904223) >>> 0;
    return v / 4294967296;
  };
}

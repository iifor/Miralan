// Independent modelling space for each animal. Back +Y, nose +Z.
// Keep guides, per-vertex pigments and bone influences together as we loft.
import { Vector3 as V } from 'three';
export { V };
export const sides = [-1, 1],
  tau = 2 * Math.PI;
export const { sin, cos, pow, abs, min, max, hypot } = Math;
export const mix = (a, b, t) => a + (b - a) * t,
  sat = (x) => max(0, min(1, x));
export function smooth(a, b, x) {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const dye = (a, b, t) => a.map((c, i) => mix(c, b[i], sat(t)));
export const wash = (a, t) => a.map((c) => c * t);
export const rgb = (n) => [n >> 16, (n >> 8) & 255, n & 255];
export function weights(a, b, t) {
  const v = {};
  const add = (dict, w) => {
    for (const [k, n] of Object.entries(typeof dict === 'string' ? { [dict]: 1 } : dict))
      v[k] = (v[k] ?? 0) + w * n;
  };
  add(a, 1 - sat(t));
  add(b, sat(t));
  return v;
}
export function spline(rows, u) {
  const t = sat(u) * (rows.length - 1),
    i = min(rows.length - 2, Math.floor(t)),
    f = t - i;
  const a = rows[max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[min(i + 2, rows.length - 1)];
  return b.map(
    (v, j) =>
      v +
      0.5 * f * (c[j] - a[j] + f * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + f * (3 * (v - c[j]) + d[j] - a[j]))),
  );
}
export const xyz = (p) => (p.isVector3 ? p.clone() : new V(...p.slice(0, 3)));
export const axisX = new V(1, 0, 0),
  axisY = new V(0, 1, 0),
  axisZ = new V(0, 0, 1);
export class Hide {
  p = [];
  normals = [];
  tri = [];
  color = [];
  uv = [];
  finish = [];
  skin = [];
  vertex(pt, color, bind, uv = [pt.z, pt.y], finish = [0, 1]) {
    const id = this.p.length;
    this.p.push(pt);
    this.normals.push(new V());
    this.color.push(typeof color === 'function' ? color(pt) : color);
    this.uv.push(uv);
    this.finish.push(finish);
    this.skin.push(typeof bind === 'function' ? bind(pt) : bind);
    return id;
  }
  face(a, b, c) {
    this.tri.push(a, b, c);
  }
  // Split at a ring for a separate contact surface without introducing
  // an abrupt change in the normal field at the material boundary.
  copyFaces(source, begin, end) {
    const remap = new Map();
    this.stitched ??= new Map();
    for (let i = begin; i < end; i++) {
      const old = source.tri[i];
      if (!remap.has(old)) {
        const id = this.vertex(
          source.p[old],
          source.color[old],
          source.skin[old],
          source.uv[old],
          source.finish[old],
        );
        remap.set(old, id);
        this.stitched.set(id, source.normals[old]);
      }
      this.tri.push(remap.get(old));
    }
  }
  normalise() {
    this.normals.forEach((n) => n.set(0, 0, 0));
    const ba = new V(),
      ca = new V();
    for (let i = 0; i < this.tri.length; i += 3) {
      const [a, b, c] = this.tri.slice(i, i + 3);
      ba.subVectors(this.p[b], this.p[a]).cross(ca.subVectors(this.p[c], this.p[a]));
      for (const j of [a, b, c]) this.normals[j].add(ba);
    }
    for (const n of this.normals) n.normalize();
    this.stitched?.forEach((n, i) => this.normals[i].copy(n));
  }
}
// Each station returns a centre and a varying cross section. For an
// indentation (ears or mouth) take winding once from a convex section.
export function loft(g, steps, sides, section, cap = true) {
  const rings = [],
    centres = [];
  for (let i = 0; i <= steps; i++) {
    const frame = section(i / steps, i),
      ring = [];
    centres.push(frame.center);
    for (let j = 0; j < sides; j++) {
      const { point, color, skin, uv, finish } = frame.rim((tau * j) / sides, j);
      ring.push(g.vertex(point, color, skin, uv, finish));
    }
    rings.push(ring);
  }
  const k = Math.floor(steps / 2),
    r = rings[k];
  const c = g.p[r[0]],
    d = g.p[r[1]].clone().sub(c);
  const forward = d.cross(g.p[rings[k + 1][0]].clone().sub(c)).dot(c.clone().sub(centres[k])) > 0;
  const face = (a, b, c) => (forward ? g.face(a, b, c) : g.face(a, c, b));
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) {
      const a = rings[i],
        b = rings[i + 1],
        next = (j + 1) % sides;
      face(a[j], a[next], b[j]);
      face(b[j], a[next], b[next]);
    }
  if (cap)
    for (const end of [0, steps]) {
      const ring = rings[end],
        a = ring[0];
      const id = g.vertex(centres[end], g.color[a], g.skin[a], g.uv[a], g.finish[a]);
      for (let j = 0; j < sides; j++) {
        const p = ring[j],
          q = ring[(j + 1) % sides];
        if (end) face(id, p, q);
        else face(id, q, p);
      }
    }
}
// Guide knots are [x,y,z,halfWidth,halfDepth]. Projecting the previous
// normal into the new tangent frame avoids flips on nearly straight locks.
export function sweep(
  g,
  rows,
  skin,
  color,
  {
    steps = 2 * (rows.length - 1),
    n = 7,
    axis = axisX,
    slot = 0,
    shine = 1,
    scale = 1,
    cap = true,
    hair = 0,
  } = {},
) {
  let lateral = axis.clone();
  const length = rows.slice(1).reduce((l, r, i) => l + xyz(r).distanceTo(xyz(rows[i])), 0);
  loft(
    g,
    steps,
    n,
    (u) => {
      const r = spline(rows, u),
        center = xyz(r),
        w = max(0.00045, r[3]),
        h = max(0.00045, r[4] ?? w);
      const along = xyz(spline(rows, u + 0.003))
        .sub(xyz(spline(rows, u - 0.003)))
        .normalize();
      if (abs(along.dot(lateral)) > 0.995) lateral = abs(along.y) > 0.9 ? axisZ.clone() : axisY.clone();
      const across = along.clone().cross(lateral).normalize();
      lateral = across.clone().cross(along);
      return {
        center,
        rim: (a) => {
          const point = center
            .clone()
            .addScaledVector(lateral, w * cos(a))
            .addScaledVector(across, h * sin(a));
          return {
            point,
            color: typeof color === 'function' ? color(u, a, point) : color,
            skin: typeof skin === 'function' ? skin(point, u, a) : skin,
            uv: [
              u * length * scale,
              hair ? hair + (cos(a) + 0.258 * sin(a)) * rows[1][3] : w * scale * (cos(a) + 0.434 * sin(a)),
            ],
            finish: [slot, typeof shine === 'function' ? shine(u, a) : shine],
          };
        },
      };
    },
    cap,
  );
}
export function bead(g, at, rx, ry, rz, skin, color, opt = {}) {
  const mid = xyz(at),
    up = opt.up ?? axisY,
    right = opt.right ?? axisX;
  const ahead = right.clone().cross(up).normalize();
  loft(g, opt.steps ?? 7, opt.n ?? 10, (u) => {
    const t = (u - 0.5) * 3.08,
      center = mid.clone().addScaledVector(up, sin(t) * ry);
    return {
      center,
      rim: (a) => {
        const point = center
          .clone()
          .addScaledVector(ahead, sin(a) * cos(t) * rz)
          .addScaledVector(right, cos(a) * cos(t) * rx);
        return {
          point,
          color: typeof color === 'function' ? color(u, a, point) : color,
          skin,
          uv: [point.x, point.y],
          finish: [opt.slot ?? 0, opt.shine ?? 0.6],
        };
      },
    };
  });
}

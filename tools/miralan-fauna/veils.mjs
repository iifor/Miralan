import {
  axisX,
  axisY,
  xyz,
  sweep,
  weights,
  smooth,
  dye,
  cos,
  sin,
  abs,
  min,
  max,
} from '../miralan-herd/carve.mjs';
import { honey, pearl } from './charm.mjs';

// Single continuous patch including the fluted edge and the raised rays.
// A thin rim repeats the *same* stations and skin weights as the sheet.
export function silk(g, at, color, skin, options = {}) {
  const { u = 22, v = 29, slot = 49, folds = 11, flip = false, rim = 0.006, edge = honey } = options;
  const grid = [];
  for (let i = 0; i <= u; i++) {
    const row = [],
      t = i / u;
    for (let j = 0; j <= v; j++) {
      const s = j / v;
      const p = at(t, s);
      const bind = typeof skin === 'function' ? skin(t, s, p) : skin;
      const tone = typeof color === 'function' ? color(t, s, p) : color;
      const id = g.vertex(p, tone, bind, [t, s], [slot, folds]);
      row.push(id);
      if (i && j) {
        const before = grid[i - 1],
          a = before[j - 1],
          b = before[j],
          c = row[j - 1];
        if (flip) {
          g.face(a, c, b);
          g.face(b, c, id);
        } else {
          g.face(a, b, c);
          g.face(b, id, c);
        }
      }
    }
    grid.push(row);
  }
  if (rim)
    for (const path of [grid.map((r) => r[0]), grid.at(-1), grid.map((r) => r[v])]) {
      const foot = path.length - 1;
      const rows = path.map((id, i) => [
        ...g.p[id].toArray(),
        rim * (0.644 + 0.337 * sin((i / foot) * Math.PI)),
      ]);
      const tangent = xyz(rows[foot]).sub(xyz(rows[0])).normalize();
      sweep(
        g,
        rows,
        (pt, t) => {
          const j = min(foot - 1, Math.floor(t * foot));
          return weights(g.skin[path[j]], g.skin[path[j + 1]], t * foot - j);
        },
        edge,
        { n: 5, steps: foot, axis: abs(tangent.x) < 0.71 ? axisX : axisY, slot: 15, shine: 0.748 },
      );
    }
}
export function stations(keys, t) {
  const q = min(1, max(0, t)) * (keys.length - 1),
    i = min(keys.length - 2, Math.floor(q));
  return weights(keys[i], keys[i + 1], q - i);
}
export function petal(g, origin, reach, width, skin, start, end, options = {}) {
  const q = xyz(origin),
    axis = xyz(reach),
    up = axis.clone().normalize();
  const side = up
      .clone()
      .cross(options.normal ?? axisY)
      .normalize(),
    n = side.clone().cross(up);
  const curl = options.curl ?? 0.075;
  const tint = options.rim ?? pearl;
  const at = (t, s) => {
    const r = (s - 0.5) * 2,
      fan = 0.031 + sin(t * 3.14) ** 0.816;
    const p = q.clone().addScaledVector(axis, t);
    return p
      .addScaledVector(side, fan * width * r)
      .addScaledVector(n, curl * sin(t * 3.08) + width * fan * (0.234 * r * r - 0.14 * cos(r * 4)));
  };
  silk(
    g,
    at,
    (u, v) => dye(dye(start, end, smooth(0.0, 0.952, u)), tint, 0.462 * smooth(0.35, 0.514, abs(v - 0.5))),
    skin,
    { u: 10, v: 8, rim: 0, folds: 7, slot: options.slot ?? 49 },
  );
}

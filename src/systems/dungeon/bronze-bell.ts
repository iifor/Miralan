import * as T from 'three';
import type { Light } from './light';
import { Craft, tau, type XYZ } from './craft';

const ribs = 48;

/** A flared, hollow casting with an oval cross-section. The lip climbs
 * into an arch at the centre of each wide face. No clapper or central rod. */
export function bowlPoint(a: number, r: number, h: number, rise = 0): XYZ {
  return [1.13 * r * Math.sin(a), h + rise * Math.cos(a) ** 2, 0.89 * r * Math.cos(a)];
}

export function castBell(bell: T.Group, fx: Light) {
  const m = new Craft();
  const tier = (c: number, a: number, h: number, r: number, y: number, sweep = 0, sweep2 = sweep) => {
    for (let i = 0; i < ribs; i++) {
      const u = (tau * i) / ribs,
        v = (tau * (i + 1)) / ribs;
      m.quad(
        c,
        bowlPoint(u, a, h, sweep),
        bowlPoint(v, a, h, sweep),
        bowlPoint(v, r, y, sweep2),
        bowlPoint(u, r, y, sweep2),
        0.76,
        1,
      );
    }
  };
  const bronze = 0x906431,
    worn = 0xd99543,
    dark = 0x265154,
    edge = 0xffca75;
  // Closed crown, turning section and return up the inside. Relief on the
  // exterior stays outside the inner wall even when seen from directly below.
  tier(worn, 0.015, -0.34, 0.69, -0.37);
  tier(bronze, 0.69, -0.37, 0.78, -0.57);
  tier(dark, 0.78, -0.57, 0.935, -1.92, 0, 0.07);
  tier(bronze, 0.935, -1.92, 1.077, -2.35, 0.07, 0.235);
  tier(worn, 1.077, -2.35, 1.134, -2.43, 0.235);
  tier(edge, 1.134, -2.43, 0.968, -2.43, 0.235);
  tier(bronze, 0.968, -2.43, 0.804, -1.88, 0.235, 0.07);
  tier(0x493628, 0.804, -1.88, 0.642, -0.69, 0.07, 0);
  tier(0x5e422c, 0.642, -0.69, 0.008, -0.56);
  for (const [y, r] of [
    [-0.54, 0.79],
    [-0.71, 0.81],
    [-1.82, 0.943],
    [-1.95, 0.962],
  ] as const)
    tier(worn, r, y, r, y + 0.048, y < -1 ? 0.07 : 0);
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    m.quad(
      i % 4 ? 0x5eb39b : edge,
      bowlPoint(a, 1.04, -2.205, 0.18),
      bowlPoint(a + 0.057, 1.016, -2.13, 0.15),
      bowlPoint(a, 0.982, -2.03, 0.112),
      bowlPoint(a - 0.057, 1.016, -2.13, 0.15),
    );
  }
  // Four groups of three-by-three studs, separated by the raised ridges.
  for (let side = 0; side < 4; side++) {
    const at = (tau * side) / 4;
    m.rod(bronze, bowlPoint(at, 0.74, -0.39), bowlPoint(at, 0.974, -1.95, 0.07), 0.052, 0.076);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const a = at + 0.4 + i * 0.373,
          h = -0.92 - j * 0.323,
          r = 0.82 + j * 0.038;
        m.rod(worn, bowlPoint(a, r, h), bowlPoint(a, r + 0.127, h), 0.087, 0.057, 8);
        m.shape(new T.IcosahedronGeometry(0.06), edge, ...bowlPoint(a, r + 0.13, h));
      }
  }
  m.shape(new T.TorusGeometry(0.21, 0.065, 6, 20), worn, 0, -0.193, 0);
  m.lathe(
    bronze,
    0,
    0,
    0,
    [
      [0.28, -0.375],
      [0.29, -0.326],
      [0.19, -0.288],
      [0, -0.288],
    ],
    16,
  );
  m.mount(bell, fx.stone);
}

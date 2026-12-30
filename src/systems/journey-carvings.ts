import * as THREE from 'three';
import { color, LANTERN_BASE, PAPER_GLOW, type ColorKey } from '@/content/palette';
import type { FishKind } from '@/content/fish';
import { ALWAYS_COLOR, GeometryBuilder } from '@/engine/render/geometry-builder';

/** Small painted carvings with their own local origin, including in the far charts. */
export function sculpt(shine = LANTERN_BASE + 0.25) {
  const g = new GeometryBuilder();
  const pose = new THREE.Matrix4();
  function part(shape: THREE.BufferGeometry, key: ColorKey, x = 0, y = 0, z = 0, lit = false) {
    g.meshSmooth(shape, pose.makeTranslation(x, y, z), color(key) + (lit ? shine : 0), ALWAYS_COLOR);
    shape.dispose();
  }
  function rod(a: number[], b: number[], radius: number, key: ColorKey, lit = false) {
    const start = new THREE.Vector3().fromArray(a),
      end = new THREE.Vector3().fromArray(b);
    const axis = end.clone().sub(start);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const mid = start.lerp(end, 0.5);
    part(
      new THREE.CylinderGeometry(radius, radius, axis.length(), 6).applyQuaternion(q),
      key,
      mid.x,
      mid.y,
      mid.z,
      lit,
    );
  }
  return { part, rod, build: () => g.build() };
}

// Nose to +X. The body, each folded fin and the bifurcated tail are cut separately.
// The two inlays have the same vermilion notch through the eye as the paper rubbing.
const pleats: Record<FishKind, ColorKey> = {
  minnow: 'sky',
  crucian: 'green',
  carp: 'orange',
  trout: 'pink',
  koi: 'red',
  mackerel: 'slateTile',
  seabream: 'clayTile',
  bluefin: 'blue',
};
export function carving(kind: 'dark' | 'sun' | 'guide' | 'tail' | 'bank', paper?: FishKind, gilded = false) {
  const guide = kind === 'guide' || kind === 'tail';
  const { part, rod, build } = sculpt(guide ? PAPER_GLOW : undefined);
  const dark = kind === 'dark';
  const body = dark
    ? 'slateTile'
    : paper === 'bluefin' || paper === 'mackerel'
      ? 'sky'
      : paper === 'carp'
        ? 'yellow'
        : 'cream';
  const stripe = dark ? 'sky' : guide ? (paper ? pleats[paper] : 'red') : 'orange';
  const relief = (points: number[][], key: ColorKey, lit = false) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    part(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }), key, 0, 0, -0.018, lit);
  };
  if (kind !== 'guide') {
    // The free tail rotates about the base of the fork.
    const base = kind === 'tail' ? 0 : -0.35;
    for (const s of [-1, 1]) {
      relief(
        [
          [base + 0.06, 0],
          [base - 0.09, s * 0.095],
          [base - 0.32, s * 0.21],
          [base - 0.25, s * 0.065],
          [base - 0.15, 0],
        ],
        stripe,
        guide,
      );
      rod([base, 0, 0], [base - 0.215, s * 0.11, 0], 0.018, body);
      if (gilded) rod([base - 0.09, s * 0.095, 0], [base - 0.32, s * 0.21, 0], 0.014, 'yellow', true);
    }
    if (kind === 'tail') return build();
  }
  relief(
    [
      [-0.25, 0.08],
      [-0.32, 0.21],
      [-0.1, 0.19],
      [0.15, 0.1],
    ],
    stripe,
    guide,
  );
  relief(
    [
      [-0.2, -0.045],
      [-0.31, -0.16],
      [-0.08, -0.11],
    ],
    stripe,
    guide,
  );
  const oval = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    key: ColorKey,
    lit = false,
  ) => part(new THREE.SphereGeometry(1, 14, 9).scale(rx, ry, rz), key, x, y, z, lit);
  oval(0.05, 0, 0, 0.39, 0.148, 0.115, body, guide);
  oval(-0.24, 0, 0, 0.15, 0.068, 0.054, body, guide);
  for (const s of [-1, 1]) {
    if (gilded) {
      // The same fine lines as the original riverside drawing. Keep the
      // spotted coat and the red eye; gild only the folds that caught light.
      rod([-0.26, 0.03, s * 0.07], [-0.078, 0.086, s * 0.095], 0.014, 'yellow', true);
      rod([-0.078, 0.086, s * 0.095], [0.16, 0.1, s * 0.086], 0.014, 'yellow', true);
      rod([0.16, 0.1, s * 0.086], [0.277, 0.074, s * 0.075], 0.013, 'yellow', true);
      rod([-0.105, -0.116, s * 0.067], [0.12, -0.132, s * 0.05], 0.012, 'yellow', true);
    }
    oval(0.305, 0.025, 0.085 * s, 0.056, 0.056, 0.014, stripe);
    oval(0.31, 0.025, 0.096 * s, 0.033, 0.033, 0.016, 'ink');
    oval(0.32, 0.032, 0.11 * s, 0.012, 0.012, 0.007, 'cream', true);
    part(
      new THREE.OctahedronGeometry(1).scale(0.145, 0.042, 0.041).rotateZ(0.56),
      stripe,
      0.061,
      -0.09,
      s * 0.112,
      guide,
    );
    for (let i = 0; i < 4; i++) {
      const z = s * (0.092 - Math.max(0, i - 1) * 0.008);
      if (paper === 'mackerel')
        part(new THREE.BoxGeometry(0.028, 0.133, 0.028).rotateZ(0.32), stripe, 0.12 - i * 0.091, 0.05, z);
      else if (paper === 'koi') oval(0.14 - i * 0.12, i % 2 ? 0.065 : 0, z, 0.063, 0.066, 0.034, stripe);
      else if (paper === 'trout')
        for (let j = 0; j < 2; j++)
          oval(0.13 - i * 0.091 - j * 0.045, 0.052 - j * 0.061, z * 1.18, 0.022, 0.022, 0.018, stripe);
      else oval(0.12 - i * 0.091, 0.061, z, 0.04, 0.033, 0.012, stripe);
    }
  }
  if (kind === 'bank') {
    part(new THREE.CylinderGeometry(0.24, 0.31, 0.105, 10).scale(1, 0.96, 0.42), 'stone', 0, -0.15, 0);
    for (const s of [-1, 1]) {
      rod([0.22, 0.027, s * 0.102], [0.426, 0.027, s * 0.062], 0.011, 'red');
      rod([-0.15, 0.055, s * 0.117], [0.12, 0.055, s * 0.117], 0.011, 'teal');
    }
    part(new THREE.OctahedronGeometry(0.048), 'yellow', 0.305, 0.025, 0.116, true);
    part(new THREE.OctahedronGeometry(0.048), 'yellow', 0.305, 0.025, -0.116, true);
  } else if (!guide) {
    // A recessed border is visible even in the white glare of the sun court.
    part(
      new THREE.CylinderGeometry(1, 1, 0.078, 28).rotateX(Math.PI / 2).scale(0.88, 0.26, 1),
      dark ? 'stone' : 'slateTile',
      0,
      0,
      -0.044,
    );
    for (const s of [-1, 1]) rod([s * 0.72, 0.025, 0], [s * 0.86, 0.025, 0], 0.023, 'red');
  }
  return build();
}

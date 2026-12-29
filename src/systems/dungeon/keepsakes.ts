import * as T from 'three';
import { Craft, tau, type XYZ } from './craft';

const pearl = 0xffecc5,
  gold = 0xff9c4c,
  sea = 0x42dbc8,
  indigo = 0x1c3655;

/** Use the same folded shapes in the realm and at the well. A fish is seen
 * first from its belly and later from its back. Both must carry the ink. */
export function foldedFish(parent: T.Object3D, material: T.Material, dark: boolean) {
  const fish = new T.Group(),
    m = new Craft();
  parent.add(fish);
  const body = dark ? indigo : pearl,
    trim = dark ? sea : gold,
    accent = dark ? 0x347587 : 0xfbc277;
  const rings = [
    [0.371, 0.013, 0.014],
    [0.31, 0.102, 0.055],
    [0.194, 0.147, 0.094],
    [0.029, 0.141, 0.101],
    [-0.124, 0.087, 0.064],
    [-0.216, 0.035, 0.031],
  ] as const;
  const ring = (i: number, j: number): XYZ => {
    const [z, w, h] = rings[i]!,
      a = (j * tau) / 10;
    return [w * Math.cos(a), h * Math.sin(a), z];
  };
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < 10; j++) {
      const stripe = j % 5 === 0 || j % 5 === 4;
      const c = stripe ? (i === 2 ? trim : accent) : i === 1 && j % 5 === 2 ? accent : body;
      m.quad(c, ring(i, j), ring(i, j + 1), ring(i + 1, j + 1), ring(i + 1, j), 1.16, 0.89);
    }
  for (const side of [-1, 1]) {
    const x = side * 0.104;
    // Eyes and pectoral fins either side of the gills. The small light fleck
    // is raised so the pupil reads against both the pale and the dark paper.
    for (const up of [-1, 1]) {
      const y = 0.051 * up;
      m.shape(new T.IcosahedronGeometry(0.032), dark ? pearl : indigo, x, y, 0.25);
      m.shape(new T.OctahedronGeometry(0.012), dark ? indigo : pearl, x, y + up * 0.03, 0.26);
      m.triangle(
        trim,
        [0.046 * side, up * 0.091, 0.161],
        [0.082 * side, up * 0.072, 0.104],
        [0.028 * side, up * 0.1, 0.011],
      );
    }
    const tip: XYZ = [side * 0.234, -0.014, -0.098];
    m.triangle(trim, [side * 0.118, 0, 0.128], [side * 0.167, 0, -0.052], tip, 1.1, 0.7, 1.1);
    m.triangle(accent, [side * 0.108, 0, 0.087], [side * 0.134, 0, -0.072], [side * 0.167, 0, -0.052]);
    m.triangle(trim, [side * 0.081, 0, -0.099], [side * 0.113, 0.017, -0.21], [side * 0.042, 0, -0.174]);
  }
  m.mount(fish, material);
  const tail = new T.Group();
  tail.position.z = -0.206;
  fish.add(tail);
  for (const side of [-1, 1]) {
    const outer: XYZ = [side * 0.155, 0.012, -0.239],
      inner: XYZ = [side * 0.072, 0.016, -0.093];
    m.triangle(body, [0, 0, 0.018], inner, [0, 0.01, -0.167], 0.82, 1, 1.36);
    m.triangle(trim, inner, outer, [0, 0.01, -0.167], 1.36, 1, 0.76);
    m.triangle(accent, [side * 0.031, -0.01, 0.011], outer, inner);
    m.rod(trim, [side * 0.029, 0, 0.023], outer, 0.013, 0.004, 4);
  }
  m.mount(tail, material);
  return { fish, tail };
}

export function foldedBoat(parent: T.Object3D, material: T.Material) {
  const boat = new T.Group(),
    m = new Craft();
  parent.add(boat);
  // Two concave folds and a raised central ridge. The paper turns back on
  // itself at both pointed ends, keeping the silhouette against the water.
  for (const s of [-1, 1]) {
    const peak: XYZ = [0, 0.35, 0],
      heel: XYZ = [s * 0.137, 0.01, 0],
      rim: XYZ = [s * 0.206, 0.147, 0];
    for (const v of [-1, 1]) {
      const tip: XYZ = [0, 0.226, 0.606 * v],
        keel: XYZ = [0, 0.009, 0.344 * v],
        crease: XYZ = [s * 0.147, 0.127, 0.291 * v];
      m.triangle(0xffcd83, heel, keel, rim, 0.65, 0.76, 1.05);
      m.triangle(pearl, rim, keel, tip, 1.23, 0.86, 1.42);
      m.triangle(0xcc6428, rim, crease, tip, 0.71, 1, 1.12);
      m.triangle(0xffb751, [0, 0.071, 0], tip, crease, 0.52, 0.81, 0.9);
      m.triangle(
        s === v ? 0xf48e45 : 0xffcd78,
        peak,
        [0, 0.076, 0.356 * v],
        [s * 0.103, 0.11, 0],
        1.14,
        0.8,
        1,
      );
      m.rod(0xffe6b3, rim, tip, 0.012, 0.007, 4);
      m.rod(pearl, peak, [0, 0.076, 0.356 * v], 0.009, 0.005, 4);
    }
    m.shape(new T.OctahedronGeometry(0.033).scale(0.51, 1.1, 1), 0xad4226, s * 0.182, 0.099, 0);
  }
  m.mount(boat, material);
  return boat;
}

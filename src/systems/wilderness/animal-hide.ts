import * as THREE from 'three';
import { color } from '@/content/palette';
import { NO_SURFACE } from '@/engine/render/geometry-builder';
import { hide, type Finish } from '@/engine/render/wildlife-paint';

export type Point = [number, number, number];
export type Ring = [number, number, number, number, number];
export type Binding = number | [first: number, second: number, influence: number];
export type Pigment = {
  hex: number;
  bone?: Binding;
  u?: number;
  v?: number;
  amount?: number;
};
export type Paint = number | Pigment;
type Sample = (i: number, c: number, s: number, p: THREE.Vector3, turn: number) => Paint;
export const X: Point = [1, 0, 0],
  Y: Point = [0, 1, 0],
  Z: Point = [0, 0, 1],
  down: Point = [0, -1, 0];
export const { smoothstep, lerp, clamp } = THREE.MathUtils;
export { mix } from '../figures/sculpt';

/** Parametric skin shared by an entire species. The fur follows the model in
 * bind space. A ring can carry a UV seam without splitting its normals. */
export class Hide {
  private xyz: number[] = [];
  private uv: number[] = [];
  private rgba: number[] = [];
  private pane: number[] = [];
  private joints: number[] = [];
  private weights: number[] = [];
  private triangles: number[] = [];
  private seam: number[] = [];
  private pigment = new THREE.Color();
  constructor(public bone: Binding = 0) {}

  private point(p: THREE.Vector3, finish: Finish, paint: Paint) {
    const {
      hex,
      u = p.z,
      v = p.y,
      amount = 1,
      bone = this.bone,
    } = typeof paint === 'number' ? { hex: paint } : paint;
    this.xyz.push(p.x, p.y, p.z);
    const c = this.pigment.setHex(hex);
    this.rgba.push(c.r, c.g, c.b);
    this.uv.push(u, v);
    this.pane.push(finish, amount);
    const [a, b, t] = typeof bone === 'number' ? [bone, 0, 0] : bone;
    const w = Math.round(clamp(t, 0, 1) * 255);
    // The skull reserves its zero-weight joint for the blink channel.
    this.joints.push(a, w > 0 || finish === hide.face ? b : 0, 0, 0);
    this.weights.push(255 - w, w, 0, 0);
    return this.xyz.length / 3 - 1;
  }

  private connect(a: number[], b: number[], flip = false) {
    const n = Math.max(a.length, b.length) - 1;
    for (let j = 0; j < n; j++) {
      const l = a.length === 1 ? 0 : j,
        k = b.length === 1 ? 0 : j;
      if (a.length > 1) this.triangles.push(a[l]!, flip ? b[k]! : a[l + 1]!, flip ? a[l + 1]! : b[k]!);
      if (b.length > 1)
        this.triangles.push(
          a[a.length === 1 ? 0 : l + 1]!,
          flip ? b[k]! : b[k + 1]!,
          flip ? b[k + 1]! : b[k]!,
        );
    }
  }

  patch(
    nx: number,
    ny: number,
    finish: Finish,
    sample: (u: number, v: number, p: THREE.Vector3) => Paint,
    flip = false,
  ) {
    let last: number[] = [];
    const p = new THREE.Vector3();
    for (let i = 0; i <= ny; i++) {
      const row: number[] = [];
      for (let j = 0; j <= nx; j++) {
        const paint = sample(j / nx, i / ny, p);
        row.push(this.point(p, finish, paint));
      }
      if (i) this.connect(last, row, flip);
      last = row;
    }
  }

  tube(
    rings: Ring[],
    paint: Sample | Paint,
    sides: number,
    axis?: Point,
    across = X,
    finish: Finish = hide.fur,
  ) {
    const u = new THREE.Vector3(...across),
      v = new THREE.Vector3(),
      p = new THREE.Vector3(),
      dir = new THREE.Vector3();
    let last: number[] = [];
    const rows: number[][] = [];
    for (let i = 0; i < rings.length; i++) {
      const [x, y, z, r, h] = rings[i]!;
      const a = rings[Math.max(i - 1, 0)]!,
        b = rings[Math.min(i + 1, rings.length - 1)]!;
      if (axis) dir.set(...axis);
      else dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      dir.normalize();
      v.crossVectors(dir, u);
      if (v.lengthSq() < 1e-9) v.crossVectors(dir, u.set(...(Math.abs(dir.x) < 0.91 ? X : Y)));
      v.normalize();
      u.crossVectors(v, dir);
      const row: number[] = [];
      const n = r > 0 && h > 0 ? sides : 0;
      for (let j = 0; j <= n; j++) {
        const t = n ? j / n : 0,
          c = Math.cos(t * Math.PI * 2),
          s = Math.sin(t * Math.PI * 2);
        p.set(x, y, z)
          .addScaledVector(u, c * r)
          .addScaledVector(v, s * h);
        const dye = typeof paint === 'function' ? paint(i, c, s, p, t) : paint;
        row.push(this.point(p, finish, dye));
      }
      if (n) this.seam.push(row[0]!, row[n]!);
      rows.push(row);
      if (i) this.connect(last, row);
      last = row;
    }
    return rows;
  }

  // Replace a rectangular panel of an existing loft by a new branch.
  // Reuse its exact perimeter, including UVs, weights and shared normals.
  socket(rows: number[][], i0: number, i1: number, j0: number, j1: number) {
    const panel = new Set<number>(),
      edge: number[] = [];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) panel.add(rows[i]![j]!);
    const t = this.triangles;
    let end = 0;
    for (let i = 0; i < t.length; i += 3) {
      if (panel.has(t[i]!) && panel.has(t[i + 1]!) && panel.has(t[i + 2]!)) continue;
      t[end++] = t[i]!;
      t[end++] = t[i + 1]!;
      t[end++] = t[i + 2]!;
    }
    t.length = end;
    for (let j = j0; j < j1; j++) edge.push(rows[i0]![j]!);
    for (let i = i0; i < i1; i++) edge.push(rows[i]![j1]!);
    for (let j = j1; j > j0; j--) edge.push(rows[i1]![j]!);
    for (let i = i1; i > i0; i--) edge.push(rows[i]![j0]!);
    // Midpoint of the +X edge is zero radians on the new branch.
    const offset = j1 - j0 + Math.round((i1 - i0) / 2);
    return edge.slice(offset).concat(edge.slice(0, offset));
  }

  join(edge: number[], ring: number[]) {
    let i = 0,
      j = 0;
    const m = edge.length,
      n = ring.length - 1;
    while (i < m || j < n) {
      const p = edge[i % m]!,
        q = ring[j]!;
      if ((i + 1) * n <= (j + 1) * m) this.triangles.push(p, edge[++i % m]!, q);
      else this.triangles.push(p, ring[++j]!, q);
    }
  }

  finish() {
    const g = new THREE.BufferGeometry(),
      n = this.xyz.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('aPropAlbedo', new THREE.Float32BufferAttribute(this.rgba, 3));
    g.setAttribute('aColor', new THREE.Uint8BufferAttribute(new Uint8Array(n).fill(color('brown')), 1));
    g.setAttribute('aSurface', new THREE.Int8BufferAttribute(new Int8Array(n).fill(NO_SURFACE), 1));
    g.setAttribute('aPane', new THREE.Float32BufferAttribute(this.pane, 2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.joints, 4));
    g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(this.weights, 4, true));
    g.setIndex(this.triangles);
    // A cut can enclose vertices the branch no longer needs. Compact all
    // streams together so no unreferenced pole is uploaded with a null normal.
    const used = new Set(this.triangles);
    if (used.size !== n) {
      const remap = new Map<number, number>();
      for (const index of used) remap.set(index, remap.size);
      for (const [key, a] of Object.entries(g.attributes)) {
        const src = a as THREE.BufferAttribute,
          dst = src.array.slice(0, remap.size * src.itemSize);
        for (const [old, k] of remap)
          dst.set(src.array.subarray(old * src.itemSize, (old + 1) * src.itemSize), k * src.itemSize);
        g.setAttribute(key, new THREE.BufferAttribute(dst, src.itemSize, src.normalized));
      }
      g.setIndex(this.triangles.map((i) => remap.get(i)!));
      this.seam = this.seam.map((i) => remap.get(i)!);
    }
    g.computeVertexNormals();
    const nrm = g.getAttribute('normal');
    const a = new THREE.Vector3(),
      b = new THREE.Vector3();
    for (let i = 0; i < this.seam.length; i += 2) {
      const l = this.seam[i]!,
        r = this.seam[i + 1]!;
      a.fromBufferAttribute(nrm, l).add(b.fromBufferAttribute(nrm, r)).normalize();
      nrm.setXYZ(l, a.x, a.y, a.z);
      nrm.setXYZ(r, a.x, a.y, a.z);
    }
    return g;
  }
}

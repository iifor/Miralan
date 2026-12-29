import { DX, DZ, WET, groundAt, type Point } from './site';
import type { CityLayout } from './layout';

type Height = (x: number, z: number) => number;

export function gateMouth(l: CityLayout, index: number) {
  const g = l.gates[index]!;
  return {
    x: l.ox + (g.ix + 0.5 - DX[g.dir]! * 0.5) * l.cell,
    z: l.oz + (g.iz + 0.5 - DZ[g.dir]! * 0.5) * l.cell,
  };
}

/**
 * Gate streets normally begin on dry ground. A river can still fill a
 * whole wall, in which case the fallback gate is over water. Continue
 * the paved span to the near bank without changing the town's seed or
 * touching the saved street/building indices. Both guide and worker use
 * the same landing. A coastline without a nearby bank stays a pier.
 */
export function bridgeLanding(l: CityLayout, index: number, height: Height): Point | undefined {
  const gate = l.gates[index]!;
  const dx = DX[gate.dir]!,
    dz = DZ[gate.dir]!;
  const { x, z } = gateMouth(l, index);
  if (groundAt(l, x, z) >= WET) return;
  for (let span = 2; span <= 32; span += 2) {
    const u = x - dx * span,
      v = z - dz * span;
    if (height(u, v) >= WET) return { x: u, z: v };
  }
}

/** A dry approach stays on the road axis until a walker clears both rails. */
export function bridgeEntry(l: CityLayout, index: number, height: Height, from: Point) {
  const bank = bridgeLanding(l, index, height);
  if (!bank) return;
  const g = l.gates[index]!;
  const dx = DX[g.dir]!,
    dz = DZ[g.dir]!;
  const x = from.x - bank.x,
    z = from.z - bank.z;
  const along = x * dx + z * dz,
    cross = Math.abs(x * dz - z * dx);
  if (cross < 2 && along > -3) return;
  return { x: bank.x - dx * 3, z: bank.z - dz * 3 };
}

/** A defeat need not carry someone across the town. Prefer the nearest
 * unobstructed approach. If every road ends in water use the original pier. */
export function outsideGate(
  l: CityLayout,
  from: Point,
  height: Height,
  open: (x: number, y: number, z: number) => boolean,
  quiet?: (p: Point) => boolean,
) {
  const exits = l.gates
    .map((g, i) => {
      const { x, z } = gateMouth(l, i);
      return { x, z, main: g.main, dx: DX[g.dir]!, dz: DZ[g.dir]!, d: Math.hypot(from.x - x, from.z - z) };
    })
    .sort((a, b) => a.d - b.d);
  const point = (g: (typeof exits)[number], span: number) => {
    const x = g.x - g.dx * span,
      z = g.z - g.dz * span;
    return { x, z, y: height(x, z), yaw: Math.atan2(-g.dx, -g.dz) };
  };
  let nearest: ReturnType<typeof point> | undefined;
  for (const g of exits) {
    for (let span = 10; span <= (quiet ? 74 : 34); span += span < 34 ? 2 : 5) {
      const q = point(g, span);
      if (q.y < WET || !Number.isFinite(q.y)) continue;
      const safe = !quiet || quiet(q);
      if (!safe && nearest) continue;
      if (!open(q.x, q.y, q.z)) continue;
      if (safe) return q;
      nearest ??= q;
    }
  }
  // A busy but walkable road is still preferable to an obstructed pier.
  return nearest ?? point(exits.find((g) => g.main) ?? exits[0]!, 10);
}

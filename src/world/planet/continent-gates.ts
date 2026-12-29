// Large cities link the continents. In a sparse region a smaller settlement can
// also carry the fixed gate. Keep its original position when loading old worlds.
import { TUNING } from '@/content/tuning';
import { settlementSize } from '../city/settlement';
import { CONTINENTS } from './geography';
import { CHARTS } from './surface';
import { cityCellOf, type Entrance, type Wilderness } from '../wilderness/generator';

export interface ContinentGate {
  /** City id of this continent's fixed Grand Hub City. */
  readonly id: string;
  readonly entrance: Entrance;
  readonly face: number;
  readonly continent: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
}

/** Size still governs the settlement's walls and roof lights. */
export function isGrandHubCity(chunks: number): boolean {
  return settlementSize(chunks) === 'town';
}

const radii = [4, 8, 14] as const;
const cache = new WeakMap<Wilderness, Map<number, ContinentGate | null>>();

function origin(face: number, radius: number) {
  const [lx, lz] = CONTINENTS[face]!.lobes[0]!;
  const chart = CHARTS[face]!;
  return face === 0 ? { x: 0, z: 0 } : { x: chart.x + lx * radius, z: chart.z + lz * radius };
}

/** Discover just this region if the player first approaches its hub on foot. */
function gateOf(w: Wilderness, face: number): ContinentGate | null {
  const planet = w.planet;
  if (!planet) return null;
  let known = cache.get(w);
  if (!known) cache.set(w, (known = new Map()));
  if (known.has(face)) return known.get(face)!;
  const { x, z } = origin(face, planet.radius);
  const continent = CONTINENTS[face]!.name;
  let best: Entrance | undefined;
  let bestScore = Infinity;
  for (const radius of radii) {
    const candidates = w
      .entrancesNear(x, z, radius)
      .filter((e) => planet.region(e.x, e.z)?.name === continent);
    const large = candidates.filter((e) => isGrandHubCity(e.chunks));
    for (const e of large.length ? large : candidates) {
      const score = Math.hypot(e.x - x, e.z - z) - e.chunks * 120;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (large.length) break;
  }
  const gate = best
    ? {
        id: best.cityId,
        entrance: best,
        face,
        continent,
        name: continent + '主城',
        x: best.x,
        z: best.z,
      }
    : null;
  known.set(face, gate);
  return gate;
}

/** Do not scan remote terrain on every town load. Ids identify the same
 * placement cells used by entrancesNear, even when local terrain shifts a town. */
export function hasGrandGate(w: Wilderness | undefined, id: string, chunks: number): boolean {
  if (isGrandHubCity(chunks)) return true;
  if (!w?.planet) return false;
  const match = /^c(-?\d+)_(-?\d+)$/.exec(id);
  if (!match) return false;
  const gx = cityCellOf(Number(match[1])),
    gz = cityCellOf(Number(match[2]));
  const cell = (v: number) => cityCellOf(Math.floor(v / TUNING.world.chunkSize));
  const reach = radii[radii.length - 1]!;
  for (let face = 0; face < CONTINENTS.length; face++) {
    const { x, z } = origin(face, w.planet.radius);
    if (Math.abs(gx - cell(x)) > reach || Math.abs(gz - cell(z)) > reach) continue;
    const gate = gateOf(w, face);
    if (gate?.id === id && gate.entrance.chunks === chunks) return true;
  }
  return false;
}

const allGates = new WeakMap<Wilderness, readonly ContinentGate[]>();
export function continentGatesOf(w: Wilderness): readonly ContinentGate[] {
  const cached = allGates.get(w);
  if (cached) return cached;
  const gates = CONTINENTS.map((_, face) => gateOf(w, face)).filter((g): g is ContinentGate => !!g);
  allGates.set(w, gates);
  return gates;
}

export function continentGateById(w: Wilderness, id: string): ContinentGate | null {
  return continentGatesOf(w).find((g) => g.id === id) ?? null;
}

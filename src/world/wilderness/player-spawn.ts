import { TUNING } from '@/content/tuning';
import { Rng } from '../math/rng';
import { CONTINENTS } from '../planet/geography';
import { CHARTS } from '../planet/surface';
import { startsPeaceful } from '../city/origin';
import { townDistance, type Entrance, type Wilderness } from './generator';
import { SPAWN_CENTER } from './spawn-circle';
import { WATER_LEVEL } from './water-level';

/** Everyone comes ashore on 洄禾, the most settled continent. */
const HOME_FACE = 0;
/** Metres from the main gate: near enough to see the roofs clearly, far enough to arrive on foot. */
const HOME_DISTANCES = [180, 240, 300, 360] as const;
/** Prefer a Minglan village with a Xuanmo neighbour within this wall-to-wall gap so the tour stays short. */
const BORDER_GAP = 550;
const GATE_DIRECTION = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] } as const;
type ViewBlocked = (x: number, y: number, z: number, halfWidth: number) => boolean;

/** Probe the camera, the player and a short lane towards the village. The
 * wider rear probes leave room for branches around the over-shoulder camera. */
const VIEW_PROBES = [
  [-4, 2.6, 12], [-1, 2.4, 9], [2, 2.3, 6], [5, 2.3, 4], [9, 2, 2], [14, 2.6, 1],
] as const;

// Check the closest cell centres first, without rounding a rotated grid
// (which can skip a clear cell or retest the same one several times).
const VIEW_CELLS: [number, number][] = [];
// Reach the far side of a willow stand without streaming another chunk.
const VIEW_RADIUS = 26 / TUNING.world.cellSize;
const extent = Math.floor(VIEW_RADIUS);
for (let x = -extent; x <= extent; x++) {
  for (let z = -extent; z <= extent; z++) {
    if ((x || z) && x * x + z * z <= VIEW_RADIUS * VIEW_RADIUS) VIEW_CELLS.push([x, z]);
  }
}
VIEW_CELLS.sort(([x, z], [u, v]) => x * x + z * z - (u * u + v * v));

function obstruction(
  world: Wilderness,
  blocked: ViewBlocked,
  from: { x: number; y: number; z: number; yaw: number },
  bestCost = Infinity,
): number {
  // Only the landing chunk is guaranteed to have its trunk colliders loaded.
  // An unchecked margin should not score as a clear sight line.
  const size = TUNING.world.chunkSize;
  const minX = Math.floor(from.x / size) * size;
  const minZ = Math.floor(from.z / size) * size;
  const dx = -Math.sin(from.yaw), dz = -Math.cos(from.yaw);
  let cost = 0;
  for (const [d, width, weight] of VIEW_PROBES) {
    const x = from.x + dx * d;
    const z = from.z + dz * d;
    const outside = x - width < minX || x + width > minX + size || z - width < minZ || z + width > minZ + size;
    if (outside || blocked(x, from.y + 0.4, z, width) || world.heightAt(x, z) > from.y + 1.3) cost += weight;
    if (cost >= bestCost) break;
  }
  return cost;
}

/**
 * Choose a personal starting place on the same terrain triangles the player will walk on:
 * outside the main gate of a Minglan village, facing it. `home` says which villages are
 * Minglan; without one the village's origin decides.
 */
export function choosePlayerSpawn(
  world: Wilderness,
  seed: number,
  clear: (x: number, feet: number, z: number) => boolean,
  home: (town: Entrance) => boolean = (town) => startsPeaceful(world.seed, town.cityId),
  blocked?: ViewBlocked,
) {
  const rng = new Rng(seed);
  const planet = world.planet;
  const face = HOME_FACE;
  const cell = TUNING.world.cellSize;
  const half = cell / 2;
  const spot = (east: number, south: number) => {
    const x = Math.floor(east / cell) * cell + half;
    const z = Math.floor(south / cell) * cell + half;
    if (planet && (!planet.valid(x, z) || planet.shore(x, z) < cell)) return null;
    if (world.townAt(x, z, cell)) return null;
    if (world.terrainHeightAt(x, z) < WATER_LEVEL + 0.5) return null;
    // The whole cell must be dry and gentle, including the first step away from the landing.
    const heights = [
      world.heightAt(x - half, z - half),
      world.heightAt(x + half, z - half),
      world.heightAt(x - half, z + half),
      world.heightAt(x + half, z + half),
    ];
    const low = Math.min(...heights);
    if (!(low >= WATER_LEVEL + 0.5 && Math.max(...heights) - low <= cell * 0.24)) return null;
    const y = world.heightAt(x, z);
    return clear(x, y, z) ? { x, y, z, yaw: rng.range(-Math.PI, Math.PI) } : null;
  };

  for (let attempt = 0; attempt < 28; attempt++) {
    let east: number;
    let south: number;
    if (planet) {
      const lobes = CONTINENTS[face]!.lobes;
      const [cx, cz, width, length] = lobes[rng.int(0, lobes.length - 1)]!;
      const angle = rng.range(0, 2 * Math.PI);
      const radius = Math.sqrt(rng.next()) * Math.min(width, length) * 0.85;
      east = CHARTS[face]!.x + planet.radius * (cx + Math.cos(angle) * radius);
      south = CHARTS[face]!.z + planet.radius * (cz + Math.sin(angle) * radius);
    } else {
      // Older flat worlds have no continent charts.
      east = rng.range(-4800, 4800);
      south = rng.range(-4800, 4800);
    }
    if (planet) {
      const homes = world.entrancesNear(east, south, 2).filter(home);
      const pool =
        attempt < 16
          ? homes.filter((t) =>
              world.entrancesNear(t.x, t.z, 1).some((other) => !home(other) && townGap(t, other) <= BORDER_GAP),
            )
          : homes;
      const town = nearest(pool, east, south);
      if (town) {
        const gate = gateCenter(town);
        for (const distance of HOME_DISTANCES) {
          // Fan out a little either side of the road while keeping both gate and village dead ahead.
          const turn = rng.range(-0.35, 0.35);
          const dx = gate.gx * Math.cos(turn) - gate.gz * Math.sin(turn);
          const dz = gate.gx * Math.sin(turn) + gate.gz * Math.cos(turn);
          const found = spot(gate.x + dx * distance, gate.z + dz * distance);
          if (!found || !plainWalk(world, found, town, gate)) continue;
          const facing = (p: typeof found) => ({ ...p, yaw: Math.atan2(p.x - gate.x, p.z - gate.z) });
          let best = facing(found);
          if (!blocked) return best;
          let cost = obstruction(world, blocked, best);
          if (!cost) return best;
          // A blocked camera is never a reason to change the home village.
          // Try nearby cells of the already loaded chunk, keeping all of the
          // original ground, collision and walking-route checks.
          const size = TUNING.world.chunkSize;
          const cx = Math.floor(found.x / size), cz = Math.floor(found.z / size);
          for (const [ox, oz] of VIEW_CELLS) {
            const x = found.x + cell * ox, z = found.z + cell * oz;
            if (Math.floor(x / size) !== cx || Math.floor(z / size) !== cz) continue;
            const nearby = spot(x, z);
            if (!nearby) continue;
            const at = facing(nearby);
            const score = obstruction(world, blocked, at, cost);
            if (score >= cost || !plainWalk(world, at, town, gate)) continue;
            best = at;
            cost = score;
            if (!cost) return best;
          }
          return best;
        }
      }
      // Remote corners of the continent are a last resort, tried once the villages are.
      if (attempt < 22) continue;
    }
    for (const distance of [0, 16, 48, 128]) {
      const angle = rng.range(0, 2 * Math.PI);
      const found = spot(east + Math.cos(angle) * distance, south + Math.sin(angle) * distance);
      if (found) return found;
    }
  }
  // The original raised clearing is a bounded last resort. Check it like any other site.
  for (const dx of [0, -8, 8]) {
    for (const dz of [0, -8, 8]) {
      const found = spot(SPAWN_CENTER + dx, SPAWN_CENTER + dz);
      if (found) return found;
    }
  }
  throw new Error('未找到可以安全落脚的陆地');
}

/** Wall-to-wall gap in metres between two towns; 0 if their footprints touch. */
function townGap(a: Entrance, b: Entrance): number {
  const dx = Math.max(a.ox - (b.ox + b.size), b.ox - (a.ox + a.size), 0);
  const dz = Math.max(a.oz - (b.oz + b.size), b.oz - (a.oz + a.size), 0);
  return Math.hypot(dx, dz);
}

/** Middle of the wall the main gate opens through, and its outward unit vector. */
function gateCenter(town: Entrance): { x: number; z: number; gx: number; gz: number } {
  const [gx, gz] = GATE_DIRECTION[town.gate];
  return { x: town.x + gx * (town.size / 2), z: town.z + gz * (town.size / 2), gx, gz };
}

/** The village ahead is the nearest one, and the straight walk to its gate crosses no water. */
function plainWalk(
  world: Wilderness,
  from: { x: number; z: number },
  town: Entrance,
  target: { x: number; z: number },
): boolean {
  const walk = townDistance(town, from.x, from.z);
  if (world.entrancesNear(from.x, from.z, 2).some((other) => other !== town && townDistance(other, from.x, from.z) <= walk))
    return false;
  const length = Math.hypot(target.x - from.x, target.z - from.z);
  for (let d = 8; d < length - 4; d += 8) {
    const t = d / length;
    if (world.terrainHeightAt(from.x + (target.x - from.x) * t, from.z + (target.z - from.z) * t) < WATER_LEVEL + 0.3) return false;
  }
  return true;
}

function nearest(towns: readonly Entrance[], x: number, z: number): Entrance | undefined {
  let best: Entrance | undefined;
  let distance = Infinity;
  for (const town of towns) {
    const d = Math.hypot(town.x - x, town.z - z);
    if (d < distance) {
      best = town;
      distance = d;
    }
  }
  return best;
}

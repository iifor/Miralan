import { TUNING } from '@/content/tuning';
import { COUNTERATTACK } from '../counterattack';
import type { SpringReading } from '../journey';
import type { Point } from '../objectives';
import { chartAt, WORLD_COORD_LIMIT } from '../planet/surface';
import { garrisonPost, wellGuardStanding, wildMonsterBack, type WorldState } from '../state';
import type { Identity } from '../wording';
import type { Wilderness } from './generator';
import { inkWellInChunkSteps, wellGarrisonSize, wellGuards, wellSeeping, type InkWell } from './ink-wells';
import { chunkMinglanInfluence } from './wild-monsters';

export type SpringWorld = {
  wilderness: Wilderness;
  state: WorldState;
  cities: { progress: (city: string) => number };
};

export function springReading(ctx: SpringWorld, well: InkWell): SpringReading {
  const { state, wilderness, cities } = ctx;
  if (state.heldWells.has(well.id)) return 'held';
  if (state.cleansed.has(well.id)) return 'clear';
  return wellSeeping(chunkMinglanInfluence(wilderness, well.cx, well.cz, (id) => cities.progress(id)))
    ? 'seeping'
    : 'dry';
}

export function sentries(ctx: SpringWorld, well: InkWell, reading: SpringReading) {
  const { state, wilderness, cities } = ctx;
  if (reading === 'held') {
    let n = 0;
    for (let i = 0; i < wellGarrisonSize(well); i++)
      if (wellGuardStanding(state, garrisonPost(well.id, i))) n++;
    return n;
  }
  if (reading !== 'seeping') return 0;
  const influence = chunkMinglanInfluence(wilderness, well.cx, well.cz, (id) => cities.progress(id));
  return wellGuards(wilderness, well, influence).filter((guard) => wildMonsterBack(state, guard.id)).length;
}

/** Verify the chart without loading a cell. A return across the atlas has to
 * start with a crossing, never a line through empty space between charts. */
export function springCell(w: Wilderness, id: string, p: Point) {
  const match = /^w(-?\d{1,6})_(-?\d{1,6})$/.exec(id);
  if (!match) return;
  const size = TUNING.world.chunkSize;
  const x = Number(match[1]),
    z = Number(match[2]);
  const px = (x + 0.5) * size,
    pz = (z + 0.5) * size;
  if (Math.max(Math.abs(px), Math.abs(pz)) > WORLD_COORD_LIMIT) return;
  if (w.planet && chartAt(px, pz) !== chartAt(p.x, p.z)) return;
  return { x, z };
}

export function* resolveSpring(w: Wilderness, id: string, p: Point) {
  const cell = springCell(w, id, p);
  if (!cell) return;
  const { x, z } = cell;
  const well = yield* inkWellInChunkSteps(w, x, z);
  if (well && well.id === id) return well;
}

/** For a town use the exact square used in seepingWellsNear, including the
 * corner chunks. The longer open-country walk can never make a claim about
 * that village's counterattacks. The ink side prefers interrupted springs. */
export function* springsAround(ctx: SpringWorld, centre: Point, local: boolean) {
  const { wilderness: w } = ctx;
  const size = TUNING.world.chunkSize;
  const span = local ? COUNTERATTACK.threatChunks : 9;
  const cx = Math.floor(centre.x / size),
    cz = Math.floor(centre.z / size);
  const result: InkWell[] = [];
  for (let dz = -span; dz <= span; dz++)
    for (let dx = -span; dx <= span; dx++) {
      const well = yield* inkWellInChunkSteps(w, cx + dx, cz + dz);
      if (well) result.push(well);
      yield;
    }
  return result;
}

export function springTarget(
  ctx: SpringWorld,
  area: readonly InkWell[],
  from: Point,
  as: Identity,
  seen: readonly string[],
) {
  const accessible = area.filter(
    (w) => !ctx.wilderness.planet || chartAt(w.x, w.z) === chartAt(from.x, from.z),
  );
  const distance = (w: InkWell) => Math.hypot(w.x - from.x, w.z - from.z);
  const rank = (well: InkWell) => {
    const kind = springReading(ctx, well);
    if (kind !== 'seeping' && !(kind === 'held' && as === 'ink')) return Infinity;
    // Keep the ranking lexicographic: interrupted ink route, new site, distance.
    return (as === 'ink' && kind !== 'held' ? 1e6 : 0) + (seen.includes(well.id) ? 1e5 : 0) + distance(well);
  };
  let best: InkWell | undefined,
    score = Infinity;
  for (const well of accessible) {
    const cost = rank(well);
    if (cost < score) {
      score = cost;
      best = well;
    }
  }
  return best;
}

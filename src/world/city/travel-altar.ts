import { hashAt, unit } from '../math/hash';
import { cityNav } from '../nav/grids';
import { WATER_LEVEL } from '../wilderness/water-level';
import type { CityLayout } from './layout';
import { groundAt, ROAD_NONE } from './site';
import { onCathedralPlot } from './cathedral';

export const ALTAR_RADIUS = 2.3;
export const ALTAR_SURFACE = 0.21;
export interface AltarSite {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}
const cache = new WeakMap<CityLayout, AltarSite | null>();

export function atTravelAltar(altar: AltarSite, point: { x: number; y: number; z: number }): boolean {
  return Math.hypot(point.x - altar.x, point.y - (altar.y + ALTAR_SURFACE), point.z - altar.z) <= ALTAR_RADIUS;
}

/** Every village can have a liberation altar; placement still requires safe, dry land. */
export function hasTravelAltar(_seed: number, chunks: number): boolean {
  return chunks > 0;
}

/** The lowest and highest ground within `clear` metres of a spot, or null when a house, a tree,
 * water or the town's edge is in the way. */
export function openGround(l: CityLayout, x: number, z: number, clear: number): { lo: number; hi: number } | null {
  if (l.cathedral && onCathedralPlot(l.cathedral, { x, z }, clear)) return null;
  if (
    l.buildings.some((b) => {
      const dx = x - b.x,
        dz = z - b.z;
      const u = Math.cos(b.angle) * dx - Math.sin(b.angle) * dz;
      const v = Math.sin(b.angle) * dx + Math.cos(b.angle) * dz;
      return Math.abs(u) < b.hw + clear && Math.abs(v) < b.hd + b.garden + clear;
    })
  )
    return null;
  if (l.trees.some((t) => Math.hypot(t.x - x, t.z - z) < clear + 1)) return null;
  let lo = Infinity,
    hi = -Infinity;
  for (let k = 0; k <= 8; k++) {
    const r = k === 8 ? 0 : clear;
    const sx = x + Math.cos((k * Math.PI) / 4) * r;
    const sz = z + Math.sin((k * Math.PI) / 4) * r;
    const ix = Math.floor((sx - l.ox) / l.cell),
      iz = Math.floor((sz - l.oz) / l.cell);
    if (ix < 1 || iz < 1 || ix >= l.n - 1 || iz >= l.n - 1 || l.water[iz * l.n + ix]) return null;
    const y = groundAt(l, sx, sz);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return lo > WATER_LEVEL + 0.1 ? { lo, hi } : null;
}

/** A steep or flooded square may have no suitable corner. Follow walkable cells
 * out from the well, preferring the shortest walk and keeping the road clear. */
function nearbyClearing(l: CityLayout): AltarSite | null {
  const nav = cityNav(l);
  const seen = new Uint8Array(l.n * l.n);
  const queue: number[] = [];
  function visit(ix: number, iz: number) {
    const i = iz * l.n + ix;
    if (seen[i] || !nav.walkable(ix, iz)) return;
    seen[i] = 1;
    queue.push(i);
  }
  visit(Math.floor((l.square.x - l.ox) / l.cell), Math.floor((l.square.z - l.oz) / l.cell));
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!;
    const ix = i % l.n, iz = Math.floor(i / l.n);
    visit(ix + 1, iz);
    visit(ix - 1, iz);
    visit(ix, iz + 1);
    visit(ix, iz - 1);
    if (l.roads[i] !== ROAD_NONE) continue;
    const x = l.ox + (ix + 0.5) * l.cell, z = l.oz + (iz + 0.5) * l.cell;
    if (Math.hypot(x - l.square.x, z - l.square.z) < 6.1) continue;
    const land = openGround(l, x, z, ALTAR_RADIUS + 0.8);
    if (land && land.hi - land.lo <= 0.65)
      return { x, y: land.hi + 0.07, z, yaw: Math.atan2(x - l.square.x, z - l.square.z) };
  }
  return null;
}

/** A clear, dry corner of the square, away from the well and front doors. */
export function travelAltar(l: CityLayout): AltarSite | null {
  if (cache.has(l)) return cache.get(l)!;
  let best: AltarSite | null = null;
  let score = Infinity;
  if (hasTravelAltar(l.seed, l.chunks)) {
    const phase = unit(hashAt(l.seed, 'travel-altar-side')) * Math.PI * 2;
    for (let i = 0; i < 64; i++) {
      // Keep existing altar positions first. Extra rings serve villages whose
      // original square corner was crowded, without moving any saved house/monster.
      if (i % 16 === 0 && best) break;
      const a = phase + (i * Math.PI) / 8;
      const radius = 6.1 + Math.floor(i / 16) * 4;
      const x = l.square.x + Math.cos(a) * radius;
      const z = l.square.z + Math.sin(a) * radius;
      const land = openGround(l, x, z, ALTAR_RADIUS + 0.8);
      if (!land || land.hi - land.lo > 0.65) continue;
      const { lo, hi } = land;
      const cost = hi - lo + i * 0.001;
      if (cost < score) {
        score = cost;
        best = { x, y: hi + 0.07, z, yaw: Math.atan2(x - l.square.x, z - l.square.z) };
      }
    }
    best ??= nearbyClearing(l);
  }
  cache.set(l, best);
  return best;
}

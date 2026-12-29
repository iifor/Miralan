import { Vector3 } from 'three';
import { TUNING } from '@/content/tuning';
import { type PhysicsWorld, makeBody } from '@/engine/physics/world';
import { gateMouth } from '@/world/city/bridge';
import { DX, DZ, WET } from '@/world/city/site';
import type { CityLayout } from '@/world/city/layout';
import type { Wilderness } from '@/world/wilderness/generator';
import { savedProgress, type WorldState } from '@/world/state';
import type { GameContext } from '@/game/types';
import { npcBattles } from '../combat/npc-combat';

/** Resolve the same side both in the picker and when the veil comes down.
 * A city's seeded owner is available before the town itself has streamed. */
export function opposingGate(state: WorldState, city: string) {
  return !state.observing && (savedProgress(state, city) === 1) === !!state.infectedAt;
}

export interface FerryLamp {
  readonly city: string;
  readonly name: string;
  readonly pos: Vector3;
  readonly yaw: number;
}
export const FERRY_REACH = 4;
export const FERRY_FADE = 14;
// A spitter notices a player at 32 m, up to 40 m after dark. Stream the
// whole neighbourhood, then consult each actual creature's sight range.
export const ARRIVAL_CLEARANCE = 44;

export function openRoad(ctx: GameContext, physics: PhysicsWorld, p: { x: number; z: number }) {
  const battles = npcBattles(ctx);
  if (ctx.state.infectedAt) {
    for (const person of battles.people)
      if (
        person.physics === physics &&
        person.alive &&
        !person.sheltered &&
        Math.hypot(person.position.x - p.x, person.position.z - p.z) < ARRIVAL_CLEARANCE
      )
        return false;
  } else {
    for (const enemy of battles.enemies) {
      if (enemy.physics !== physics || enemy.localPlayer || enemy.thrown || !enemy.alive()) continue;
      const d = Math.hypot(enemy.position.x - p.x, enemy.position.z - p.z);
      if (d <= ARRIVAL_CLEARANCE && d < Math.max(24, (enemy.noticeDistance ?? 40) + 4)) return false;
    }
  }
  return true;
}

function* roads(layout: CityLayout) {
  const mouths = layout.gates
    .map((g, i) => ({
      ...gateMouth(layout, i),
      dx: DX[g.dir]!,
      dz: DZ[g.dir]!,
      main: g.main,
    }))
    .sort((a, b) => Number(b.main) - Number(a.main));
  const point = (gate: (typeof mouths)[number], offset: number, span: number) => {
    const x = gate.x - gate.dx * span - gate.dz * offset,
      z = gate.z - gate.dz * span + gate.dx * offset;
    return { x, z, yaw: Math.atan2(x - gate.x, z - gate.z) };
  };
  for (const gate of mouths)
    for (const span of [46, 65, 86])
      for (const offset of [0, 6, -6, 18, -18, 33, -33]) yield point(gate, offset, span);
  // In a dense camp both roads can be blocked. Sweep the outskirts along
  // one side of each wall at a time so neighbouring probes share chunks.
  for (const gate of mouths)
    for (const sign of [1, -1])
      for (let side = 44; side <= 192; side += 12) {
        for (const span of [46, 60, 74, 90, 108]) yield point(gate, sign * side, span);
      }
}

/** Probe outside roads in walking order. Don't generate another town during
 * a frame, don't materialise in a crowded plaza and don't promise invulnerability.
 * An undecided probe pins its chunks every frame until all of them are ready. */
export class GateLanding {
  private readonly route: ReturnType<typeof roads>;
  private next: IteratorResult<{ x: number; z: number; yaw: number }, void>;
  private body = makeBody(new Vector3(), TUNING.player.halfWidth, TUNING.player.height);
  constructor(private layout: CityLayout) {
    this.route = roads(layout);
    this.next = this.route.next();
  }
  /** Rebuild only the lamp. Never move a player based on a local bookmark.
   * Recompute the precise surface from the current layout and terrain. */
  recall(
    land: Pick<Wilderness, 'heightAt' | 'townAt'>,
    physics: PhysicsWorld,
    p: Vector3,
    stop: { x: number; z: number },
  ) {
    for (const { x, z, yaw } of roads(this.layout)) {
      if (x !== stop.x || z !== stop.z) continue;
      if (land.townAt(x, z, ARRIVAL_CLEARANCE)) return;
      const pos = this.support(land, physics, x, z);
      if (pos && pos.distanceTo(p) <= FERRY_FADE)
        return { city: this.layout.id, name: this.layout.name, pos, yaw };
    }
  }
  advance(
    land: Pick<Wilderness, 'townAt' | 'heightAt'>,
    physics: PhysicsWorld,
    prepare: (x: number, z: number) => boolean,
    clear: (p: { x: number; z: number }) => boolean,
  ): FerryLamp | undefined | null {
    // Pause after a short run even on an all-water coastline.
    for (let budget = 0; budget < 7; budget++) {
      if (this.next.done) return null;
      const point = this.next.value,
        { x, z, yaw } = point;
      if (!land.townAt(x, z, ARRIVAL_CLEARANCE)) {
        if (!prepare(x, z)) return;
        const pos = this.support(land, physics, x, z);
        if (pos && clear(point)) return { city: this.layout.id, name: this.layout.name, pos, yaw };
      }
      this.next = this.route.next();
    }
  }
  private support(land: Pick<Wilderness, 'heightAt'>, physics: PhysicsWorld, x: number, z: number) {
    let low = Infinity,
      high = -Infinity;
    const r = Math.max(this.body.halfW, 0.55);
    for (const [dx, dz] of [
      [0, 0],
      [-r, -r],
      [-r, r],
      [r, -r],
      [r, r],
    ] as const) {
      const y = land.heightAt(x + dx, z + dz);
      if (!Number.isFinite(y) || y < WET) return;
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    if (high - low > 0.36) return;
    const feet = this.body.pos.set(x, high + 0.035, z);
    if (!physics.overlapsBody(this.body)) return feet.clone();
  }
}

import { TUNING } from '@/content/tuning';
import type { Box, PhysicsWorld } from '@/engine/physics/world';
import { localDetourSteps } from './local-detour';
import type { Waypoint } from './path';
import type { PathJob, PathQueue } from './path-queue';

type Nearby = {
  goal: Waypoint;
  start: Waypoint;
  world: PhysicsWorld;
  job: PathJob;
  width: number;
  until: number;
};
const distance = (a: Waypoint, b: Waypoint) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (p: Waypoint) => ({ x: p.x, z: p.z });
const { stepHeight, height } = TUNING.player;

/**
 * The street raster doesn't model narrow gateposts, trees or garden fences.
 * Check the immediate walking corridor with the same box query and body width
 * as movement. Spend the shared, bounded path budget only if a detour is needed.
 */
export class WalkingGuide {
  private near?: Nearby;
  private readonly boxes: Box[] = [];
  private readonly lo = { x: 0, y: 0, z: 0 };
  private readonly hi = { x: 0, y: 0, z: 0 };

  constructor(private queue: PathQueue) {}

  clear() {
    if (this.near && !this.near.job.done) this.queue.cancel(this.near.job);
    this.near = undefined;
  }

  steer(
    world: PhysicsWorld,
    from: Waypoint,
    goal: Waypoint,
    floor: (x: number, z: number) => number,
    width: number,
    clock: number,
  ): Waypoint {
    const d = distance(from, goal);
    if (d <= 2.3) {
      this.clear();
      return goal;
    }
    let previous = this.near;
    if (
      previous &&
      (world !== previous.world ||
        distance(previous.goal, goal) > 2 ||
        previous.width !== width ||
        clock > previous.until ||
        previous.job.cancelled ||
        distance(from, previous.start) > 12)
    ) {
      this.clear();
      previous = undefined;
    }
    const sample = (x: number, z: number, pad = 0.15): number | null => {
      const y = floor(x, z);
      if (!Number.isFinite(y)) return null;
      // The actor may be exactly tangent to two posts. Give the first
      // sidestep the same epsilon as physics, then reserve extra clearance.
      const r = width + (Math.hypot(x - from.x, z - from.z) <= 1.55 ? -1e-6 : pad);
      const { lo, hi } = this;
      lo.x = x - r;
      lo.y = y - 0.25;
      lo.z = z - r;
      hi.x = x + r;
      hi.y = y + height;
      hi.z = z + r;
      const boxes = world.query(lo, hi, this.boxes);
      let ground = y;
      for (const box of boxes) if (box.data.tag === 'walk-surface') ground = Math.max(ground, box.max.y);
      for (const b of boxes) if (b.max.y > ground + stepHeight && b.min.y < ground + height) return null;
      return ground;
    };
    const openTo = (end: Waypoint, allowance: number) => {
      const span = distance(from, end);
      for (let t = 0.35; t < Math.min(11, span - allowance); t += 0.42) {
        const x = from.x + ((end.x - from.x) * t) / span,
          z = from.z + ((end.z - from.z) * t) / span;
        if (sample(x, z, 0.035) === null) return false;
      }
      return true;
    };
    if (openTo(goal, 1.45)) {
      this.clear();
      return goal;
    }
    const reroute = () => {
      this.clear();
      const start = copy(from),
        target = copy(goal);
      const job = this.queue.add(
        this,
        localDetourSteps(start, target, (x, z) => sample(x, z, 0.13), stepHeight),
      );
      this.near = { job, goal: target, start, world, width, until: clock + 3 };
      return goal;
    };
    if (!previous) return reroute();
    const path = previous.job.result;
    if (!path?.length) return goal;
    // Skip already reached points and use the furthest visible bend. A nearby
    // post often needs a single sidestep, not a 180° turn back to the last cell.
    for (let i = path.length - 1; i > 0; i--) {
      if (!openTo(path[i]!, 0)) continue;
      // Keep the next corner until a real, body-width segment clears it.
      while (i > 1 && distance(from, path[0]!) < 0.5) {
        path.shift();
        i--;
      }
      return path[i]!;
    }
    // A sprint can carry us past a turn (or right up to a trunk) between
    // two samples. Don't keep aiming into it until the path expires.
    if (!openTo(path[0]!, 0) && distance(from, previous.start) > 0.28) return reroute();
    return path[0]!;
  }
}

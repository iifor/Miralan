import { MathUtils, Vector3 } from 'three';
import type { GameContext } from '@/game/types';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import type { Point } from '@/world/objectives';

const studies = new WeakMap<GameContext, Point>();

export function lookCloser(ctx: GameContext, at?: Point) {
  if (at) studies.set(ctx, at);
  else studies.delete(ctx);
}

/** A held look at a shoal affects only the rendering camera. The actor's
 * eyes, hit tests and movement keep the direction chosen with the mouse. */
export class WaterStudy {
  readonly target = new Vector3();
  blend = 0;
  update(ctx: GameContext, dt: number, free: boolean) {
    const canLook =
      free &&
      !ctx.input.suspended &&
      !ctx.arena?.inside &&
      !ctx.dungeons?.active &&
      ctx.scenes.active.ref.kind === 'wild' &&
      ctx.combat.alive;
    const at = canLook ? studies.get(ctx) : undefined;
    if (!canLook) this.blend = 0;
    if (!at && this.blend === 0) return;
    if (at) {
      const k = this.blend ? 1 - Math.exp(-dt * 5.6) : 1;
      this.target.x += (at.x - this.target.x) * k;
      this.target.z += (at.z - this.target.z) * k;
      this.target.y = WATER_LEVEL - 0.1;
    }
    this.blend = MathUtils.damp(this.blend, at ? 1 : 0, at ? 6.7 : 11, dt);
    if (this.blend < 0.001) this.blend = 0;
    if (this.blend > 0.999) this.blend = 1;
  }
}

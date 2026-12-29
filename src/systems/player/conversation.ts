import { MathUtils, Vector3 } from 'three';
import type { GameContext } from '@/game/types';
import { takingControl } from './companion';

type Greeting = {
  target: Vector3;
  side: number;
  until: number;
  hp: number;
  seen: number;
  yaw: number;
  pitch: number;
  scene: GameContext['scenes']['active'];
};
const greetings = new WeakMap<GameContext, Greeting>();
const path = new Vector3();
const sideOffset = (out: Vector3, dx: number, dz: number, side: number) => {
  const d = Math.max(0.08, Math.hypot(dx, dz));
  return out.set((-2.45 * dx - side * 2.8 * dz) / d, 0.78, (-2.45 * dz + side * 2.8 * dx) / d);
};

/** Only a voluntary greeting, never an automatic bump. Keep the camera
 * on the same side of the pair for the whole exchange, including replies. */
export function greetResident(ctx: GameContext, target: Vector3, until: number) {
  const { state, player, scenes, combat, input } = ctx;
  const scene = scenes.active,
    p = player.position;
  if (input.suspended || combat.infected || !combat.alive || player.flying || player.pilotBoat) return;
  const dx = target.x - p.x,
    dz = target.z - p.z,
    d = Math.hypot(dx, dz);
  if (d < 0.55 || d > 4.7 || dx * player.forward.x + dz * player.forward.z < 0.12 * d) return;
  const previous = greetings.get(ctx);
  if (previous?.target === target) {
    previous.until = until;
    previous.seen = state.clock;
    return;
  }
  const lateral = dz * player.forward.x - dx * player.forward.z;
  let side = lateral < -0.14 ? -1 : 1;
  const clearance = (sign: number) => {
    sideOffset(path, dx, dz, sign);
    const length = path.length();
    return scene.physics.cameraTravel(player.eye, path.normalize(), length, 0.3);
  };
  let space = clearance(side);
  if (space < 2.1 && Math.abs(lateral) < 0.45 * d) {
    const other = clearance(-side);
    if (other > space + 0.5) {
      space = other;
      side = -side;
    }
  }
  if (space < 1.5) return;
  greetings.set(ctx, {
    scene,
    target,
    side,
    until,
    seen: state.clock,
    hp: combat.hp,
    yaw: player.yaw,
    pitch: player.pitch,
  });
}
export function stillSpeaking(ctx: GameContext, at: Vector3) {
  const pair = greetings.get(ctx);
  if (pair?.target === at) pair.seen = ctx.state.clock;
}

export function partner(ctx: GameContext) {
  const pair = greetings.get(ctx);
  if (!pair) return;
  const { player: p, state, combat: c } = ctx;
  if (
    state.clock >= pair.until ||
    state.clock - pair.seen > 0.12 ||
    pair.scene !== ctx.scenes.active ||
    c.hp < pair.hp ||
    takingControl(ctx) ||
    c.infected ||
    !c.alive ||
    p.gliding ||
    !p.grounded ||
    p.flying ||
    p.resting ||
    p.pilotBoat ||
    p.dashing ||
    p.waterMode !== 'dry' ||
    p.position.distanceTo(pair.target) > 4.85 ||
    Math.abs(p.yaw - pair.yaw) > 0.001 ||
    Math.abs(p.pitch - pair.pitch) > 0.001 ||
    ctx.input.peekLook?.()
  ) {
    greetings.delete(ctx);
    return;
  }
  return pair;
}

/** Fit the two heads on either side of the sight line. The original camera
 * collision sweep still runs and neither eye nor combat ray is written to. */
export class ConversationView {
  private blend = 0;
  private offset = new Vector3();
  private centre = new Vector3();
  private aim = new Vector3();
  place(ctx: GameContext, eye: Vector3, delta: Vector3, dt: number, free: boolean) {
    const pair = free ? partner(ctx) : undefined;
    if (!free || ctx.input.held('use') || ctx.input.held('secondary')) {
      greetings.delete(ctx);
      this.blend = 0;
      return;
    }
    if (!pair && this.blend === 0) return;
    if (pair) {
      const at = pair.target,
        p = ctx.player.position;
      sideOffset(this.offset, at.x - p.x, at.z - p.z, pair.side);
      this.centre.lerpVectors(eye, at, 0.48);
      this.centre.y += 0.26;
    }
    this.blend = MathUtils.clamp(this.blend + dt * (pair ? 1.54 : -2.9), 0, 1);
    if (this.blend) delta.lerp(this.offset, MathUtils.smoothstep(this.blend, 0, 1));
  }
  frame(eye: Vector3, target: Vector3) {
    if (!this.blend) return;
    // Blend the directions at equal depth so that the last 10% doesn't
    // swivel when the ordinary sight line reaches a distant hill.
    const aim = this.aim.subVectors(this.centre, eye).setLength(eye.distanceTo(target)).add(eye);
    target.lerp(aim, MathUtils.smoothstep(this.blend, 0, 1));
  }
}

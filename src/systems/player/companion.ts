import { Vector3 } from 'three';
import type { GameContext } from '@/game/types';
import type { PhysicsWorld, Box } from '@/engine/physics/world';
import { footHeight } from '@/systems/figures/npc-walking';
import { TUNING } from '@/content/tuning';

const manual = [
  'forward',
  'back',
  'left',
  'right',
  'sprint',
  'crouch',
  'jump',
  'use',
  'interact',
  'secondary',
  'alt',
  'roleMelee',
  'roleRanged',
  'skill',
  'sit',
  'lieDown',
  'character',
  'journal',
  'pause',
  'debugFly',
] as const;
export function takingControl({ input }: GameContext) {
  return input.suspended || manual.some((a) => input.held(a) || input.pressed(a));
}

type Step = {
  x: number;
  z: number;
  speed: number;
  look?: number;
  freeLook: () => void;
  clock: number;
  hp: number;
  world: PhysicsWorld;
};
const steps = new WeakMap<GameContext, Step>();
export const leaveCompany = (ctx: GameContext) => steps.delete(ctx);
export function companionStep(ctx: GameContext) {
  const step = steps.get(ctx);
  if (!step) return;
  const { player: p, combat: c } = ctx;
  if (
    ctx.scenes.active.physics !== step.world ||
    !ctx.input.held('talk') ||
    takingControl(ctx) ||
    ctx.state.clock - step.clock > 0.08 ||
    c.hp < step.hp ||
    !c.alive ||
    c.infected ||
    ctx.arena?.inside ||
    ctx.dungeons?.active ||
    !p.grounded ||
    p.flying ||
    p.gliding ||
    p.resting ||
    p.gettingUp ||
    p.dashing ||
    p.waterMode !== 'dry'
  ) {
    steps.delete(ctx);
    return;
  }
  return step;
}

const clamp = (x: number, max: number) => Math.max(-max, Math.min(max, x));
/** A breadcrumb about a step behind the actual walker, displaced towards the
 * near shoulder on wide roads. On a turn we follow the bend, not its chord.
 * This only supplies movement intent. The normal body handles every step. */
export class ShoulderWalk {
  private trail: Vector3[] = [];
  private last: Vector3;
  private tangent: Vector3;
  private side: number;
  private offset = 1.02;
  private narrow = 0;
  private aim = new Vector3();
  private readonly min = new Vector3();
  private readonly max = new Vector3();
  private readonly boxes: Box[] = [];
  private prev: Vector3;
  private stalled = 0;
  private still = 0;
  private view: boolean = true;
  private freeLook = () => {
    this.view = false;
  };
  metres = 0;
  elapsed = 0;
  constructor(
    private ctx: GameContext,
    private at: Vector3,
    angle: number,
  ) {
    const { player: p } = ctx;
    this.prev = p.position.clone();
    this.last = at.clone();
    this.trail.push(at.clone());
    this.tangent = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    const side = (p.position.x - at.x) * this.tangent.z - (p.position.z - at.z) * this.tangent.x;
    this.side = side < 0 ? -1 : 1;
  }

  private clear(world: PhysicsWorld, x: number, y: number, z: number) {
    const ground = footHeight(world, x, world.ground?.(x, z) ?? y, z);
    if (Math.abs(ground - y) > 0.53) return false;
    const { halfWidth: w, height: h } = TUNING.player;
    this.min.set(x - w, ground + 0.06, z - w);
    this.max.set(x + w, ground + h, z + w);
    return !world.query(this.min, this.max, this.boxes).length;
  }

  private follow(dt: number) {
    const at = this.at,
      trail = this.trail;
    if (at.distanceToSquared(trail[trail.length - 1]!) > 0.2 ** 2) {
      if (trail.length === 20) trail.shift();
      trail.push(at.clone());
    }
    let from = at,
      remain = 1.12;
    for (let i = trail.length - 1; i >= 0; i--) {
      const to = trail[i]!,
        segment = Math.hypot(from.x - to.x, from.z - to.z);
      if (segment >= remain) {
        this.aim.copy(from).lerp(to, remain / segment);
        break;
      }
      remain -= segment;
      from = to;
      if (!i) this.aim.copy(from).addScaledVector(this.tangent, -remain);
    }
    const { x, y, z } = this.aim,
      dx = this.side * this.tangent.z,
      dz = -this.side * this.tangent.x;
    const world = this.ctx.scenes.active.physics;
    if (
      !this.clear(world, x + dx * 1.02, y, z + dz * 1.02) ||
      !this.clear(world, x + dx * 0.51, y, z + dz * 0.51)
    )
      this.narrow = 0.65;
    else this.narrow -= dt;
    this.offset += clamp((this.narrow > 0 ? 0 : 1.02) - this.offset, dt * 2);
    this.aim.x += this.offset * dx;
    this.aim.z += this.offset * dz;
  }

  update(dt: number) {
    const { player, state, combat, scenes } = this.ctx,
      p = player.position,
      at = this.at;
    const dx = at.x - this.last.x,
      dz = at.z - this.last.z;
    const moving = Math.hypot(dx, dz);
    const own = Math.hypot(p.x - this.prev.x, p.z - this.prev.z);
    const distance = at.distanceTo(p);
    // Wait when a crowd briefly blocks the resident. Neither stationary time,
    // loading a chunk nor pushing against a wall advances a conversation.
    if (distance > 6.2 || Math.abs(at.y - p.y) > 1.5 || own > dt * 11 + 0.08 || moving > dt * 4 + 0.15)
      return false;
    if (moving > dt * 0.2) {
      const t = 1 - Math.exp(-dt * 6);
      const was = Math.atan2(this.tangent.x, this.tangent.z);
      const arc = Math.atan2(dx, dz) - was;
      const yaw = was + Math.atan2(Math.sin(arc), Math.cos(arc)) * t;
      this.tangent.set(Math.sin(yaw), 0, Math.cos(yaw));
      this.still = 0;
    } else this.still += dt;
    if (this.still > 1.3) return false;
    if (distance < 3.5 && own > dt * 0.15 && moving > dt * 0.15) {
      this.metres += Math.min(moving, own);
      this.elapsed += dt;
    }
    this.last.copy(at);
    this.prev.copy(p);
    this.follow(dt);
    this.aim.sub(p).setY(0);
    const len = this.aim.length();
    const speed = len > 0.05 ? Math.min(3.25, len * 3.4) : 0;
    if (speed > 0.65 && own < dt * 0.14) this.stalled += dt;
    else this.stalled = 0;
    if (this.stalled > 1.05) return false;
    this.aim.normalize();
    // With a shoulder camera, pointing straight at a close neighbour aligns
    // their silhouette with our head. Look down the lane instead. Keep a
    // little parallax in single file as the path narrows.
    const look = this.view
      ? Math.atan2(-this.tangent.x, -this.tangent.z) + this.side * (0.32 - 0.23 * this.offset)
      : undefined;
    steps.set(this.ctx, {
      x: this.aim.x,
      z: this.aim.z,
      speed,
      look,
      freeLook: this.freeLook,
      clock: state.clock,
      hp: combat.hp,
      world: scenes.active.physics,
    });
    return true;
  }
}

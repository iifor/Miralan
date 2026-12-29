import type { Tile } from './routes';

const TAU = Math.PI * 2;
export const LISTEN_SECONDS = 1.6;
export const DIAL_DIVISIONS = 180;
export const BELL_HEIGHT = 6.2;
export const WATER_TOP = -0.48;
export const REFLECTED_LAYER = 4;
export const GLASS_X = 1.28;
export const GLASS_Z = -13.35;
export const GLASS_Y = 0.91;

/** The last stroke sits on a different side of the lamp in a mirrored court. */
export const brokenRay = (t: Tile) => (-Math.sign(t.x) * TAU * 22) / DIAL_DIVISIONS;
export const railSide = (t: Tile) => Math.sign(t.x) * GLASS_X;

interface Gaze {
  readonly p: { x: number; y: number; z: number };
  readonly yaw: number;
  readonly pitch: number;
  readonly grounded: boolean;
  readonly moving: boolean;
  readonly lit: boolean;
  readonly guided: boolean;
  readonly held: boolean;
  readonly press: boolean;
}

/** Optional observations use the regular movement and camera. No effect
 * on navigation, lamps, relic counts, victory, experience or checkpoints. */
export class Observation {
  hint = '';
  active = false;
  age = 0;
  lightAge = 0;
  charge = 0;
  shadow = 0;
  aligned = false;
  constructor(
    readonly variant: number,
    readonly tile: Tile,
  ) {}

  reset() {
    this.hint = '';
    this.age = this.lightAge = this.charge = this.shadow = 0;
    this.active = this.aligned = false;
  }

  step(dt: number, action: Gaze) {
    const { p, lit, grounded, moving, guided, yaw, pitch, press, held } = action;
    this.lightAge = lit ? this.lightAge + dt : 0;
    this.hint = '';
    this.aligned = false;
    const x = p.x - this.tile.x,
      z = p.z - this.tile.z;
    this.shadow = Math.atan2(x, z);
    if (this.active) {
      this.age += dt;
      return false;
    }
    if (!lit || !grounded || Math.abs(p.y - this.tile.y) > 0.56) {
      this.charge = 0;
      return false;
    }
    const d = Math.hypot(x, z);
    // Dot product with the eye ray, also valid across the yaw seam.
    const looking = (dx: number, dy: number, dz: number) =>
      (Math.sin(pitch) * dy - Math.cos(pitch) * (dx * Math.sin(yaw) + dz * Math.cos(yaw))) /
      Math.hypot(dx, dy, dz);
    if (this.variant === 0) {
      const under = d < 5.2 && looking(-x, this.tile.y + BELL_HEIGHT - 1.98 - (p.y + 1.57), -z) > 0.885;
      this.charge = under && !moving && held ? Math.min(1, this.charge + dt / LISTEN_SECONDS) : 0;
      if (under)
        this.hint = moving
          ? '停下脚步，听一听'
          : '长按 T　屏息听钟' + (this.charge ? '　' + Math.floor(100 * this.charge) + '%' : '');
      else if (d < 4.1 && guided) this.hint = '钟口朝下，里面漏出一线微光';
      if (this.charge < 1) return false;
    } else if (this.variant === 1) {
      const gap = brokenRay(this.tile);
      const error = Math.acos(Math.min(1, Math.cos(this.shadow - gap)));
      this.aligned = d >= 1 && d <= 2.94 && error <= 0.2;
      if (this.aligned) this.hint = 'T　把影子留在刻痕里';
      else if (d < 4.1 && guided)
        this.hint =
          error <= 0.2
            ? '站到铜盘上'
            : this.lightAge < 9
              ? '绕灯走一步，铜盘上的长影也跟着挪了一点'
              : '有一道金线只刻了一半，能用影子接上吗？';
      if (!this.aligned || !press) return false;
    } else {
      const dx = railSide(this.tile) - x;
      const atRail = Math.hypot(dx, z + 8) < 2.65;
      const below = looking(dx, 2 * WATER_TOP - GLASS_Y - (p.y + 1.57), GLASS_Z - z);
      this.aligned = atRail && pitch < -0.14 && below > 0.893;
      if (this.aligned) this.hint = 'T　朝灯影吹口气';
      else if (guided) {
        if (atRail) this.hint = '脚印到栏杆前就没了，水里倒是亮得很';
        else if (d < 4.5 || (Math.abs(x) < 3 && z < 0 && z > -9)) this.hint = '湿脚印绕过灯座，往水边去了';
      }
      if (!this.aligned || !press) return false;
    }
    this.active = true;
    this.charge = 0;
    return true;
  }
}

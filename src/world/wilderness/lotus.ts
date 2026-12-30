import { Vector3 } from 'three';
import type { Point } from '../objectives';
import { WATER_LEVEL } from './water-level';

export type OpenWater = (x: number, z: number) => boolean;
export type LotusCast = { start: Vector3; end: Vector3; duration: number; height: number };
export type Glow = Point & { strength: number };

/** View direction sets the range. The cast itself starts by the traveller's
 * shoulder, even with the camera pulled back or pushed in by a wall. */
export function aimLotus(eye: Vector3, yaw: number, lens: Vector3, forward: Vector3): LotusCast | undefined {
  if (eye.y <= WATER_LEVEL || eye.y - WATER_LEVEL > 7 || forward.y >= -0.03) return;
  const alongX = -Math.sin(yaw),
    alongZ = -Math.cos(yaw);
  const d = (WATER_LEVEL - lens.y) / forward.y;
  if (d <= 0) return;
  const distance = (lens.x + d * forward.x - eye.x) * alongX + (lens.z + d * forward.z - eye.z) * alongZ;
  const reach = Math.min(16, Math.max(3.5, distance));
  const start = new Vector3(
    eye.x + alongX * 0.48 - alongZ * 0.27,
    Math.max(eye.y - 0.28, WATER_LEVEL + 0.38),
    eye.z + alongZ * 0.48 + alongX * 0.27,
  );
  const end = new Vector3(eye.x + reach * alongX, WATER_LEVEL, eye.z + reach * alongZ);
  const duration = 0.5 + reach * 0.068;
  return { start, end, duration, height: (9.81 * duration ** 2) / 8 };
}

export function castAt(cast: LotusCast, fraction: number, out: Vector3) {
  out.lerpVectors(cast.start, cast.end, fraction);
  out.y += 4 * fraction * (1 - fraction) * cast.height;
  return out;
}

/** Move with the same current as the floating leaves. Wind and inertia keep
 * the cup turning in still water. Slide along banks without crossing them. */
export class LotusDrift {
  x: number;
  z: number;
  vx: number;
  vz: number;
  age = 0;
  constructor({ start, end, duration }: LotusCast) {
    this.x = end.x;
    this.z = end.z;
    this.vx = ((end.x - start.x) / duration) * 0.14;
    this.vz = ((end.z - start.z) / duration) * 0.14;
  }
  step(dt: number, current: Point, wind: Point, wet: OpenWater) {
    const steps = Math.max(1, Math.ceil(dt * 20));
    const h = dt / steps;
    const blend = 1 - Math.exp(-2.6 * h);
    for (let i = 0; i < steps; i++) {
      this.age += h;
      this.vx += (current.x + wind.x - this.vx) * blend;
      this.vz += (current.z + wind.z - this.vz) * blend;
      const x = this.x + this.vx * h,
        z = this.z + this.vz * h;
      if (wet(x, z)) {
        this.x = x;
        this.z = z;
      } else if (wet(x, this.z)) {
        this.x = x;
        this.vz = 0;
      } else if (wet(this.x, z)) {
        this.z = z;
        this.vx = 0;
      } else {
        this.vx = 0;
        this.vz = 0;
      }
    }
  }
}

import { Quaternion, Vector3, SkinnedMesh, type Object3D, type Skeleton } from 'three';
import type { GameContext } from '@/game/types';
import { handCurl, type FingerCurl } from './hand-curl';
import type { Reel } from '@/world/wind-line';
import type { WindKite } from '../wind-kite';

/** Solve each rig in its own scene. The resulting grip is never a weapon. */
export interface KiteGrip {
  yaw: number;
  reel: Reel;
  palm: Vector3;
  spool: Vector3;
  posed: boolean;
  mouth?: boolean;
}
export interface FlyingLine extends KiteGrip {
  sail?: WindKite;
  face: number;
  air: { speed: number; yaw: number };
}
export const kiteGrips = new WeakMap<GameContext, FlyingLine>();

interface Arm {
  upper: Object3D;
  lower: Object3D;
  hand: Object3D;
  knuckle?: Object3D;
  fingers: FingerCurl[];
}
function arm(model: Object3D, side: 'L' | 'R', skeleton?: Skeleton): Arm | undefined {
  const hand = model.getObjectByName('Fist_' + side);
  const lower = hand?.parent,
    upper = lower?.parent;
  if (!hand || !lower || !upper || lower.name !== 'LowerArm_' + side || upper.name !== 'UpperArm_' + side)
    return;
  const fingers = handCurl(hand, side, skeleton, side === 'R' ? 'line' : 'bobbin');
  const knuckle = hand.getObjectByName(side === 'R' ? 'IndexFinger2_R' : 'MiddleFinger1_L');
  return { upper, lower, hand, fingers, knuckle };
}

/** Solve each two-bone chain in world space. The elbow pole falls down and
 * outwards. Keep the wrists, line and bobbin together as the torso breathes. */
export class KitePose {
  private readonly right?: Arm;
  private readonly left?: Arm;
  private readonly saved = new Map<Object3D, Quaternion>();
  private active = false;
  private readonly root = new Vector3();
  private readonly elbow = new Vector3();
  private readonly wrist = new Vector3();
  private readonly reach = new Vector3();
  private readonly pole = new Vector3();
  private readonly along = new Vector3();
  private readonly axis = new Vector3();
  private readonly delta = new Quaternion();
  private readonly parent = new Quaternion();

  constructor(model: Object3D) {
    let skeleton: Skeleton | undefined;
    model.traverse((m) => {
      if (m instanceof SkinnedMesh) skeleton = m.skeleton;
    });
    this.right = arm(model, 'R', skeleton);
    this.left = arm(model, 'L', skeleton);
    for (const chain of [this.left, this.right]) {
      if (!chain) continue;
      for (const bone of [chain.upper, chain.lower, ...chain.fingers.map((f) => f.joint)])
        this.saved.set(bone, new Quaternion());
    }
  }
  reset() {
    if (!this.active) return;
    for (const [bone, q] of this.saved) bone.quaternion.copy(q);
    this.active = false;
  }
  private point(joint: Object3D, child: Object3D, toward: Vector3) {
    const origin = joint.getWorldPosition(this.axis);
    this.along.copy(toward).sub(origin).normalize();
    this.reach.copy(origin);
    child.getWorldPosition(this.axis).sub(this.reach).normalize();
    this.delta.setFromUnitVectors(this.axis, this.along);
    joint.parent!.getWorldQuaternion(this.parent);
    this.delta.multiply(this.parent);
    joint.quaternion.premultiply(this.delta.premultiply(this.parent.invert()));
  }
  private solve(a: Arm, line: KiteGrip, side: 1 | -1, out: Vector3) {
    const { reel: r, yaw } = line;
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    const origin = a.upper.getWorldPosition(this.root);
    const elbow = a.lower.getWorldPosition(this.elbow);
    const wrist = a.hand.getWorldPosition(this.wrist);
    const u = origin.distanceTo(elbow),
      v = elbow.distanceTo(wrist);
    if (u < 0.01 || v < 0.01) return false;
    const pull = r.flying ? 0.05 : 0.33 * r.draw;
    const forward = side === 1 ? 0.78 - pull : 0.5;
    const rise =
      (side === 1 ? 0.13 + 0.42 * r.height - pull * 0.63 : -0.39) + 0.034 * Math.sin(3 * r.elapsed + side);
    const cross = side === 1 ? 0.06 : -0.16;
    const ray = this.along.set(
      -sin * forward + cos * side * cross,
      rise,
      -cos * forward - sin * side * cross,
    );
    const span = Math.max(Math.abs(u - v) + 0.002, Math.min(0.96, ray.length()) * (u + v));
    ray.normalize();
    const x = (span * span + u * u - v * v) / (2 * span);
    const h = Math.sqrt(Math.max(0, u * u - x * x));
    const pole = this.pole.set(cos * side * 0.41, -1, -sin * side * 0.41);
    pole.addScaledVector(ray, -pole.dot(ray)).normalize();
    elbow.copy(origin).addScaledVector(ray, x).addScaledVector(pole, h);
    wrist.copy(origin).addScaledVector(ray, span);
    this.point(a.upper, a.lower, elbow);
    this.point(a.lower, a.hand, wrist);
    for (const { joint, curl } of a.fingers) joint.quaternion.copy(curl);
    a.hand.getWorldPosition(out);
    if (a.knuckle) out.lerp(a.knuckle.getWorldPosition(this.axis), side === 1 ? 0.91 : 0.98);
    return true;
  }
  apply(line: KiteGrip) {
    line.mouth = false;
    line.posed = false;
    if (!this.left || !this.right) return;
    this.reset();
    for (const [joint, q] of this.saved) q.copy(joint.quaternion);
    this.active = true;
    line.posed = this.solve(this.right, line, 1, line.palm) && this.solve(this.left, line, -1, line.spool);
  }
}

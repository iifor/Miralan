import * as THREE from 'three';
import { useLocalSkinning } from '@/engine/render/local-skinning';
import { clamp, smoothstep, lerp } from './animal-hide';
import {
  WITHERS,
  POLL,
  sections,
  cervical,
  collar,
  joints,
  EAR,
  EYE,
  TAIL,
  HIP_X,
  HIP_Y,
  HIP_Z,
  UPPER,
  CANNON,
  jointOf,
  SOLE,
  PASTERN,
} from './deer-bind';
import type { deerSkin } from './deer-mesh';

const TAU = 2 * Math.PI;
const { sin, cos } = Math;

export function makeDeer(look: ReturnType<typeof deerSkin>, material: THREE.Material) {
  const root = new THREE.Group();
  const body = new THREE.SkinnedMesh(look.skin, material);
  const legs = new THREE.Group();
  const palette: THREE.Bone[] = [];
  function joint(index: number, name: string, parent?: THREE.Object3D) {
    const b = new THREE.Bone();
    b.name = 'Sika_' + name;
    palette[index] = b;
    parent?.add(b);
    return b;
  }
  const trunk = joint(joints.trunk, 'Spine');
  trunk.position.y = 1;
  const base = joint(joints.shoulder, 'Withers', trunk);
  base.position.copy(WITHERS).y -= 1;
  const neck = joint(joints.neck, 'Neck', base);
  const head = joint(joints.skull, 'Head', neck);
  head.position.copy(POLL);
  const lid = joint(joints.lid, 'Eyes', head);
  lid.position.y = EYE;
  const jaw = joint(joints.jaw, 'Jaw', head);
  jaw.position.set(0, -0.059, 0.106);
  const tail = joint(joints.tail, 'Brush', trunk);
  tail.position.copy(TAIL).y -= 1;
  const ears = [joint(joints.leftEar, 'Ear_L', head), joint(joints.rightEar, 'Ear_R', head)];
  ears[0]!.position.copy(EAR).x *= -1;
  ears[1]!.position.copy(EAR);
  const throat = sections.map((r, i) => {
    const b = joint(cervical + i, 'Collar_' + i, trunk);
    collar(b, r, 0);
    return b;
  });
  const limbs = Array.from({ length: 4 }, (_, i) => {
    const k = i < 2 ? 0 : 1,
      side = i % 2 ? 1 : -1;
    const label = (k ? 'Hind' : 'Fore') + (side < 0 ? '_L' : '_R');
    const arm = joint(jointOf(i), label, legs);
    arm.position.set(HIP_X[k] * side, HIP_Y[k], HIP_Z[k]);
    const cannon = joint(jointOf(i) + 1, label + (k ? '_Hock' : '_Carpus'), arm);
    cannon.position.y = -UPPER[k];
    return { arm, cannon };
  });
  const lower = new THREE.InstancedMesh(look.lower, material, 4);
  lower.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lower.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.39, 0), 1.5);
  body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0.34), 1.95);
  root.add(body, trunk, legs, lower);
  root.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(palette));
  useLocalSkinning(body, root);
  return { root, body, base, trunk, neck, head, lid, jaw, ears, tail, limbs, lower, throat };
}

export type DeerRig = ReturnType<typeof makeDeer>;
const ankle = new THREE.Object3D();
const walkLength = 1.026,
  boundLength = 4.18;

function swing(phase: number, contact: number, length: number, fore: boolean, running: boolean) {
  // Constant opposing ground speed throughout stance, with matching
  // velocities into and out of the airborne arc. A hind leg trails longer.
  const f = phase - Math.floor(phase + 0.5),
    support = contact / 2;
  if (Math.abs(f) <= support) return { z: -length * f, y: 0, roll: 0 };
  const u = (f < 0 ? 1 + f : f) - support;
  const t = clamp(u / (1 - contact), 0, 1),
    b = 1 - t;
  const e = Math.max(0, sin(Math.PI * t));
  const lag = running ? (fore ? 1.42 : -0.87) : 0;
  const cross = t * t * (3 - 2 * t) - lag * t * t * b * b;
  const z = length * (support * (2 * cross - 1) - (1 - contact) * (t * b ** 4 - b * t ** 4));
  const lift = running ? (fore ? 0.416 : 0.353) : 0.098;
  const y = lift * e ** 1.47 * (1 + 0.23 * sin(TAU * t));
  const roll = (running ? 1.27 : 0.45) * e ** 1.6 * (1 - 1.37 * smoothstep(t, 0.28, 0.737));
  return { z, y, roll };
}

export function deerCycleRate(localSpeed: number) {
  const bound = smoothstep(localSpeed, 1.38, 5.38);
  return TAU * lerp(localSpeed / walkLength, Math.max(1.48, localSpeed / boundLength), bound);
}

function hooves(d: DeerRig, turn: number, move: number, run: number, yaw: number, advance: number) {
  const pitch = d.trunk.rotation.x,
    rise = d.trunk.position.y;
  const cy = cos(pitch),
    sy = sin(pitch);
  for (let i = 0; i < 4; i++) {
    const { arm, cannon } = d.limbs[i]!;
    const front = i < 2,
      k = front ? 0 : 1,
      side = i % 2;
    const a = UPPER[k],
      b = CANNON[k],
      x = arm.position.x;
    const walk = swing(turn - (front ? 0.17 : 0.91) - side * 0.5, 0.591, walkLength, front, false);
    const leap = swing(turn - (front ? 0.297 : 0.577) - side * 0.083, 0.165, boundLength, front, true);
    const sweep = move * lerp(walk.z, leap.z, run);
    const reach = sweep * (advance + 0.116 * yaw * (side ? 1 : -1));
    const lift = move * lerp(walk.y, leap.y, run);
    const roll = move * lerp(walk.roll, leap.roll, run);
    // On a gallop the hind feet pass outside the forefeet. Separate
    // the tracks before the two support intervals start to overlap.
    const pass = smoothstep(run, 0.125, 0.644);
    const dx =
      (side ? 1 : -1) * pass * (front ? -0.048 : 0.085) - 0.061 * Math.tanh((sweep * yaw * HIP_Z[k]) / 0.061);
    const toeY = lift;
    const toeZ = HIP_Z[k] + reach + (front ? 0.018 : -0.018);
    const targetY = toeY + PASTERN * cos(roll);
    const targetZ = toeZ + PASTERN * sin(roll);
    // Scapulae slide along the ribcage during reach. A tiny reserve in the
    // extension prevents the carpus snapping back through a straight leg.
    const hipZ = HIP_Z[k] * cy + (HIP_Y[k] - 1) * sy + reach * (front ? 0.204 : 0.134);
    const dz = targetZ - hipZ;
    const maxDrop = Math.sqrt(Math.max(0.01, (a + b - 0.004) ** 2 - dz * dz - dx * dx));
    const y = rise + (HIP_Y[k] - 1) * cy - HIP_Z[k] * sy + (front ? 0 : 0.014 * (1 - move));
    const natural = y - targetY;
    // A soft limit eases into extension rather than snapping to the reach
    // sphere. Around contact, a centimetre of compliance absorbs the load.
    const pressure = Math.max(0, 0.05 - Math.abs(natural - maxDrop)) * move;
    const drop = Math.min(natural, maxDrop) - (pressure * pressure) / 0.2;
    const vertical = Math.hypot(drop, dx);
    const span = Math.hypot(vertical, dz);
    const flex = Math.acos(clamp((span * span - a * a - b * b) / (2 * a * b), -1, 1)) * (front ? 1 : -1);
    const angle = -Math.atan2(dz, vertical) - Math.atan2(b * sin(flex), a + b * cos(flex));
    arm.position.set(x, drop + targetY, hipZ);
    arm.rotation.set(angle, 0, Math.atan2(dx, drop), 'ZXY');
    cannon.rotation.x = flex;
    ankle.position.set(x + dx, toeY + SOLE * cos(roll), toeZ + SOLE * sin(roll));
    ankle.rotation.x = roll;
    ankle.updateMatrix();
    d.lower.setMatrixAt(i, ankle.matrix);
  }
  d.lower.instanceMatrix.needsUpdate = true;
}

// The camera, shadow caster and wildlife interaction all see this same pose.
export function poseDeer(
  d: DeerRig,
  t: number,
  stride: number,
  pace: number,
  bow: number,
  swivel = 0,
  forward = pace,
) {
  const run = smoothstep(pace, 1.38, 5.38),
    walk = Math.min(1, pace / 0.56);
  const breathe = sin(t * 2.14),
    beat = sin(stride),
    graze = bow;
  const lift = run * (0.115 * cos(stride) - 0.041) + (1 - run) * walk * (0.014 * cos(2 * stride) - 0.014);
  d.trunk.position.y = 1 + lift + 0.004 * breathe;
  d.trunk.rotation.x = 0.123 * run * beat;
  d.trunk.scale.y = 1 + 0.006 * breathe;
  const turn = clamp(swivel / Math.max(0.56, pace), -0.926, 0.926) * (1 - run);
  hooves(d, stride / TAU, walk, run, turn, forward / Math.max(0.01, pace));
  const rock = run * sin(stride - 0.42);
  const pull = graze * (0.014 * sin(t * 7.83) + 0.012 * cos(t * 4.3));
  const liftHead = run * 0.636 - 0.091 * rock - 0.067 * (1 - run);
  const dip = lerp(liftHead, 1.96, graze) + 0.009 * breathe + pull;
  d.base.rotation.x = d.neck.rotation.x = dip * 0.5;
  for (let i = 0; i < sections.length; i++) collar(d.throat[i]!, sections[i]!, dip);
  d.head.rotation.set(
    -1.076 * graze +
      0.047 * (1 - bow) * (1 - run) +
      0.022 * sin(t * 4.1) -
      (1 - bow) * (run * 0.383 + 0.063 * rock),
    -0.062 * swivel + (1 - run) * (0.128 * sin(t * 1.4) + 0.051 * sin(t * 2.4)),
    0.034 * sin(t * 1.85),
    'YXZ',
  );
  d.jaw.rotation.x = (0.007 + 0.029 * graze) * (0.5 + 0.5 * sin(11 * t + 0.2 * sin(t * 4)));
  const blink = Math.abs(((t + 0.31 * sin(t * 1.1)) % 3.78) - 2.702);
  d.lid.scale.y = 0.052 + 0.948 * smoothstep(blink, 0.008, 0.094);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const flick = smoothstep(cos(t * 2.31 + s * 1.96 + 0.5 * sin(t * 1.15)), 0.86, 0.991);
    d.ears[i]!.rotation.set(
      -0.136 * graze + 0.128 * rock,
      s * (0.141 + 0.18 * sin(t * 1.78 + s * 2.1) + 0.81 * run + 0.61 * flick),
      s * (0.146 + 0.059 * sin(t * 2.13 + s) + 0.12 * graze - 0.176 * run - 0.241 * flick),
      'YXZ',
    );
  }
  const twitch = smoothstep(sin(t * 2.9 + 0.64 * sin(t * 3.7)), 0.78, 0.98);
  d.tail.rotation.set(
    0.3 * twitch + 0.71 * run + 0.183 * rock,
    0.09 * sin(3 * t) + 0.53 * twitch * sin(t * 14) + run * 0.29 * beat,
    0,
  );
}

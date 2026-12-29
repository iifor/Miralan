// Ink creatures share two instanced shapes. The luminous throat or chest marking
// swells before a strike so the tell stays readable against the dark silhouette.
//
// The drawing stretches and squashes, but the monster's collision box (content/enemies.ts) does
// not: what the player has to hit stays the same through a wind-up.
import * as THREE from 'three';
import { color } from '@/content/palette';
import { inkSurfaces } from '@/engine/render/creature-paint';
import { makeInkAnimalMaterial, makeInkCreatureMaterial } from '@/engine/render/ink-material';
import type { EnemyDef } from '@/content/enemies';
import type { RestMotion } from '@/world/net/protocol';
import { FigureRenderer, type Part, rigTop } from '@/systems/figures/figure';
import { buildBrute, buildSpitter, NECK, type Rig } from './ink-creatures';
import { BeastMotion,bestiaryCycle } from './bestiary-motion';
import { bakeVatTemplate, VatCrowdBatch } from '@/engine/render/vat-crowd';
import { animalTemplate, isInkAnimal, InkAnimal, type InkAnimalKey } from './ink-animal';

/** What a monster is doing this frame, for posing. */
export interface Pose {
  readonly releaseSocket?: (node: THREE.Object3D) => void;
  readonly aimTarget?: THREE.Vector3;
  readonly aimPitch?: number;
  readonly aimDraw?: number;
  /** World actors use stable ids so a recycled skin never fades from a different monster. */
  readonly worldActor?: number;
  readonly groundSteps?: import('../figures/attack-footwork').GroundSteps;
  readonly nativeOnly?: boolean;
  readonly flying?: boolean;
  readonly swimming?: boolean;
  readonly onStroke?: (x: number, z: number) => void;
  readonly localEyes?: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly roll?: number;
  readonly rest?: RestMotion;
  /** Walk cycle phase, radians. */
  readonly walk: number;
  /** 0..1: how much of the walk cycle shows (its speed over its top speed). */
  readonly stride: number;
  /** 0..1 through an attack (melee swing or spit), or -1. */
  readonly attack: number;
  /** 0..1 flinch from a hit, or 0. */
  readonly hurt: number;
  readonly air: boolean;
  /** 0..1 through melting into a puddle, or -1 while alive. */
  readonly dying: number;
  /** Seconds, for idle breathing. */
  readonly t: number;
  /** Primary and secondary marking colours as palette indices. */
  readonly colors: readonly number[];
  /** The primary marking briefly lights the silhouette on a hit. */
  readonly flash?: boolean;
  readonly emergence?: number;
  readonly height?: number;
  readonly washing?: boolean;
  /** Optional exact GLB clip name override (used by native clip preview). */
  readonly clipName?: string;
  /** True while casting a ranged ink bolt / ink bomb so models with Spell/Spit clips use them. */
  readonly variant?: import('@/content/role-combat').MoveVariant;
  readonly rangedAttack?: boolean;
}

/** The ink body carries a primary marking (a) and an optional secondary one (b). */
type Paint = keyof typeof inkSurfaces;
const fixedPaint = {
  slate: color('teal'),
  gold: color('yellow'),
  light: color('cream'),
  horn: color('yellow'),
  kohl: color('ink'),
  spark: color('cream'),
};

function surface(part: Part): number {
  return inkSurfaces[part.paint as Paint];
}

/** Eases 0..1 in and out. */
const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

// Solve against the pad, keeping the stance toes parallel to the ground.
// The shorter lower leg and the reverse-facing fore elbow need separate angles.
function plant(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  paw: THREE.Object3D,
  reach: number,
  compression: number,
  lift: number,
  direction = 1,
) {
  const a = -lower.position.y,
    b = -paw.position.y;
  const drop = a + b - compression - lift;
  const d = THREE.MathUtils.clamp(Math.hypot(reach, drop), Math.abs(a - b) + 1e-6, a + b);
  const knee = Math.acos(THREE.MathUtils.clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
  upper.rotation.x =
    Math.atan2(reach, drop) + direction * Math.atan2(b * Math.sin(knee), a + b * Math.cos(knee));
  lower.rotation.x = -direction * knee;
  paw.rotation.x = -upper.rotation.x - lower.rotation.x - lift * 1.4;
}

function pose(r: Rig, p: Pose, fit = r.fit): void {
  const s = Math.sin(p.walk);
  const w = p.stride;
  const brute = r.kind.type === 'brute';
  const weasel = brute && !!r.kind.paws;
  const beat = Math.cos(p.walk);
  const total = -r.shinL.position.y - r.footL.position.y;
  const span = total * (weasel ? 0.52 : brute ? 0.56 : 0.65) * w;
  const stride = s * span;
  const sink = total - Math.sqrt(Math.max(0, total * total - stride * stride));
  const lift = total * w * 0.36 * beat * beat;
  r.body.rotation.set(-(brute ? 0.066 : 0.14) * w, 0, s * (brute ? 0.088 : 0.075) * w);
  // Breathing, crest movement and blinking stay tied to the individual
  // when the figure is reused on the other side of a streaming boundary.
  const phase = (p.worldActor ?? 0) * 2.39996;
  const breath = Math.sin(p.t * 2.2 + phase);
  let sy = (brute && !weasel ? 0.98 : 1) + 0.028 * breath;
  let sxz = (brute ? 1.017 : 1) - 0.014 * breath;
  let glow = 1,
    eyes = 1;
  let crouch = 0,
    reach = 0;
  if (r.kind.type === 'brute' && r.kind.paws) {
    const k = r.kind;
    const a = p.attack;
    const push = ease((a - 0.338) / 0.164);
    crouch = ease(a / 0.32) * (1 - push);
    reach = push * (1 - ease((a - 0.754) / 0.246));
    const ripple = Math.sin(p.t * 2.8 + phase);
    k.tail!.rotation.set(
      0.07 * breath - 0.23 * crouch + 0.27 * reach,
      0.36 + 0.39 * ripple + 0.21 * s * w,
      0.09 * breath,
    );
    k.tailTip!.rotation.set(
      0.076 * ripple + 0.21 * reach,
      0.31 * Math.sin(p.t * 2.8 + phase - 0.9) + 0.16 * w * beat,
      0,
    );
    sy *= 1 - 0.13 * crouch + 0.04 * reach;
    sxz *= 1 + 0.091 * reach;
    r.body.rotation.x -= 0.054 * crouch + 0.045 * reach;
    glow = 1 + 0.4 * crouch;
    eyes = 1 + 0.15 * crouch;
  } else if (r.kind.type === 'brute') {
    const k = r.kind;
    // The raised arms and the downswing overlap. A hard switch here used
    // to rotate both wrists by more than a radian in a single frame.
    const a = p.attack;
    const drop = ease((a - 0.532) / 0.212);
    const up = ease(a / 0.462) * (1 - drop);
    const slam = drop * (1 - ease((a - 0.761) / 0.239));
    const raised = ease(a / 0.42) * (1 - ease((a - 0.731) / 0.269));
    const grow = p.air ? 0.63 : raised;
    sy *= 1 + (k.giant ? 0.27 : 0.39) * up - 0.15 * slam;
    sxz *= 1 - 0.13 * up + 0.12 * slam;
    glow = 1 + 0.46 * up;
    eyes = 1 + 0.16 * up;
    if (k.brush)
      k.brush.rotation.set(
        0.11 * breath + 0.17 * w * beat + 0.29 * up - 0.24 * slam,
        0.09 * breath,
        -0.095 * breath,
      );
    for (const [arm, fore, side] of [
      [k.armL, k.foreL, -1],
      [k.armR, k.foreR, 1],
    ] as const) {
      const rest = k.giant ? 0.88 : 0.001;
      arm.scale.setScalar(rest + (1 - rest) * grow);
      if (!k.giant) arm.scale.y *= 1 + 0.222 * up;
      arm.rotation.set(
        (k.giant ? 0.15 + 0.19 * s * side * w : 0) + up * 2.77 + slam * 1.09 + (p.air ? 1.96 : 0),
        0,
        side * (0.265 + 0.22 * up + 0.048 * breath),
      );
      fore.rotation.set((k.giant ? 0.25 : 0) + up * 0.5 - slam * 0.17, 0, 0);
    }
    r.body.rotation.x -= slam * 0.3;
  } else {
    const k = r.kind;
    // rear back, the throat swelling and brightening, then throw the head forward to spit
    const a = p.attack;
    // Pass through level with the bill open when the shot leaves at phase 0.45.
    const release = ease((a - 0.34) / 0.22);
    const back = ease(a / 0.34) * (1 - release);
    const fling = release * (1 - ease((a - 0.56) / 0.44));
    const swing = Math.sin(2 * p.walk - 0.5) * w;
    const neck = NECK + 0.044 * Math.sin(p.t * 1.7 + phase) + back * 0.47 - fling * 0.45;
    k.neck.rotation.set(neck, 0, 0);
    k.head.rotation.set(-neck + back * 0.26 - fling * 0.12 + swing * 0.044, 0, 0);
    k.jaw.rotation.x = -0.16 * back - 0.51 * fling;
    k.crest.rotation.x = 0.064 * breath + 0.114 * swing + 0.22 * fling;
    k.tail.rotation.set(0.073 * breath - 0.116 * swing + 0.3 * back, 0.155 * s * w, 0);
    const spread = 0.026 * (1 + breath) + 0.105 * w + 0.51 * back + 0.31 * fling + (p.air ? 0.71 : 0);
    for (let i = 0; i < k.wings.length; i++) {
      const side = i === 0 ? -1 : 1;
      k.wings[i]!.rotation.set(-0.19 * back + 0.063 * swing, side * spread, side * spread * 0.43);
    }
    r.body.rotation.x += back * 0.15 - fling * 0.17;
    glow = 1 + 0.72 * back + 0.18 * fling;
    eyes = 1 + 0.24 * back;
  }

  // Arc above the ground during full extension. Do not also apply the
  // walking bob to a pair of legs that has already left the ground.
  const flex = sink * (1 - reach) + 0.071 * crouch;
  const flight = 0.061 * reach;
  r.hips.position.y = r.hipsY - flex + flight;
  const pushOff = stride * (1 - reach) - reach * 0.245;
  plant(r.legL, r.shinL, r.footL, pushOff, flex, (beat > 0 ? lift : 0) * (1 - reach) + 0.146 * reach);
  plant(
    r.legR,
    r.shinR,
    r.footR,
    -stride * (1 - reach) - reach * 0.224,
    flex,
    (beat < 0 ? lift : 0) * (1 - reach) + 0.137 * reach,
  );
  if (r.kind.type === 'brute' && r.kind.paws) {
    const k = r.kind,
      paws = r.kind.paws;
    k.armL.position.z = k.armR.position.z = -0.574 - 0.075 * reach;
    plant(
      k.armL,
      k.foreL,
      paws[0]!,
      -stride * (1 - reach) + reach * 0.254,
      flex,
      (beat < 0 ? lift : 0) * (1 - reach) + 0.161 * reach,
      -1,
    );
    plant(
      k.armR,
      k.foreR,
      paws[1]!,
      stride * (1 - reach) + reach * 0.238,
      flex,
      (beat > 0 ? lift : 0) * (1 - reach) + 0.15 * reach,
      -1,
    );
  }
  if (p.hurt > 0) {
    // Elastic squash-and-stretch on impact: flattens sharply then rebounds like living ink.
    const impact = Math.sin(p.hurt * Math.PI);
    const rebound = Math.sin(p.hurt * Math.PI * 2) * p.hurt * 0.1;
    r.body.rotation.x += impact * (weasel ? 0.13 : 0.31);
    r.body.rotation.z += impact * (brute ? 0.16 : 0.36);
    sy *= 1 - 0.26 * impact + rebound;
    sxz *= 1 + 0.24 * impact - rebound * 0.8;
  }
  if (p.air) {
    r.legL.rotation.x = r.legR.rotation.x = 0.9;
    r.shinL.rotation.x = r.shinR.rotation.x = -1.3;
    r.footL.rotation.x = r.footR.rotation.x = 0.1;
    r.hips.position.y = r.hipsY;
    sy *= 1.08;
    sxz *= 0.94;
  }

  r.body.scale.set(sxz, sy, sxz);
  // what rides on top follows the body's height and roll without being squashed
  r.top.position
    .set(0, r.topY * sy, weasel ? -0.667 - 0.086 * reach : brute ? 0 : -0.064 * sxz)
    .applyQuaternion(r.body.quaternion);
  r.top.rotation.copy(r.body.rotation);
  if (weasel) r.top.rotation.x += 0.18 * crouch + 0.16 * reach;
  // Scale the marking and both pupils around their local sockets.
  r.glow.userData.base ??= r.glow.scale.clone();
  r.glow.scale.copy(r.glow.userData.base as THREE.Vector3).multiplyScalar(glow);
  const blinkTime = (p.t + phase + 1.88) % 3.81;
  const blink = p.attack < 0 ? ease(blinkTime / 0.059) * (1 - ease((blinkTime - 0.08) / 0.096)) : 0;
  for (const e of r.eyes) {
    e.userData.base ??= e.scale.clone();
    e.scale.copy(e.userData.base as THREE.Vector3).multiplyScalar(eyes);
    e.scale.y *= 1 - 0.98 * blink;
  }
  // drips slide down, fall away and grow back
  r.drips.forEach((d, i) => {
    const age = p.t * 0.7 + i * 0.37 + phase;
    const f = age - Math.floor(age);
    d.position.y = (d.userData.base as number) - f * 0.14;
    d.scale.setScalar(0.001 + 0.91 * ease(f / 0.34) * (1 - ease((f - 0.72) / 0.28)));
  });

  r.root.position.set(p.x, p.y, p.z);
  r.root.rotation.set(-(p.roll ?? 0), p.yaw, 0, 'YXZ');
  if (p.roll) {
    const radius = r.hipsY * fit;
    r.root.position.y += radius * (1 - Math.cos(p.roll));
    r.root.translateZ(radius * Math.sin(p.roll));
  }
  if (p.dying >= 0) {
    // melt into a puddle: sink and spread
    const d = Math.min(1, p.dying);
    r.root.scale.set(1 + 0.8 * d, Math.max(0.05, 1 - 0.95 * d), 1 + 0.8 * d);
  } else r.root.scale.set(1, 1, 1);
  r.root.scale.multiplyScalar(fit);
  if (p.rest && p.dying < 0) {
    const { sitting, lying, groundPitch, groundRoll } = p.rest;
    const blend = sitting + lying;
    r.legL.rotation.x += 1.35 * sitting;
    r.legR.rotation.x += 1.35 * sitting;
    r.shinL.rotation.x -= 0.65 * sitting;
    r.shinR.rotation.x -= 0.65 * sitting;
    r.hips.position.y -= r.hipsY * 0.65 * sitting;
    r.body.scale.y *= 1 - 0.16 * sitting;
    r.top.position.y *= 1 - 0.16 * sitting;
    r.root.rotation.x += groundPitch * blend + 0.16 * sitting + Math.PI * 0.49 * lying;
    r.root.rotation.z += groundRoll * blend;
    // Rest the rounded back on the surface as the feet swing forward.
    r.root.position.y += 0.43 * fit * lying;
  }
}

const INK = color('ink');
/** Spread synchronous SkeletonUtils clones across frames so large hordes never hitch on arrival. */
const MAX_ANIMAL_CLONES_PER_FRAME = 1;
const MAX_VAT_BAKES_PER_FRAME = 1;
/** Cap simultaneous skinned InkAnimal draw calls; distant/excess monsters use GPU-instanced VAT batches. */
const MAX_ANIMALS_DRAWN = 10;
const SKINNED_DETAIL_DIST_SQ = 26 * 26;
const ANIMAL_DETAIL_DIST_SQ = 75 * 75;
const ANIMAL_SHADOW_DIST_SQ = 38 * 38;

/** Every monster of a group, drawn via skinned meshes up close and GPU-instanced VAT batches in hordes/distance. */
export class MonsterFigures {
  private readonly rigs = new Map<string, Rig>();
  private ink?: THREE.ShaderMaterial;
  private animalInk?: THREE.ShaderMaterial;
  private figures?: FigureRenderer;
  private readonly animals = new Map<InkAnimalKey, { instances: InkAnimal[]; used: number }>();
  private readonly vatBatches = new Map<InkAnimalKey, VatCrowdBatch>();
  private readonly phases = new Map<number,BeastMotion>();
  private readonly visibleActors = new Set<number>();
  private animalClones = 0;
  private vatBakes = 0;
  private animalsUsed = 0;

  constructor(
    private readonly parent: THREE.Object3D,
    private readonly material: THREE.Material,
  ) {}

  private rig(def: EnemyDef): Rig {
    let r = this.rigs.get(def.key);
    if (!r) {
      r = monsterRig(def);
      this.rigs.set(def.key, r);
    }
    return r;
  }

  begin(): void {
    this.visibleActors.clear();
    this.animalClones = 0;
    this.vatBakes = 0;
    this.animalsUsed = 0;
    for (const pool of this.animals.values()) pool.used = 0;
    for (const batch of this.vatBatches.values()) batch.begin();
    this.figures?.begin();
  }

  draw(def: EnemyDef, p: Pose, distanceSquared = 0): InkAnimal | undefined {
    const nativeModel = isInkAnimal(def.key);
    if (nativeModel) {
      const source = animalTemplate(def.key);
      if (source) {
        const cycle=bestiaryCycle(source);
        let motion:BeastMotion|undefined;
        if(cycle&&p.worldActor!==undefined&&!p.clipName){
          const id=p.worldActor;
          this.visibleActors.add(id);
          motion=this.phases.get(id);
          if(motion?.cycle!==cycle){
            motion=new BeastMotion(cycle,id);
            this.phases.set(id,motion);
          }
          motion.update(p);
        }
        const activeCombat = p.attack >= 0 || p.hurt > 0 || p.dying >= 0;
        const useSkinned =
          p.nativeOnly ||
          (this.animalsUsed < MAX_ANIMALS_DRAWN &&
            (distanceSquared <= SKINNED_DETAIL_DIST_SQ ||
              (activeCombat && distanceSquared <= ANIMAL_DETAIL_DIST_SQ)));
        if (useSkinned) {
          let pool = this.animals.get(def.key);
          if (!pool) {
            pool = { instances: [], used: 0 };
            this.animals.set(def.key, pool);
          }
          let animal = pool.instances[pool.used];
          if (!animal && this.animalClones < MAX_ANIMAL_CLONES_PER_FRAME) {
            this.animalClones++;
            animal = new InkAnimal(
              def.key,
              source,
              // A player's own body keeps the material its owner passed in.
              p.worldActor === undefined ? this.material : (this.animalInk ??= makeInkAnimalMaterial()),
              { inked: true },
            );
            pool.instances.push(animal);
            this.parent.add(animal.root);
          }
          if (animal) {
            pool.used++;
            this.animalsUsed++;
            animal.setShadow(!!cycle || distanceSquared <= ANIMAL_SHADOW_DIST_SQ);
            if (p.localEyes) animal.firstPersonAnchor();
            animal.pose(
              { ...p, nativeOnly: true, motion },
              (p.height ?? def.height) * (p.emergence ?? 1),
              undefined,
              distanceSquared,
            );
            return animal;
          }
        }
        if (!p.nativeOnly && (!useSkinned || cycle)) {
          // Distant or excess horde member: draw via single-draw-call GPU-instanced VAT batch.
          let batch = this.vatBatches.get(def.key);
          if (!batch && this.vatBakes < MAX_VAT_BAKES_PER_FRAME) {
            this.vatBakes++;
            const template = bakeVatTemplate(def.key, source);
            if (template) {
              batch = new VatCrowdBatch(this.parent, template);
              this.vatBatches.set(def.key, batch);
            }
          }
          if (batch) {
            const clipIndex: 0 | 1 | 2 = p.stride > 0.8 ? 2 : p.stride > 0.1 ? 1 : 0;
            const phase = clipIndex === 0 ? p.t / batch.template.clipDurations[0] : p.walk / (2 * Math.PI);
            batch.add(
              p.x,
              p.y,
              p.z,
              p.yaw,
              (p.height ?? def.height) * (p.emergence ?? 1),
              clipIndex,
              phase,
              p.flash ? 1 : 0,
              p.dying,
              motion,p.colors,
            );
            return;
          }
        }
      }
    }
    if (p.nativeOnly) return;
    const r = this.rig(def);
    const fit = r.fit * ((p.height ?? def.height) / def.height);
    if (!nativeModel) {
      pose(r, p, fit);
    } else {
      // Imported creatures use this static proxy outside the native model budget.
      r.root.position.set(p.x, p.y, p.z);
      r.root.rotation.set(0, p.yaw, 0);
      r.root.scale.setScalar(fit);
    }
    r.root.scale.multiplyScalar(p.emergence ?? 1);
    r.root.updateMatrixWorld(true);
    const a = p.colors[0] ?? INK;
    const b = p.colors[1] ?? a;
    this.ink ??= makeInkCreatureMaterial();
    this.figures ??= new FigureRenderer(this.parent, this.ink);
    this.figures.add(
      r.parts,
      (part) => {
        if (p.flash) return a;
        const paint = part.paint as Paint;
        if (
          p.washing &&
          paint === 'ink' &&
          part.node.matrixWorld.elements[13]! > p.y + (p.height ?? def.height) * (p.emergence ?? 1) ** 2
        )
          return color('slateTile');
        if (paint === 'ink') return INK;
        if (paint === 'a' || paint === 'eye' || paint === 'jewel') return a;
        if (paint === 'b' || paint === 'plume' || paint === 'fur') return b;
        return fixedPaint[paint];
      },
      p.flash ? undefined : surface,
    );
  }

  end(): void {
    for(const id of this.phases.keys())if(!this.visibleActors.has(id))this.phases.delete(id);
    for (const { instances, used } of this.animals.values())
      for (let i = used; i < instances.length; i++) instances[i]!.root.visible = false;
    for (const batch of this.vatBatches.values()) batch.end();
    this.figures?.end();
  }

  dispose(): void {
    for (const { instances } of this.animals.values()) for (const animal of instances) animal.dispose();
    for (const batch of this.vatBatches.values()) batch.dispose();
    this.vatBatches.clear();
    this.phases.clear();
    this.figures?.dispose();
    this.ink?.dispose();
    this.animalInk?.dispose();
  }
}

/** A monster's rig, fitted to its collision height. Exported for tests. */
export function monsterRig(def: EnemyDef): Rig {
  const r = def.attack.kind === 'spit' ? buildSpitter() : buildBrute(def.key);
  if (r.kind.type === 'brute' && !r.kind.paws) {
    // Static stand-ins skip posing, including the retract animation.
    r.kind.armL.scale.setScalar(r.kind.giant ? 0.88 : 0.001);
    r.kind.armR.scale.setScalar(r.kind.giant ? 0.88 : 0.001);
  }
  r.fit = def.height / rigTop(r.root, r.parts);
  return r;
}

/** Pose a rig and measure its top, for tests: how tall the drawing stands in this pose. */
export function posedTop(r: Rig, p: Pose): number {
  pose(r, p);
  const fit = r.fit;
  r.root.position.set(0, 0, 0);
  return rigTop(r.root, r.parts) * fit;
}

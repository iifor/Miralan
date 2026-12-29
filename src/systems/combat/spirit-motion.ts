import { AnimationClip, MathUtils, Object3D, Vector3, Quaternion, Euler, type AnimationAction, type AnimationMixer } from 'three';
import { CONTACT_PHASE } from '@/content/attack-motion';
import { Limb } from '@/systems/figures/duo-legs';
import type { Pose } from './monster-figure';

const { clamp, smoothstep, euclideanModulo } = MathUtils;
const moving = (key: string) => key === 'Walk' || key === 'Run';

// The hips, chest and all four chains, including hocks and pads, must be
// sampled together. The free layer carries the neck, face, ears and brushes.
const driven = /^(Root|Spine|Chest|Fore[LR]\w*|Hind[LR]\w*)\./;
const layers = new WeakMap<AnimationClip, [AnimationClip, AnimationClip]>();
function split(clip: AnimationClip) {
  let pair = layers.get(clip);
  if (!pair) {
    const part = (legs: boolean) => new AnimationClip(clip.name, clip.duration,
      clip.tracks.filter(track => driven.test(track.name) === legs));
    pair = [part(true), part(false)];
    layers.set(clip, pair);
  }
  return pair;
}

interface Layer {
  readonly legs: AnimationAction;
  readonly free: AnimationAction;
  weight: number;
  from: number;
  time: number;
}

function sample(action: AnimationAction, time: number, weight: number) {
  if (weight < 1e-6) {
    if (action.isScheduled()) action.stop();
    return;
  }
  if (!action.isScheduled()) action.reset().play();
  action.time = time;
  action.setEffectiveWeight(weight);
}

// The clips solve each leg in model space. During a crossfade the blended
// rotations can extend an elbow farther than either key, burying a paw.
// Re-solve only those two upper links, leaving the hock and pads level.
class PawSupport {
  private readonly legs: { chain: Limb; paw: Object3D; hock: Object3D; base: Quaternion; corrected: boolean }[] = [];
  private readonly point = new Vector3();
  private readonly q = new Quaternion();
  private readonly inv = new Quaternion();

  constructor(private readonly model: Object3D) {
    for (const prefix of ['ForeL','ForeR','HindL','HindR']) {
      const paw = model.getObjectByName(prefix+'Paw');
      const hock = paw?.parent, knee = hock?.parent, upper = knee?.parent;
      if(paw && hock && knee && upper) {
        this.legs.push({paw,hock,chain:new Limb(upper,knee,hock),base:new Quaternion(),corrected:false});
      }
    }
  }

  restore() {
    for (const leg of this.legs) {
      if (!leg.corrected) continue;
      leg.chain.restore();
      leg.hock.quaternion.copy(leg.base);
      leg.corrected=false;
    }
  }

  lift(floor: number) {
    const {model,point,q,inv} = this;
    model.updateWorldMatrix(true,false);
    if(model.matrixWorld.determinant()<1e-10) return;
    model.getWorldQuaternion(inv).invert();
    for (const leg of this.legs) {
      const {paw,hock,chain,base} = leg;
      const pad = model.worldToLocal(paw.getWorldPosition(point)).y;
      const slope = paw.getWorldQuaternion(q).premultiply(inv).x * 2;
      const lift = floor + .145 + Math.max(.281*slope,-.087*slope) - pad;
      if (lift < .0001) continue;
      leg.corrected=true;
      base.copy(hock.quaternion);
      hock.getWorldQuaternion(q);
      model.worldToLocal(hock.getWorldPosition(point)).y += lift;
      chain.align(model.localToWorld(point));
      hock.parent!.getWorldQuaternion(inv).invert();
      hock.quaternion.multiplyQuaternions(inv,q);
      model.getWorldQuaternion(inv).invert();
    }
  }
}

/** The two ink avatars can pounce from rest or cast on the move. Absolute
 * attack time never advances the gait. A reversal starts at the live mix. */
export class SpiritMotion {
  private readonly tracks = new Map<string, Layer>();
  private target = '';
  private age = 0;
  private phase = 0;
  private lastX = 0;
  private lastZ = 0;
  private walking = false;
  private strikeWeight = 0;
  private bodyWeight = 0;
  private readonly support: PawSupport;
  private readonly head?: Object3D;
  private readonly neck?: Object3D;
  private readonly socket = new Object3D();
  private readonly headRest = new Quaternion();
  private readonly neckRest = new Quaternion();
  private readonly aim = new Vector3();
  private readonly aimPoint = new Vector3();
  private readonly turn = new Euler(0,0,0,'YXZ');
  private readonly correction = new Quaternion();
  private steered = false;
  yaw = 0;
  airLift = 0;

  constructor(private readonly mixer: AnimationMixer, actions: ReadonlyMap<string, AnimationAction>) {
    const root = mixer.getRoot() as Object3D;
    this.support = new PawSupport(root);
    this.head = root.getObjectByName('Head');
    this.neck = root.getObjectByName('Neck');
    this.socket.name = 'InkMuzzle';
    this.socket.position.set(0, -.171, .875);
    this.head?.add(this.socket);
    mixer.stopAllAction();
    for (const [key, action] of actions) {
      const [legs, free] = split(action.getClip());
      this.tracks.set(key, { legs:mixer.clipAction(legs), free:mixer.clipAction(free), weight:0, from:0, time:0 });
    }
  }

  // The strike is already eased in the quadruped clip. Keep its authored
  // contact but avoid accelerating the entire pounce twice.
  private pounce(t: number, eased: number) {
    const u = clamp(t, 0, 1);
    const k = u < CONTACT_PHASE ? u / CONTACT_PHASE : (1-u)/(1-CONTACT_PHASE);
    const arc = u + (.46-CONTACT_PHASE)*k;
    return MathUtils.lerp(arc, eased, .23);
  }

  steer(p: Pose) {
    if(!this.head || !this.neck || !this.strikeWeight) return;
    const { head, neck, aim } = this;
    if(p.aimTarget) aim.copy(p.aimTarget);
    else {
      const pitch=p.aimPitch ?? 0;
      aim.set(-Math.sin(p.yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(p.yaw)*Math.cos(pitch))
        .multiplyScalar(45).add(head.getWorldPosition(this.aimPoint));
    }
    head.worldToLocal(aim);
    const strength = this.strikeWeight;
    const yaw = clamp(Math.atan2(aim.x,aim.z),-1.04,1.04)*strength;
    const pitch = clamp(-Math.atan2(aim.y,Math.hypot(aim.x,aim.z)), -.66, .588)*strength;
    this.headRest.copy(head.quaternion);
    this.neckRest.copy(neck.quaternion);
    head.quaternion.multiply(this.correction.setFromEuler(this.turn.set(.63*pitch,.56*yaw,0)));
    neck.quaternion.multiply(this.correction.setFromEuler(this.turn.set(.37*pitch,.44*yaw,0)));
    this.steered=true;
    p.releaseSocket?.(this.socket);
  }

  pose(p: Pose, clip: string, phase: number, dt: number, scale: number, fresh: boolean) {
    this.support.restore();
    if(this.steered) {
      this.head!.quaternion.copy(this.headRest);
      this.neck!.quaternion.copy(this.neckRest);
      this.steered=false;
    }
    const distance = Math.hypot(p.x - this.lastX, p.z - this.lastZ);
    const dx = p.x - this.lastX, dz = p.z - this.lastZ;
    this.lastX = p.x;
    this.lastZ = p.z;
    const speed = dt && !fresh && distance < 2 ? distance / dt : 0;
    const actual = speed > .06 && !p.clipName;
    const attack = !p.clipName && clip === 'Attack';
    const ground = !p.air && !p.flying && !p.swimming && !p.rest;
    const turn = ground && attack && p.groundSteps?.moving && !p.localEyes ? p.groundSteps.turn : 0;
    const desired = p.yaw + turn;
    const error = MathUtils.euclideanModulo(desired - this.yaw + Math.PI, 2*Math.PI) - Math.PI;
    this.yaw = fresh || p.clipName || p.localEyes || !p.groundSteps ? desired :
      this.yaw + clamp(error,-13*dt,13*dt);
    const backward = Math.sin(this.yaw) * dx + Math.cos(this.yaw) * dz > .1 * distance;
    let target = clip;
    if (!p.clipName && (moving(clip) || attack)) {
      const running = this.tracks.has('Run') && (actual ? speed > (this.walking ? 2.64 : 2.17) * scale : p.stride > 1.15);
      const travelling = p.stride > .1 || (ground && p.groundSteps?.moving);
      target = travelling ? (running ? 'Run' : 'Walk') : 'Idle';
      this.walking = target === 'Walk';
      if(!this.tracks.has(target)) target = clip;
    }
    if (this.target !== target || fresh || p.clipName) {
      this.age = fresh || p.clipName || !this.target ? 1 : 0;
      this.target = target;
      for (const part of this.tracks.values()) part.from = part.weight;
    }
    this.age += dt;
    const transition = p.swimming ? .22 : target === 'Hit' ? .072 : .14;
    const ease = smoothstep(this.age, 0, transition);
    let stride = 0;
    for (const [key, part] of this.tracks) {
      part.weight = part.from * (1 - ease) + (key === target ? ease : 0);
      if (moving(key)) stride += part.weight;
    }
    const run = this.tracks.get('Run');
    const walk = this.tracks.get('Walk');
    if (stride && !p.clipName && walk && run) {
      // Sole travel divided by stance fraction, in model space. Share one
      // phase while changing pace so the support paw never changes sides.
      const metres = Math.max(scale, .001) * (walk.weight * .566 / .593 + run.weight * .955 / .385) / stride;
      const natural = walk.weight / walk.legs.getClip().duration + run.weight / run.legs.getClip().duration;
      const delta = actual ? Math.min(distance / metres, dt * 3.4) * (backward ? -1 : 1) : dt * natural / stride;
      this.phase = euclideanModulo(this.phase + delta, 1);
    }
    const tail = fresh || p.clipName ? 0 : Math.max(0, this.strikeWeight - dt * 9);
    const strength = attack ? smoothstep(p.attack,0,.18)*(1-smoothstep(p.attack,.72,1)) : tail;
    const body = attack ? strength * (1 - stride) : Math.min(this.bodyWeight, strength);
    this.strikeWeight = strength;
    this.bodyWeight = body;
    this.airLift = 0;
    if (attack) phase = this.pounce(p.attack, phase);
    for (const [key, part] of this.tracks) {
      const strike = !p.clipName && key === 'Attack' && target !== 'Attack';
      const duration = part.legs.getClip().duration;
      if (key === clip && (p.clipName || !moving(key))) {
        part.time = (p.clipName ? euclideanModulo(phase, 1) : /^(Attack|Jump|Death|Hit)$/.test(key)
          ? clamp(phase, 0, .99999) : euclideanModulo(phase, 1)) * duration;
      } else if (moving(key)) part.time = this.phase * duration;
      else if (!/^(Attack|Jump|Death|Hit)$/.test(key)) part.time = p.t % duration;
      // Gameplay already places the collision body on the parabolic arc.
      // Subtract just the baked aerial offset, retaining compression and
      // touchdown. The animation browser still plays the full take.
      if (key === 'Jump' && !p.clipName && part.weight) {
        const u = part.time / duration;
        this.airLift = part.weight * .83*smoothstep(u,.16,.474)*(1-smoothstep(u,.474,.806));
      }
      sample(part.legs, part.time, strike ? body : part.weight * (1 - body));
      sample(part.free, part.time, strike ? strength : part.weight * (1 - strength));
    }
    this.mixer.update(0);
    if (!p.clipName && !p.swimming && (ease < 1 || (body>0 && body<1)))
      this.support.lift(this.airLift);
  }
}

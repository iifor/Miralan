import * as T from 'three';
import { CONTACT_PHASE, DRAW_PHASE, releasePhase } from '@/content/attack-motion';
import type { Look } from '@/content/characters';
import { heroClass, heroCombatKey, type HeroClass } from '@/content/player-model-roster';
import { makeInkMaterial } from '@/engine/render/ink-material';
import { BladeTassel } from './blade-tassel';
import { chordGeometry, heroGeometry, tasselGeometry } from './hero-gear-shape';
import type { PlayerPose } from './player-pose';

const { smoothstep } = T.MathUtils;
const hands = { swordsman: ['R'], assassin: ['R', 'L'], archer: ['L'], mage: ['R'] } as const;
const up = new T.Vector3(0, 1, 0);
// Bend and slight sideways convergence, fitted to the contact arc at
// each finger. The little finger starts farther back on the hand.
const knuckles = [
  [0.628, 1.004, 0.62, -0.008],
  [0.766, 1.085, 0.62, 0],
  [0.723, 0.857, 0.525, 0.014],
  [0.472, 0.254, 0.59, 0.021],
] as const;
const cache = new Map<HeroClass, { geometry: T.BufferGeometry; tassel?: T.BufferGeometry; users: number }>();

// Only the immutable ornament is shared. Hand transforms, fingers and the
// animated line between the phoenix's wings belong to one individual rig.
class Grip {
  private readonly fingers: { joint: T.Object3D; saved: T.Quaternion; curl: T.Quaternion }[] = [];
  private readonly rotation = new T.Quaternion();
  private readonly target = new T.Quaternion();
  private readonly axis = new T.Vector3();
  private readonly pose = new T.Euler();
  private readonly wrist = new T.Quaternion();
  private readonly forearm = new T.Quaternion();
  private readonly bend = new T.Quaternion();
  private readonly correction = new T.Quaternion();
  private readonly channel = new T.Vector3();
  private readonly elbow?: T.Object3D;
  private readonly upper?: T.Object3D;
  private readonly shoulder = new T.Quaternion();
  private readonly gripRest = new T.Quaternion();
  private readonly swivel = new T.Quaternion();
  private readonly reach = new T.Vector3();
  private applied = false;
  private readonly side: number;
  readonly mesh: T.Mesh;
  tassel?: BladeTassel;
  constructor(private readonly hand: T.Object3D, suffix: 'R' | 'L', palm: number,
    geometry: T.BufferGeometry, material: T.Material, skeleton?: T.Skeleton) {
    this.side = suffix === 'R' ? -1 : 1;
    this.elbow = hand.parent?.name === 'LowerArm_' + suffix ? hand.parent : undefined;
    this.upper = this.elbow?.parent?.name === 'UpperArm_'+suffix ? this.elbow.parent : undefined;
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'miralan-gear-' + suffix;
    this.mesh.position.set(this.side * 0.024 * palm, 0.945 * palm, -0.331 * palm);
    this.mesh.scale.setScalar(11.8 * palm);
    this.channel.set(this.side,.186,.193).normalize();
    const across = this.axis.crossVectors(this.channel,this.mesh.position).normalize();
    const forward = this.reach.crossVectors(across,this.channel).normalize();
    this.gripRest.setFromRotationMatrix(new T.Matrix4().makeBasis(across,this.channel,forward)).invert();
    this.mesh.visible = false;
    hand.add(this.mesh);
    const sign = -this.side;
    // Derive the local bind rotation once. The current clip may already
    // be making a fist when a weapon appears.
    const neutral = (joint: T.Object3D) => {
      const index = skeleton?.bones.indexOf(joint as T.Bone);
      const parent = skeleton?.bones.indexOf(joint.parent as T.Bone);
      if (!skeleton || index === undefined || index < 0 || parent === undefined || parent < 0)
        return joint.quaternion.clone();
      const bind = skeleton.boneInverses[index]!.clone().invert().premultiply(skeleton.boneInverses[parent]!);
      return new T.Quaternion().setFromRotationMatrix(bind.extractRotation(bind)).normalize();
    };
    for (const [n, name] of ['Index', 'Middle', 'Ring', 'Little', 'Thumb'].entries()) {
      for (let i = 0; i < 3; i++) {
        const joint = hand.getObjectByName(name + 'Finger' + (i + 1) + '_' + suffix);
        if (!joint) continue;
        const turn = name === 'Thumb'
          ? new T.Euler(0, sign * [-0.362, -0.645, -0.38][i]!, sign * [0.583, -0.051, 0][i]!)
          : new T.Euler(0, sign * knuckles[n]![3], sign * knuckles[n]![i]!);
        this.fingers.push({ joint, saved: new T.Quaternion(), curl: neutral(joint).multiply(new T.Quaternion().setFromEuler(turn)) });
      }
    }
  }

  reset(): void {
    if (!this.applied) return;
    this.applied = false;
    this.hand.quaternion.copy(this.wrist);
    this.elbow?.quaternion.copy(this.forearm);
    this.upper?.quaternion.copy(this.shoulder);
    for (const { joint, saved } of this.fingers) joint.quaternion.copy(saved);
    this.mesh.visible = false;
  }

  // A loaded hand hangs farther out than the bare hand in the donor
  // clip. Abduct only as far as needed to clear the hip and draped panels.
  // Returning to a drawn pose hands the whole arm back to the attack.
  private carry(id: HeroClass, root: T.Quaternion, weight: number, recovery:number) {
    const arm=this.upper;
    if (!arm) return;
    this.shoulder.copy(arm.quaternion);
    if (weight>=1 || !arm.parent) return;
    const v=this.hand.getWorldPosition(this.reach).sub(arm.getWorldPosition(this.axis));
    const axis=this.axis.set(this.side,0,0).applyQuaternion(root);
    const length=v.length();
    if (length<1e-6) return;
    const gap=(id==='mage'?.495:id==='archer'?.517:.483)+.192*recovery;
    const angle=Math.asin(gap)-Math.asin(T.MathUtils.clamp(v.dot(axis)/length,-1,1));
    if(angle<=0) return;
    const parent=arm.parent.getWorldQuaternion(this.rotation).invert();
    v.cross(axis).normalize().applyQuaternion(parent);
    if(v.lengthSq()>.5)
      arm.quaternion.premultiply(this.correction.setFromAxisAngle(v,Math.min(.58,angle)*(1-weight)));
  }

  apply(id: HeroClass, root: T.Quaternion, p: PlayerPose, phase: number, weight: number): void {
    this.applied = true;
    // When looking down, lead the low end of the bow past the shin as
    // it rises. Keep the catch and the entire release interval untouched.
    const draw=id==='archer' ? smoothstep(phase,0,.091)*(1-smoothstep(phase,.184,.287)) : 0;
    const recover=smoothstep(phase,CONTACT_PHASE,.56)*(1-smoothstep(phase,.66,.851));
    const point=p.aimTarget;
    const elevation=point ? Math.atan2(point.y-p.y-1.5,Math.hypot(point.x-p.x,point.z-p.z)) : p.pitch;
    const recovery=(id==='swordsman'||id==='archer')?smoothstep(-elevation,.19,.69)*(draw+recover):0;
    this.carry(id,root,weight*(1-recovery),recovery);
    this.wrist.copy(this.hand.quaternion);
    if (this.elbow) this.forearm.copy(this.elbow.quaternion);
    for (const { joint, saved, curl } of this.fingers) {
      saved.copy(joint.quaternion);
      joint.quaternion.copy(curl);
    }
    this.mesh.visible = true;
    const side = this.side, variant = p.prep?.variant ?? p.action?.variant;
    const gait = 0.064 * p.stride * Math.sin(p.walk) + 0.012 * Math.sin(p.t * 2.3);
    const sweep = smoothstep(phase, 0.21, 0.55) * 2 - 1;
    const pitch = T.MathUtils.clamp(elevation, -0.88, 0.92);
    let lift=0;
    if (this.elbow && p.stride>0) {
      const dir=this.hand.getWorldPosition(this.reach).sub(this.elbow.getWorldPosition(this.axis)).normalize();
      lift=(.54+.46*dir.y)*smoothstep(p.stride,.56,1.39);
    }
    const local = this.hand.getWorldQuaternion(this.rotation).invert().multiply(root);
    const q = this.mesh.quaternion;
    if (id === 'archer') {
      // In the aimed pose the rig already puts the wrist on the sight line.
      // Local X of that wrist points up and Y points along the view.
      q.copy(local).multiply(this.target.setFromEuler(this.pose.set(0.054, -1.326, -0.219 + gait*.679, 'YXZ')));
      this.target.set(Math.SQRT1_2, Math.SQRT1_2, 0, 0);
      const tilt=this.axis.copy(up).applyQuaternion(this.target);
      this.target.premultiply(this.swivel.setFromUnitVectors(tilt,this.channel));
      const low=smoothstep(-pitch,.23,.852);
      q.slerp(this.target, weight);
      this.align(id, weight);
      // Cant about the sight line on steep shots. The hand's forward
      // axis still passes through the target, but the lower limb of the
      // bow moves outside the shin while drawing and returning it.
      this.hand.rotateY(1.217*weight*low);
      return;
    }
    const aim = this.axis;
    if (id === 'mage') {
      aim.set(-0.124 + gait*.38, 1, 0.28 + gait);
      this.target.setFromUnitVectors(up, aim.normalize());
      aim.set(.247 + .127*smoothstep(pitch,.37,.8) + (variant==='heavy'?.312:0)*(1-smoothstep(phase,.31,.43)), 0.52 - 0.47 * sweep + Math.sin(pitch), 0.77 + sweep * 0.35);
    } else if (id === 'assassin') {
      aim.set(side * 0.5, -0.59 + side * gait + lift*1.26, 0.581);
      this.target.setFromUnitVectors(up, aim.normalize());
      if (side>0) aim.set(.11-.17*sweep,.842 + .19*pitch,1);
      else aim.set(sweep*.67-.36, .23 + pitch * .6, 1);
    } else {
      aim.set(-0.395, -0.432 + gait + lift*1.29, 0.78);
      this.target.setFromUnitVectors(up, aim.normalize());
      if (variant === 'heavy') {
        // A continuous arc avoids a fast flip through the centre of the sweep.
        const u = smoothstep(phase, 0.25, 0.51);
        aim.set(-Math.cos(Math.PI * u), 0.98 * (1 - u) ** 2 - 0.32 * u + pitch * 0.6,
          Math.sin(Math.PI * u) - 0.44 + 0.98 * u);
      } else {
        const arc = variant === 'follow' ? -sweep : sweep;
        const reach=variant==='follow' && arc>0 ? .65 : 1.16;
        aim.set(arc*reach, .16-.65*arc+pitch*.31, .91);
      }
    }
    q.setFromUnitVectors(up, aim.normalize()).slerp(this.target, 1 - weight).premultiply(local);
    if (id==='mage') {
      this.align(id,weight);
      return;
    }
    // The row of knuckles fixes two axes, leaving only the wrist roll.
    // Key that rotation through the anticipation, strike and recovery.
    // Deriving it from the animated wrist flips when the grip passes the
    // pole of the raised arm in a reverse cut.
    const roll = this.roll(id,phase,weight,variant,pitch);
    const grip = this.swivel.setFromAxisAngle(up,roll).multiply(this.gripRest);
    this.hand.quaternion.multiply(q).multiply(grip);
    q.copy(grip).invert();
  }

  private roll(id: 'swordsman'|'assassin',phase:number,weight:number,variant:string|undefined,pitch:number) {
    const cut=id==='swordsman';
    const high=cut && !variant ? smoothstep(pitch,.12,.72) : 0;
    const swing=smoothstep(phase,.22+.199*high,.48+.128*high);
    const left=this.side>0;
    let from, to;
    if(cut) {
      from=variant==='follow'?-1.4:variant==='heavy'?-1.74:-2.58;
      to=variant==='follow'?0.426:variant==='heavy'?1.065:0.125;
    } else if (left) {
      from=.721; to=1.466;
    } else {
      from=variant==='follow'?-2.514:1.195;
      to=variant==='follow'?.67:.91;
    }
    const idle=this.side*(cut?.59:.91);
    const lead=cut && variant==='follow'?smoothstep(phase,0,.122)*(1-smoothstep(phase,.5,.8)):weight;
    return idle*(1-lead)+lead*(from+(to-from)*swing);
  }

  private align(id: 'archer'|'mage', weight: number) {
    // Bring the handle through the curved row of knuckles, keeping its
    // world orientation. The forearm can share the lift when carrying a
    // staff, then yields the wrist position to the aimed clip at contact.
    const shaft = this.axis.copy(up).applyQuaternion(this.mesh.quaternion);
    const channel = this.channel;
    const turn = this.correction.setFromUnitVectors(channel, shaft);
    if (this.elbow) {
      const lift = smoothstep(-shaft.y, 0.06, 0.78);
      const amount = (id === 'mage' ? 0.82 : 0.62) * lift * (1 - weight);
      const twist = this.bend.identity().slerp(turn, amount);
      this.elbow.quaternion.multiply(this.wrist).multiply(twist).multiply(this.rotation.copy(this.wrist).invert());
      this.hand.quaternion.multiply(twist.invert());
    }
    this.hand.quaternion.multiply(turn);
    this.mesh.quaternion.premultiply(turn.invert());
  }
}

export function gearMaterial(): T.ShaderMaterial {
  const material = makeInkMaterial({ cloth: true });
  material.vertexColors = true;
  material.defines.HERO_GEAR = '';
  return material;
}

export class HeroGear {
  private readonly material: T.Material;
  private readonly frame = new T.Quaternion();
  private readonly grips: Grip[] = [];
  private readonly point = new T.Vector3();
  private chord?: [T.Mesh, T.Mesh];
  private readonly delta = new T.Vector3();
  private readonly palm: number;
  private readonly drawHand?: T.Object3D;
  private current?: HeroClass;

  constructor(private readonly model: T.Object3D, portrait = false) {
    this.material = portrait ? new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.21, roughness: 0.46 })
      : gearMaterial();
    this.drawHand = model.getObjectByName('Fist_R');
    this.palm = this.drawHand?.getObjectByName('IndexFinger1_R')?.position.y ?? 0;
  }

  private equip(id: HeroClass): void {
    this.clear();
    this.current = id;
    let entry = cache.get(id);
    if (!entry) {
      entry = { geometry: heroGeometry(id), users: 0 };
      if (id==='swordsman') entry.tassel=tasselGeometry();
      cache.set(id,entry);
    }
    entry.users++;
    let skeleton: T.Skeleton | undefined;
    this.model.traverse(m => { if (m instanceof T.SkinnedMesh) skeleton = m.skeleton; });
    for (const suffix of hands[id]) {
      const hand = this.model.getObjectByName('Fist_' + suffix);
      const palm = hand?.getObjectByName('IndexFinger1_' + suffix)?.position.y;
      if (!hand || !palm || palm < 0) continue;
      const grip = new Grip(hand, suffix, palm, entry.geometry, this.material, skeleton);
      if (id === 'assassin' && suffix === 'L') grip.mesh.scale.x *= -1;
      if (entry.tassel) grip.tassel=new BladeTassel(grip.mesh,entry.tassel,this.model.getObjectByName('Hips'));
      this.grips.push(grip);
      if (id === 'archer') {
        const thread = chordGeometry();
        this.chord = [new T.Mesh(thread, this.material), new T.Mesh(thread, this.material)];
        grip.mesh.add(...this.chord);
      }
    }
  }

  reset(): void {
    for (const grip of this.grips) grip.reset();
  }

  update(look: Look, p: PlayerPose): void {
    this.reset();
    if (p.held || p.dying >= 0 || p.swim || p.glide || p.flight?.blend || p.rest || p.rowing) return;
    const id = heroClass(look);
    if (this.current !== id) this.equip(id);
    const phase = p.hurt > 0 ? 0 : p.prep ? DRAW_PHASE * p.prep.fraction
      : p.action?.kind === 'attack' ? releasePhase(heroCombatKey(look), p.action.variant, p.action.t) : 0;
    const weight = smoothstep(phase, 0, (p.prep ?? p.action)?.variant === 'heavy' ? DRAW_PHASE : 0.23)
      * (1 - smoothstep(phase, 0.5, 0.8));
    (this.model.parent ?? this.model).getWorldQuaternion(this.frame);
    for (const grip of this.grips) {
      grip.apply(id, this.frame, p, phase, weight);
      grip.tassel?.pose(p.t);
    }
    if (this.chord) {
      const draw = weight * (1 - smoothstep(phase, CONTACT_PHASE, 0.48));
      const v = this.point.set(-0.17, 0, 0);
      if (draw > 0 && this.drawHand) {
        this.drawHand.localToWorld(v.set(-0.055, 0.99, -0.246).multiplyScalar(this.palm));
        this.grips[0]!.mesh.worldToLocal(v);
        v.x = T.MathUtils.lerp(-0.17, v.x, draw);
        v.y *= draw;
        v.z *= draw;
      }
      for (const [i, strand] of this.chord.entries()) {
        this.delta.set(-0.17, i ? -0.61 : 0.61, 0).sub(v);
        strand.position.copy(v);
        strand.scale.y = this.delta.length();
        strand.quaternion.setFromUnitVectors(up, this.delta.normalize());
      }
    }
  }

  private clear(): void {
    if (!this.current) return;
    this.reset();
    for (const grip of this.grips) grip.mesh.removeFromParent();
    this.grips.length = 0;
    this.chord?.[0].geometry.dispose();
    this.chord = undefined;
    const entry = cache.get(this.current)!;
    if (--entry.users === 0) {
      entry.geometry.dispose();
      entry.tassel?.dispose();
      cache.delete(this.current);
    }
    this.current = undefined;
  }

  dispose(): void {
    this.clear();
    this.material.dispose();
  }
}

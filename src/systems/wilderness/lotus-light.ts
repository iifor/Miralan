import * as THREE from 'three';
import type { GameContext } from '@/game/types';
import { makeBody, type PhysicsWorld } from '@/engine/physics/world';
import { NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import { PAPER_GLOW, type ColorKey } from '@/content/palette';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import { surfaceVelocity } from '@/world/wilderness/river-drift';
import { aimLotus, castAt, LotusDrift, type LotusCast } from '@/world/wilderness/lotus';
import { sculpt } from '../journey-carvings';

// Each petal is a folded sheet with a valley down the middle, a rolled tip and a
// lit reverse. The outer leaves lie low on the water and alternate with the cup.
function petals() {
  const { part, rod, build } = sculpt(PAPER_GLOW);
  for (let layer = 0; layer < 2; layer++) {
    const inner = layer === 1;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * (i + layer * 0.5)) / 4;
      const point = (r: number, y: number, w = 0) => [
        Math.sin(a) * r + Math.cos(a) * w,
        y,
        Math.cos(a) * r - Math.sin(a) * w,
      ];
      const bottom = point(0.078, 0.064);
      const fold = point(inner ? 0.194 : 0.325, inner ? 0.116 : 0.074);
      const rise = 0.017 * Math.sin(4.2 * i);
      const tip = point(inner ? 0.3 : 0.558, (inner ? 0.337 : 0.2) + rise);
      const triangle = (b: number[], c: number[], d: number[], color: ColorKey) => {
        const face = new THREE.BufferGeometry();
        face.setAttribute(
          'position',
          new THREE.Float32BufferAttribute([...b, ...c, ...d, ...b, ...d, ...c], 3),
        );
        face.computeVertexNormals();
        part(face, color, 0, 0, 0, true);
      };
      for (const side of [-1, 1]) {
        const foot = point(inner ? 0.149 : 0.227, inner ? 0.165 : 0.127, side * (inner ? 0.086 : 0.123));
        const curl = point(inner ? 0.209 : 0.361, inner ? 0.232 : 0.152, side * (inner ? 0.088 : 0.146));
        triangle(bottom, fold, foot, inner ? 'cream' : 'pink');
        triangle(foot, fold, curl, inner ? 'orange' : 'red');
        triangle(fold, tip, curl, inner ? 'pink' : side < 0 ? 'red' : 'pink');
      }
      rod(fold, tip, 0.006, inner ? 'cream' : 'yellow', true);
    }
  }
  return build();
}
function base() {
  const { part, build } = sculpt();
  part(new THREE.CylinderGeometry(0.255, 0.204, 0.084, 16), 'brown', 0, 0.018);
  part(new THREE.TorusGeometry(0.24, 0.017, 5, 16).rotateX(Math.PI / 2), 'yellow', 0, 0.059);
  part(new THREE.CylinderGeometry(0.103, 0.128, 0.14, 10), 'orange', 0, 0.133, 0, true);
  part(new THREE.CylinderGeometry(0.086, 0.092, 0.027, 10), 'yellow', 0, 0.204, 0, true);
  part(new THREE.CylinderGeometry(0.009, 0.012, 0.071, 6), 'ink', 0, 0.237);
  return build();
}
function flame() {
  const { part, build } = sculpt();
  const profile = [
    [0, 0],
    [0.039, 0.024],
    [0.053, 0.076],
    [0.041, 0.111],
    [0.019, 0.155],
    [0, 0.214],
  ];
  part(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      9,
    ),
    'orange',
    0,
    0,
    0,
    true,
  );
  part(new THREE.SphereGeometry(1, 10, 8).scale(0.054, 0.051, 0.054), 'cream', 0, 0.061, 0, true);
  return build();
}

class PaperLotus {
  cup: THREE.Mesh;
  petals: THREE.Mesh;
  fire: THREE.Mesh;
  constructor(root: THREE.Group, mat: THREE.Material) {
    this.cup = new THREE.Mesh(base(), mat);
    this.petals = new THREE.Mesh(petals(), mat);
    this.fire = new THREE.Mesh(flame(), mat);
    this.cup.name = '随水的荷灯';
    this.cup.add(this.petals, this.fire);
    this.cup.traverse((o) => o.layers.set(NO_SHADOW_LAYER));
    this.fire.position.y = 0.24;
    root.add(this.cup);
  }
  dispose() {
    this.cup.removeFromParent();
    for (const part of [this.cup, this.petals, this.fire]) part.geometry.dispose();
  }
}

const { smoothstep } = THREE.MathUtils;
const spare = new THREE.Vector3();
const last = new THREE.Vector3();
const dir = new THREE.Vector3();

/** One local light. The player can walk away, or put the paper away without
 * changing their route. No marker, currency or reward is sent to a shared world. */
export class LotusLight {
  private paper?: PaperLotus;
  private cast?: LotusCast;
  private time = 0;
  private drift?: LotusDrift;
  private nextRipple = 0;
  private body = makeBody(new THREE.Vector3(), 0.49, 0.52);
  private breeze = { x: 0, z: 0 };
  private glow = { x: 0, z: 0, strength: 0 };
  private preview = false;
  constructor(
    private ctx: GameContext,
    private root: THREE.Group,
    private material: THREE.Material,
    private physics: PhysicsWorld,
  ) {}
  get alight() {
    return this.glow.strength > 0 ? this.glow : undefined;
  }
  get out() {
    return !!this.cast || !!this.drift;
  }
  private wet = (x: number, z: number) => {
    this.body.pos.set(x, WATER_LEVEL - 0.024, z);
    if (this.physics.overlapsBody(this.body)) return false;
    const w = this.ctx.wilderness;
    // Test the whole flower on shorelines, including the tips of the petals.
    return (
      w.heightAt(x, z) < WATER_LEVEL - 0.16 &&
      w.heightAt(x + 0.54, z) < WATER_LEVEL - 0.06 &&
      w.heightAt(x - 0.54, z) < WATER_LEVEL - 0.06 &&
      w.heightAt(x, z + 0.54) < WATER_LEVEL - 0.06 &&
      w.heightAt(x, z - 0.54) < WATER_LEVEL - 0.06
    );
  };
  private clearArc(cast: LotusCast) {
    if (!this.wet(cast.end.x, cast.end.z)) return false;
    last.copy(this.ctx.player.eye);
    for (let i = 0; i <= 10; i++) {
      castAt(cast, i / 10, spare);
      dir.subVectors(spare, last);
      const d = dir.length();
      if (d > 0.001 && this.physics.raycast(last, dir.divideScalar(d), d)) return false;
      last.copy(spare);
    }
    return true;
  }

  aim(release: boolean) {
    const { player, renderer } = this.ctx;
    const cast = aimLotus(player.eye, player.yaw, renderer.camera.position, player.forward);
    if (!cast || !this.clearArc(cast)) {
      this.cancelPreview();
      return false;
    }
    if (!release) {
      this.preview = true;
      renderer.waterAim(cast.end.x, cast.end.z, true);
    } else {
      this.clear();
      this.cast = cast;
      this.time = 0;
      this.ctx.events.emit('journal:paper', { touch: 'fold' });
    }
    return true;
  }
  cancelPreview() {
    if (!this.preview) return;
    this.preview = false;
    this.ctx.renderer.waterAim();
  }
  clear() {
    this.cancelPreview();
    this.extinguish();
  }
  private extinguish() {
    if (!this.out) return;
    if (this.paper) this.paper.cup.visible = false;
    this.drift = undefined;
    this.cast = undefined;
    this.glow.strength = 0;
    this.ctx.renderer.waterLight(0, 0, 0);
  }
  update(dt: number) {
    if (!this.out) return;
    const { renderer, player, scenes } = this.ctx;
    if (scenes.active.root !== this.root) return this.clear();
    const { cup, petals, fire } = (this.paper ??= new PaperLotus(this.root, this.material));
    cup.visible = true;
    this.time += dt;
    if (this.cast) {
      const u = this.time / this.cast.duration;
      if (u < 1) {
        castAt(this.cast, u, cup.position);
        const size = 0.47 + 0.29 * u;
        cup.scale.setScalar(size);
        cup.rotation.set(0.12 * Math.sin(Math.PI * 2 * u), u * 1.6, 0.14 * Math.cos(Math.PI * u));
        petals.scale.set(0.49, 1.16, 0.49);
        fire.visible = false;
        return;
      }
      if (!this.wet(this.cast.end.x, this.cast.end.z)) return this.extinguish();
      this.drift = new LotusDrift(this.cast);
      this.cast = undefined;
      this.nextRipple = 1.85;
      renderer.ripple(this.drift.x, this.drift.z, false, 0.84);
      this.ctx.events.emit('water:touch', { at: { x: this.drift.x, y: WATER_LEVEL, z: this.drift.z } });
    }
    const f = this.drift!;
    if (
      f.age >= 70 ||
      Math.hypot(f.x - player.position.x, f.z - player.position.z) > 75 ||
      !this.wet(f.x, f.z)
    )
      return this.extinguish();
    const w = renderer.atmosphere.weather;
    this.breeze.x = w.windX * 0.019;
    this.breeze.z = w.windZ * 0.019;
    f.step(dt, surfaceVelocity(this.ctx.wilderness, f.x, f.z), this.breeze, this.wet);
    const a = f.age;
    const bloom = smoothstep(a, 0, 1.05),
      end = 1 - smoothstep(a, 66, 70);
    const shake = 0.022 * Math.sin(a * 2.34) + 0.035 * Math.sin(12 * a) * Math.exp(-a * 2.7);
    const flicker = 0.94 + 0.04 * Math.cos(13 * a) + 0.05 * Math.sin(7.3 * a);
    cup.position.set(f.x, WATER_LEVEL + 0.022 + shake, f.z);
    cup.scale.setScalar((0.76 + 0.24 * bloom) * end);
    cup.rotation.set(shake * 2.4, 1.6 + 0.19 * a + 0.1 * Math.sin(a * 1.2), 0.046 * Math.sin(2.55 * a));
    petals.scale.set(0.49 + 0.51 * bloom, 1.16 - 0.16 * bloom, 0.49 + 0.51 * bloom);
    fire.visible = true;
    fire.scale.set(1.07, flicker * bloom, 1.07);
    fire.rotation.z = 0.18 * Math.cos(a * 3.66);
    this.glow.x = f.x;
    this.glow.z = f.z;
    this.glow.strength = bloom * end;
    renderer.waterLight(f.x, f.z, flicker * this.glow.strength);
    if (a >= this.nextRipple) {
      this.nextRipple = a + 1.95;
      renderer.ripple(f.x, f.z, false, 0.27);
    }
  }
  dispose() {
    this.clear();
    this.paper?.dispose();
  }
}

import * as THREE from 'three';
import { makeInkMaterial, NO_SHADOW_LAYER } from '@/engine/render/ink-material';
import { hashAt, unit } from '@/world/math/hash';
import type { WildChunk } from '@/world/wilderness/chunk';
import { type Wilderness, WATER_LEVEL } from '@/world/wilderness/generator';
import { makeFishAtlas } from './fish-paint';
import { fishShape } from './fish-shape';
import { FISH_SPECIES, type FishKind, type FishSpecies } from '@/content/fish';
import type { Glow } from '@/world/wilderness/lotus';
import { fishSpeciesAt } from '@/world/wilderness/fish';

interface Shoal {
  x: number;
  z: number;
  phase: number;
  species: FishSpecies;
}

/** Reserve a submerged patch for each school, including room for tails at the edge of its orbit. */
export function shoalsInChunk(chunk: WildChunk, w: Wilderness): Shoal[] {
  if (!chunk.hasWater) return [];
  const shoals: Shoal[] = [];
  const { n, cell, x0, z0 } = chunk;
  for (let iz = 2; iz < n - 1; iz += 4)
    for (let ix = 2; ix < n - 1; ix += 4) {
      const x = x0 + ix * cell,
        z = z0 + iz * cell;
      if (w.heightAt(x, z) > WATER_LEVEL - 1) continue;
      let highest = -Infinity;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++)
          highest = Math.max(highest, w.heightAt(x + dx * cell, z + dz * cell));
      if (highest > WATER_LEVEL - 1) continue;
      if (shoals.some((s) => Math.hypot(s.x - x, s.z - z) < 30)) continue;
      shoals.push({
        x,
        z,
        phase: unit(hashAt(w.seed, 'fish', x, z)) * Math.PI * 2,
        species: fishSpeciesAt(w, x, z),
      });
    }
  return shoals;
}

const largestMember = 0.8 + 3 * 0.09;
const maxTailSwing = 0.105 + 0.014 * 4;
function schoolMotion(s: Shoal, cell: number, w: Wilderness, shape: THREE.Box3) {
  // Grow a rectangle of submerged terrain cells. Any path between two points inside it stays in water.
  let left = -cell,
    right = cell,
    back = -cell,
    front = cell;
  const wetLine = (horizontal: boolean, edge: number, lo: number, hi: number) => {
    for (let p = lo; p <= hi; p += cell)
      if (w.heightAt(s.x + (horizontal ? p : edge), s.z + (horizontal ? edge : p)) > WATER_LEVEL - 1)
        return false;
    return true;
  };
  for (let i = 0; i < 2; i++) {
    if (wetLine(false, left - cell, back, front)) left -= cell;
    if (wetLine(false, right + cell, back, front)) right += cell;
    if (wetLine(true, back - cell, left, right)) back -= cell;
    if (wetLine(true, front + cell, left, right)) front += cell;
  }
  // Conservative bed clearance for the whole orbit, sampled once when streaming in.
  let bed = -Infinity;
  for (let x = left; x <= right; x += cell)
    for (let z = back; z <= front; z += cell) bed = Math.max(bed, w.heightAt(s.x + x, s.z + z));
  // A turning tail sweeps sideways, even when the fish's centre stays in the channel.
  const reach =
    Math.hypot(
      Math.max(-shape.min.x, shape.max.x) * s.species.length,
      Math.max(-shape.min.z, shape.max.z) + maxTailSwing,
    ) * largestMember;
  const finLift = maxTailSwing * 0.15;
  return {
    ...s,
    left,
    right,
    back,
    front,
    clearance: reach + 0.04,
    floor: bed + Math.max(0.28, (finLift - shape.min.y) * largestMember + 0.04),
    ceiling: WATER_LEVEL - (shape.max.y + finLift) * largestMember - 0.04,
    alarm: false,
    light: 0,
    lightX: 0,
    lightZ: 0,
    nextBurst: 0,
    members: Array.from({ length: 4 }, (_, i) => ({
      x: 0,
      z: 0,
      retreatX: 0,
      retreatZ: 0,
      offsetX: 0,
      offsetZ: 0,
      yaw: 0,
      turning: 0,
      speed: 0,
      moving: false,
      depth: s.species.depth,
      beat: s.phase + i * 1.8,
      nextRipple: 0,
    })),
  };
}

// Members of a four-fish school can approach one another from opposite
// directions as the alarm wears off. Project their two body radii onto
// the line between them. A broadside pair can swim closer than two fish
// meeting head on. Apply the corrections before writing instance matrices.
function separate(s: ReturnType<typeof schoolMotion>) {
  const { members, species, clearance } = s;
  const x0 = s.left + clearance,
    x1 = s.right - clearance,
    z0 = s.back + clearance,
    z1 = s.front - clearance;
  const span = species.length;
  for (let pass = 0; pass < 3; pass++) {
    let clear = true;
    for (let k = 1; k < members.length; k++)
      for (let j = 0; j < k; j++) {
        const a = members[k]!,
          b = members[j]!;
        const dx = a.x - b.x,
          dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d > span * 1.39) continue;
        const x = d ? dx / d : 1,
          z = d ? dz / d : 0;
        const l = Math.abs(x * Math.cos(a.yaw) - z * Math.sin(a.yaw));
        const r = Math.abs(x * Math.cos(b.yaw) - z * Math.sin(b.yaw));
        const gap = span * (0.467 + 0.361 * (l + r));
        if (d > gap - 0.0001) continue;
        const push = 0.5 * (gap - d);
        a.x = THREE.MathUtils.clamp(a.x + push * x, x0, x1);
        a.z = THREE.MathUtils.clamp(a.z + push * z, z0, z1);
        b.x = THREE.MathUtils.clamp(b.x - push * x, x0, x1);
        b.z = THREE.MathUtils.clamp(b.z - push * z, z0, z1);
        clear = false;
      }
    if (clear) break;
  }
}

export class WildFish {
  private readonly shapes = FISH_SPECIES.map((s, i) => fishShape(s, i, FISH_SPECIES.length));
  private readonly paint = makeFishAtlas();
  private readonly material = makeInkMaterial({ fishPaint: this.paint, side: THREE.DoubleSide });
  private readonly batches = new Map<THREE.InstancedMesh, ReturnType<typeof schoolMotion>[]>();
  private readonly pose = new THREE.Object3D();
  private readonly stroke = new THREE.Color();

  constructor(
    private readonly root: THREE.Group,
    private readonly ripple: (x: number, z: number, t: number) => void,
  ) {}

  add(chunk: WildChunk, w: Wilderness): () => void {
    const shoals = shoalsInChunk(chunk, w);
    if (!shoals.length) return () => {};
    const meshes: THREE.InstancedMesh[] = [];
    const kinds = [...new Set(shoals.map((s) => s.species))];
    for (const species of kinds) {
      const selected = shoals.filter((s) => s.species === species);
      const shape = this.shapes[FISH_SPECIES.indexOf(species)]!;
      const mesh = new THREE.InstancedMesh(shape, this.material, selected.length * 4);
      mesh.name = `野外鱼群·${species.name}`;
      mesh.userData.species = species.key;
      mesh.position.set(chunk.x0, 0, chunk.z0);
      mesh.layers.set(NO_SHADOW_LAYER);
      mesh.visible = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3).setUsage(
        THREE.DynamicDrawUsage,
      );
      if (!shape.boundingBox) shape.computeBoundingBox();
      const schools = selected.map((s) => schoolMotion(s, chunk.cell, w, shape.boundingBox!));
      // Instance matrices move every frame. Bound the full swimming area once (local to chunk origin),
      // including the tail stroke, so turning the camera never clips a fleeing fish.
      const bounds = new THREE.Box3();
      for (const s of schools) {
        bounds.expandByPoint(
          new THREE.Vector3(s.x - chunk.x0 + s.left - 1.4, WATER_LEVEL - 1.4, s.z - chunk.z0 + s.back - 1.4),
        );
        bounds.expandByPoint(
          new THREE.Vector3(s.x - chunk.x0 + s.right + 1.4, WATER_LEVEL, s.z - chunk.z0 + s.front + 1.4),
        );
      }
      mesh.boundingBox = bounds;
      mesh.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      this.root.add(mesh);
      this.batches.set(mesh, schools);
      meshes.push(mesh);
    }
    return () => {
      for (const mesh of meshes) {
        if (!this.batches.delete(mesh)) continue;
        mesh.removeFromParent();
        mesh.dispose();
      }
    };
  }

  /** Use the actual shoal and its alarm state. A habitat roll alone is not a sighting. */
  sight(
    player: THREE.Vector3,
    yaw: number,
    reach: number,
    faceFish: boolean,
    skip?: readonly FishKind[],
    visible?: (x: number, z: number) => boolean,
  ) {
    let best;
    let score = Infinity;
    for (const [mesh, shoals] of this.batches) {
      if (faceFish && !mesh.visible) continue;
      for (const s of shoals) {
        if (skip?.includes(s.species.key)) continue;
        if (Math.abs(s.x - player.x) > reach + 16 || Math.abs(s.z - player.z) > reach + 16) continue;
        for (const f of s.members) {
          const x = s.x + f.x,
            z = s.z + f.z;
          const dx = x - player.x,
            dz = z - player.z;
          const d = Math.hypot(dx, dz, player.y - WATER_LEVEL);
          if (d > reach || (faceFish && -Math.sin(yaw) * dx - Math.cos(yaw) * dz < 0.8 * Math.hypot(dx, dz)))
            continue;
          const lit = !s.alarm && s.light > 0.42 && Math.hypot(f.x - s.lightX, f.z - s.lightZ) < 2.9;
          // Look at the fish the player chose to illuminate, not a nearer
          // member just outside its pool of light.
          const rank = d - (faceFish && lit ? reach : 0);
          if (rank >= score || (visible && !visible(x, z))) continue;
          best = { x, z, key: s.species.key, name: s.species.name, alarm: s.alarm, school: s, lit };
          score = rank;
        }
      }
    }
    return best;
  }

  update(t: number, player: THREE.Vector3, dt: number, hulls?: readonly THREE.Vector3[], lamp?: Glow): void {
    for (const [mesh, shoals] of this.batches) {
      const streamed = !mesh.visible;
      mesh.visible = shoals.some((s) => Math.hypot(s.x - player.x, s.z - player.z) < 75);
      if (!mesh.visible) continue;
      const ox = mesh.position.x;
      const oz = mesh.position.z;
      let i = 0;
      for (const s of shoals) {
        const species = s.species;
        const px = player.x - s.x,
          pz = player.z - s.z,
          py = player.y - (WATER_LEVEL - species.depth);
        let threatX = px,
          threatZ = pz;
        let nearest = Infinity;
        for (const f of s.members) nearest = Math.min(nearest, Math.hypot(px - f.x, py, pz - f.z));
        if (hulls)
          for (const hull of hulls) {
            const hx = hull.x - s.x,
              hz = hull.z - s.z;
            if (hx < s.left - 11 || hx > s.right + 11 || hz < s.back - 11 || hz > s.front + 11) continue;
            for (const f of s.members) {
              const distance = Math.hypot(hx - f.x, hz - f.z);
              if (distance < nearest) {
                nearest = distance;
                threatX = hx;
                threatZ = hz;
              }
            }
          }
        if (nearest > 9 && Math.hypot(px, py, pz) > 11) s.alarm = false;
        const burst = (!s.alarm && nearest < 5.5) || (s.alarm && nearest < 2.8 && t >= s.nextBurst);
        if (burst) {
          s.alarm = true;
          s.nextBurst = t + 1.4;
        }
        // A school only follows the light within its own continuous patch of
        // deep water. An intervening bank or a passing hull wins immediately.
        const lx = lamp ? lamp.x - s.x : 0,
          lz = lamp ? lamp.z - s.z : 0;
        const visible = lamp && !s.alarm && lx > s.left && lx < s.right && lz > s.back && lz < s.front;
        if (visible) {
          s.lightX = lx;
          s.lightZ = lz;
        }
        s.light = visible ? THREE.MathUtils.damp(s.light, lamp.strength, 1.35, dt) : 0;
        for (let k = 0; k < 4; k++) {
          const f = s.members[k]!;
          const a = t * 0.58 * species.pace + s.phase + k * (0.64 + 0.89 * s.light);
          const rx = 2.5 - k * 0.2 - 0.81 * s.light;
          const rz = 1.6 + k * 0.14 - 0.45 * s.light;
          if (burst) {
            const away =
              Math.hypot(f.x - threatX, f.z - threatZ) < 0.1 ? a : Math.atan2(f.z - threatZ, f.x - threatX);
            const heading = away + (k - 1.5) * 0.56;
            f.retreatX = THREE.MathUtils.clamp(f.x + 8 * Math.cos(heading), s.left + 1.2, s.right - 1.2);
            f.retreatZ = THREE.MathUtils.clamp(f.z + 8 * Math.sin(heading), s.back + 1.2, s.front - 1.2);
          }
          const rate = (s.alarm ? 1.7 : 0.72) * Math.sqrt(species.pace);
          f.offsetX = THREE.MathUtils.damp(
            f.offsetX,
            s.alarm ? f.retreatX : lx * s.light,
            rate + s.light,
            dt,
          );
          f.offsetZ = THREE.MathUtils.damp(
            f.offsetZ,
            s.alarm ? f.retreatZ : lz * s.light,
            rate + s.light,
            dt,
          );
          const orbit = 1 - 0.8 * (1 - s.light) * Math.min(1, Math.hypot(f.offsetX, f.offsetZ) / 2.5);
          const goalX = THREE.MathUtils.clamp(
            f.offsetX + orbit * rx * Math.cos(a),
            s.left + s.clearance,
            s.right - s.clearance,
          );
          const goalZ = THREE.MathUtils.clamp(
            f.offsetZ + orbit * rz * Math.sin(a),
            s.back + s.clearance,
            s.front - s.clearance,
          );
          const dx = goalX - f.x,
            dz = goalZ - f.z;
          const distance = Math.hypot(dx, dz);
          // Start on the tangent of the orbit, rather than all facing east.
          // A sudden alarm folds the body into the turn before accelerating.
          const fresh = !f.moving || streamed;
          if (fresh) {
            f.yaw = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a));
            f.turning = 0;
            f.moving = true;
          }
          const yaw = distance > 0.0001 ? Math.atan2(-dz, dx) : f.yaw;
          const angle = fresh ? 0 : Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw));
          const limit = s.alarm ? 8 : 5.7;
          const steer = THREE.MathUtils.clamp(angle * 14, -limit, limit);
          f.yaw += Math.sign(steer) * Math.min(Math.abs(steer) * dt, Math.abs(angle));
          f.turning = THREE.MathUtils.damp(f.turning, -steer / limit, 13, dt);
          const thrust = 1 - THREE.MathUtils.smoothstep(Math.abs(angle), 0.31, 1.711);
          const travel = Math.min(distance, dt * (s.alarm ? 6.2 : 3.4) * thrust);
          const fraction = fresh ? 1 : distance ? travel / distance : 0;
          f.x += dx * fraction;
          f.z += dz * fraction;
          f.depth = species.depth - 0.07 * Math.sin(a * 2 + k) + 0.1 * (1 - orbit) - s.light * 0.16;
          f.speed = THREE.MathUtils.damp(f.speed, Math.min(4, travel / Math.max(dt, 0.001)), 11, dt);
          f.beat = (f.beat + dt * (5.4 * species.pace + 2.1 * f.speed)) % (2 * Math.PI);
        }
        separate(s);
        for (let k = 0; k < s.members.length; k++) {
          const f = s.members[k]!;
          const { x, z } = f;
          const swing = (0.091 + 0.0175 * f.speed) * Math.min(1, 0.19 + species.length * 0.926);
          this.stroke.setRGB(swing * Math.sin(f.beat), swing * Math.cos(f.beat), f.turning);
          this.pose.position.set(
            s.x - ox + x,
            THREE.MathUtils.clamp(WATER_LEVEL - f.depth, s.floor, s.ceiling),
            s.z - oz + z,
          );
          this.pose.rotation.y = f.yaw;
          if (
            t >= f.nextRipple &&
            Math.hypot(px - x, py, pz - z) < 22 &&
            this.pose.position.y > WATER_LEVEL - 0.67
          ) {
            this.ripple(
              s.x + x - 0.4 * species.length * Math.cos(f.yaw),
              s.z + z + 0.4 * species.length * Math.sin(f.yaw),
              t,
            );
            f.nextRipple = t + (s.alarm ? 0.67 : 1.25) / species.pace + 0.13 * k;
          }
          const size = 0.8 + k * 0.09;
          this.pose.scale.set(size * species.length, size, size);
          this.pose.updateMatrix();
          mesh.setColorAt(i, this.stroke);
          mesh.setMatrixAt(i++, this.pose.matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.batches.keys()) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.batches.clear();
    for (const shape of this.shapes) shape.dispose();
    this.material.dispose();
    this.paint.dispose();
  }
}

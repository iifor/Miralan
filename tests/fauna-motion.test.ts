import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { InkAnimal, animalModelUrl, type InkAnimalKey } from '@/systems/combat/ink-animal';

const species = [
  'rabbit',
  'bird',
  'boar',
  'chick',
  'cat',
  'bee',
  'frog',
  'dog',
  'crab',
  'bat',
  'panda',
  'mushroom',
  'penguin',
  'berrybird',
  'springSpirit',
  'ridgeDragon',
  'fieldMouse',
  'grassSnake',
  'oreSpirit',
  'elderSpirit',
  'silkSpider',
  'ruinGhost',
] as const;
type Key = Extract<InkAnimalKey, `fauna/${string}`>;
async function load(key: Key) {
  const url = animalModelUrl(key);
  return sharedGltfLoader.parseAsync(
    Uint8Array.from(readFileSync('public/' + url.slice(url.indexOf('models/')))).buffer,
    '',
  );
}
const idle = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  walk: 0,
  stride: 0,
  air: false,
  attack: -1,
  hurt: 0,
  dying: -1,
  t: 0,
  colors: [],
};
function coat(actor: InkAnimal) {
  const mesh = actor.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
  return mesh;
}

it.each(species)('loads the authored %s rig, finish and animation through the world path', async (key) => {
  const id = `fauna/${key}` as const;
  const gltf = await load(id);
  const material = new THREE.ShaderMaterial();
  const actor = new InkAnimal(id, gltf, material);
  try {
    const mesh = coat(actor);
    const geometry = mesh.geometry;
    expect(geometry.getAttribute('aPane')).toBe(geometry.getAttribute('_hide'));
    expect(geometry.getAttribute('aPropAlbedo').count).toBe(geometry.getAttribute('position').count);
    expect((mesh.material as THREE.ShaderMaterial).defines).toHaveProperty('WILD_HIDE');
    expect(mesh.skeleton.bones[0]?.userData.fauna).toBe(true);
    expect(gltf.animations.some((a) => a.name.endsWith('|Idle'))).toBe(true);
    for (const clip of gltf.animations) {
      expect(clip.validate()).toBe(true);
      expect(clip.duration).toBeGreaterThan(0);
    }
    for (const t of [0.034, 0.277, 0.786]) {
      actor.pose({ ...idle, t }, 0.74);
      actor.root.updateMatrixWorld(true);
      mesh.skeleton.update();
      expect(mesh.skeleton.boneMatrices.every(Number.isFinite)).toBe(true);
    }
  } finally {
    actor.dispose();
    material.dispose();
  }
});

it('shares the surface without sharing the eyes or moving the resting cat', async () => {
  const key = 'fauna/cat';
  const gltf = await load(key);
  const mat = new THREE.ShaderMaterial();
  const a = new InkAnimal(key, gltf, mat),
    b = new InkAnimal(key, gltf, mat);
  try {
    expect(coat(a).geometry).toBe(coat(b).geometry);
    expect(coat(a).material).toBe(coat(b).material);
    expect(coat(a).skeleton).not.toBe(coat(b).skeleton);
    a.pose({ ...idle, t: 0.54 }, 0.42);
    b.pose({ ...idle, t: 0.54 }, 0.42);
    const left = a.root.getObjectByName('Head')!,
      right = b.root.getObjectByName('Head')!;
    const before = right.quaternion.clone();
    for (let i = 0; i < 48; i++) a.pose({ ...idle, t: 0.54, glance: 0.49 }, 0.42);
    expect(right.quaternion.toArray()).toEqual(before.toArray());
    before.normalize();
    expect(before.angleTo(left.quaternion.clone().normalize())).toBeCloseTo(0.49, 5);
    a.pose({ ...idle, t: 0.54 }, 0.42);
    expect(before.angleTo(left.quaternion.clone().normalize())).toBeLessThan(0.00001);
  } finally {
    a.dispose();
    b.dispose();
    mat.dispose();
  }
});

it('holds during the gathering crouch, arcs once, then lands before the next turn', async () => {
  const key = 'fauna/frog';
  const mat = new THREE.MeshBasicMaterial(),
    a = new InkAnimal(key, await load(key), mat);
  const pelvis = a.root.getObjectByName('Body')!;
  const p = new THREE.Vector3(),
    last = new THREE.Vector3();
  let worst = 0,
    apex = 0,
    takeoff = 0,
    where = 0;
  try {
    expect(a.hopProgress(0)).toBe(0);
    expect(a.hopProgress(0.06)).toBe(0);
    expect(a.hopProgress(0.95)).toBe(1);
    expect(a.hopProgress(1)).toBe(1);
    a.pose(idle, 0.25);
    for (let i = 0; i <= 144; i++) {
      const u = i / 144;
      const z = 1.05 * a.hopProgress(u);
      a.pose({ ...idle, z, air: i > 0 && i < 144, t: u * a.hopDuration, walk: u * Math.PI * 2 }, 0.25);
      pelvis.getWorldPosition(p);
      if (i === 0) takeoff = p.y;
      if (p.y > apex) {
        apex = p.y;
        where = u;
      }
      if (i > 0) {
        worst = Math.max(worst, p.distanceTo(last));
        expect(p.z).toBeGreaterThanOrEqual(last.z - 0.0001);
      }
      last.copy(p);
    }
    expect(worst).toBeLessThan(0.018);
    expect(apex - takeoff).toBeGreaterThan(0.244);
    expect(Math.abs(where - 0.5)).toBeLessThan(0.063);
    expect(Math.abs(p.y - takeoff)).toBeLessThan(0.005);
  } finally {
    a.dispose();
    mat.dispose();
  }
});

it.each([false, true])(
  'propagates a 180° bend along the snake on sloping ground, moving = %s',
  async (moving) => {
    const key = 'fauna/grassSnake';
    const mat = new THREE.MeshBasicMaterial(),
      a = new InkAnimal(key, await load(key), mat);
    const spine = Array.from({ length: 45 }, (_, i) => a.root.getObjectByName('Spine' + i)!);
    const points = spine.map(() => new THREE.Vector3());
    const terrain = { heightAt: (x: number, z: number) => 0.15 * x + 0.01 * Math.sin(z * 3) };
    let x = 0,
      z = 0,
      minSpace = Infinity,
      maxRise = 0;
    try {
      for (let i = 0; i <= 371; i++) {
        const yaw = Math.PI * THREE.MathUtils.clamp((i - 70) / 141, 0, 1);
        const stride = (!moving && i > 70 && i < 211) || i > 346 ? 0 : 1.45;
        x += (Math.sin(yaw) * stride) / 120;
        z += (Math.cos(yaw) * stride) / 120;
        a.pose({ ...idle, x, y: terrain.heightAt(x, z), z, yaw, t: i / 120, stride, terrain }, 0.28);
        a.root.updateMatrixWorld(true);
        for (let j = 0; j < spine.length; j++) {
          const p = points[j]!.setFromMatrixPosition(spine[j]!.matrixWorld);
          if (j > 12 && j < 28)
            maxRise = Math.max(maxRise, Math.abs(p.y - terrain.heightAt(p.x, p.z) - 0.034));
          for (let k = 0; k <= j - 5; k++) minSpace = Math.min(minSpace, p.distanceTo(points[k]!));
        }
      }
      expect(maxRise).toBeLessThan(0.012);
      expect(minSpace).toBeGreaterThan(0.16);
    } finally {
      a.dispose();
      mat.dispose();
    }
  },
);

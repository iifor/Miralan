import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { beforeAll, expect, it } from 'vitest';
import { ResidentFigure } from '@/systems/figures/kaykit-villager';
import { RESIDENT_MODELS, isKayKit, residentMotions, withVillageMotions } from '@/systems/figures/resident-models';

async function load(key: string, folder = 'quaternius') {
  const bytes = await readFile(new URL(`../public/models/${folder}/${key}.glb`, import.meta.url));
  return sharedGltfLoader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
}
let donor: Awaited<ReturnType<typeof load>>;
beforeAll(async () => {
  donor = await load('animated/BaseCharacter');
});

it.each(RESIDENT_MODELS)(
  '%s keeps animated vertices inside its culling bounds',
  async (key) => {
    let source = await load(key, isKayKit(key) ? 'kaykit' : 'quaternius');
    if (!isKayKit(key)) source.scene.userData.residentRig = key;
    if (key.startsWith('animated/')) {
      // Install the same ground-contact node as the loader before sampling a
      // fall. Keep the complete donor library in addition to the native clips.
      source = withVillageMotions(source, donor);
      const installed = new Set(source.animations.map((clip) => clip.name));
      source.animations.push(...donor.animations.filter((clip) => !installed.has(clip.name)));
    }
    const actor = new ResidentFigure(source, 0, residentMotions(key));
    actor.root.position.set(170, 12, -90);
    actor.root.rotation.y = 1.2;
    const meshes: THREE.SkinnedMesh[] = [];
    actor.model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) meshes.push(o);
    });
    const point = new THREE.Vector3();
    let outside = 0;
    try {
      for (const clip of source.animations) {
        actor.mixer.stopAllAction();
        actor.mixer.clipAction(clip).reset().play();
        for (let sample = 0; sample <= 8; sample++) {
          actor.mixer.setTime((clip.duration * sample) / 8);
          actor.root.updateMatrixWorld(true);
          for (const mesh of meshes) {
            expect(mesh.frustumCulled).toBe(true);
            const sphere = mesh.boundingSphere!;
            for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
              mesh.getVertexPosition(i, point);
              outside = Math.max(outside, point.distanceTo(sphere.center) - sphere.radius);
            }
          }
        }
      }
      expect(outside).toBeLessThanOrEqual(1e-5);
    } finally {
      actor.dispose();
    }
  },
  30000,
);

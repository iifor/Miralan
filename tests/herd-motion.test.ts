import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { it, expect } from 'vitest';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { InkAnimal } from '@/systems/combat/ink-animal';

type Species = 'Fox' | 'Cow' | 'Donkey' | 'Horse';
const subjects: [Species, number][] = [
  ['Fox', 0.53],
  ['Cow', 1.45],
  ['Donkey', 1.42],
  ['Horse', 1.83],
];
const load = async (key: Species) =>
  sharedGltfLoader.parseAsync(
    Uint8Array.from(readFileSync('public/models/countryside/' + key + '.glb')).buffer,
    '',
  );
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
  t: 7,
  colors: [],
};

it.each(subjects)(
  'keeps every planted %s foot stationary in world space during a stride and pivot',
  async (key, height) => {
    const gltf = await load(key);
    const material = new THREE.MeshBasicMaterial();
    const feet = ['Hand1', 'Hand-1', 'Foot1', 'Foot-1'];
    const p = new THREE.Vector3(),
      heel = new THREE.Vector3();
    try {
      for (const [speed, angular] of [
        [0.55, 0],
        [key === 'Fox' ? 3.8 : 3.1, 0],
        [0, 1.19],
        [0, -1.19],
      ] as const) {
        const animal = new InkAnimal(key, gltf, material);
        try {
          const poses = feet.map((k) => ({
            joint: animal.root.getObjectByName(k)!,
            prior: new THREE.Vector3(),
            contact: false,
            count: 0,
          }));
          const dt = 1 / 120;
          let slip = 0;
          for (let i = 0; i <= 330; i++) {
            const t = i * dt;
            animal.pose(
              { ...idle, t: 7 + t, z: t * speed, stride: speed, turnSpeed: angular, yaw: angular * t },
              height,
            );
            animal.root.updateMatrixWorld(true);
            for (const f of poses) {
              // Test a flat foot. The ankle alone passes its nominal support
              // height before the toe finishes rolling down on approach.
              const support = key === 'Fox' ? 0.065 : key === 'Horse' ? 0.078 : key === 'Cow' ? 0.067 : 0.073;
              p.set(0, -support, 0.064).applyMatrix4(f.joint.matrixWorld);
              heel.set(0, -support, -0.032).applyMatrix4(f.joint.matrixWorld);
              const touching = Math.max(Math.abs(p.y), Math.abs(heel.y)) < 0.00055;
              if (touching && f.contact) {
                slip = Math.max(slip, p.distanceTo(f.prior));
                f.count++;
              }
              f.prior.copy(p);
              f.contact = touching;
            }
          }
          expect(Math.min(...poses.map((k) => k.count))).toBeGreaterThan(18);
          expect(
            slip,
            'metres of drift in a 1/120s step at ' + speed + ' m/s and ' + angular + ' rad/s',
          ).toBeLessThan(0.0025);
        } finally {
          animal.dispose();
        }
      }
    } finally {
      material.dispose();
    }
  },
);

it.each(subjects.slice(1))(
  'lets %s lift its head before releasing the feeding constraint',
  async (key, height) => {
    const gltf = await load(key),
      material = new THREE.MeshBasicMaterial();
    const animal = new InkAnimal(key, gltf, material);
    const head = animal.root.getObjectByName('Head')!;
    const before = new THREE.Vector3(),
      after = new THREE.Vector3();
    try {
      for (let i = 0; i < 77; i++) animal.pose({ ...idle, t: 3.202 + i / 60 }, height, 0.45);
      head.getWorldPosition(before);
      animal.pose({ ...idle, stride: 0.55, t: 3.202 + 77 / 60 }, height);
      head.getWorldPosition(after);
      expect(after.y - before.y).toBeGreaterThan(-0.004);
      expect(after.distanceTo(before)).toBeLessThan(0.009);
      for (let i = 78; i <= 112; i++) animal.pose({ ...idle, stride: 0.55, t: 3.202 + i / 60 }, height);
      expect(head.getWorldPosition(after).y).toBeGreaterThan(before.y + 0.118);
    } finally {
      animal.dispose();
      material.dispose();
    }
  },
);

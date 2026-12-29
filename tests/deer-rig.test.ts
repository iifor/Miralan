import * as THREE from 'three';
import { expect, it } from 'vitest';
import { deerSkin } from '@/systems/wilderness/deer-mesh';
import { deerCycleRate, makeDeer, poseDeer } from '@/systems/wilderness/deer-rig';
import { PASTERN, CANNON, SOLE } from '@/systems/wilderness/deer-bind';

it.each([0.6, 3.62, 10])('keeps the front and hind hoof tracks separate at %s metres per second', (speed) => {
  const skin = deerSkin(true),
    material = new THREE.MeshBasicMaterial();
  const a = makeDeer(skin, material),
    p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    m = new THREE.Matrix4();
  const step = deerCycleRate(speed),
    dt = 1 / 180;
  const last = Array.from({ length: 4 }, () => new THREE.Vector3(0, 1, 0));
  let maxError = 0,
    minSeparation = Infinity,
    slip = 0,
    contacts = 0;
  try {
    for (let frame = 0; frame < Math.ceil((2 * Math.PI) / (dt * step)); frame++) {
      const t = frame * dt;
      poseDeer(a, t, step * t, speed, 0);
      a.root.updateMatrixWorld(true);
      for (let i = 0; i < 4; i++) {
        a.lower.getMatrixAt(i, m);
        const toe = p.set(0, -SOLE, 0).applyMatrix4(m);
        const prior = last[i]!;
        if (prior.y < 1e-7 && toe.y < 1e-7) {
          contacts++;
          slip = Math.max(slip, Math.abs(toe.z - prior.z + speed * dt));
        }
        prior.copy(toe);
        if (i > 1) minSeparation = Math.min(minSeparation, toe.distanceTo(last[i - 2]!));
        // The end of the cannon must coincide with the instanced ankle even in flight.
        const ankle = p.set(0, PASTERN - SOLE, 0).applyMatrix4(m);
        const distal = q.set(0, -CANNON[i < 2 ? 0 : 1], 0).applyMatrix4(a.limbs[i]!.cannon.matrixWorld);
        maxError = Math.max(maxError, ankle.distanceTo(distal));
      }
    }
    expect(maxError).toBeLessThan(0.00001);
    expect(minSeparation).toBeGreaterThan(0.12);
    if (speed !== 3.62) {
      expect(contacts).toBeGreaterThan(12);
      expect(slip).toBeLessThan(0.00001);
    }
  } finally {
    a.body.skeleton.dispose();
    a.lower.dispose();
    skin.skin.dispose();
    skin.lower.dispose();
    material.dispose();
  }
});

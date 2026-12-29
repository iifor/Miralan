import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PhysicsWorld, makeBody } from '@/engine/physics/world';
import { buildCity } from '@/systems/city/build-city';
import { TUNING } from '@/content/tuning';
import { bridgeEntry, bridgeLanding, outsideGate } from '@/world/city/bridge';
import { generateCity } from '@/world/city/layout';
import { layoutCache } from '@/world/net/patch-context';
import { createWilderness } from '@/world/wilderness/generator';

it('faces every paving triangle around the well upwards at both levels of detail', () => {
  const city = generateCity('well', 4321, 1);
  const tile = buildCity(city, { addBox() {} })[0]!;
  for (const builder of [tile.far, tile.full]) {
    const g = builder.build(city.square),
      pos = g.getAttribute('position'),
      index = g.index!;
    const pts = [new Vector3(), new Vector3(), new Vector3()] as const;
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      for (let j = 0; j < 3; j++) pts[j]!.fromBufferAttribute(pos, index.getX(i + j));
      if (!pts.every((p) => Math.abs(p.y - 0.13) < 1e-4 && Math.hypot(p.x, p.z) < city.square.r + 0.001))
        continue;
      const [a, b, c] = pts;
      const normal = b.sub(a).cross(c.sub(a));
      expect(normal.y).toBeGreaterThanOrEqual(-1e-7);
      area += normal.y / 2;
    }
    expect(area).toBeGreaterThan(Math.PI * city.square.r ** 2 * 0.98);
    g.dispose();
  }
});

it('can walk to the west gate of Wuyuan and back without jumping the bridge lip', () => {
  const wild = createWilderness(84231, [], 11, 4_000_000);
  const layout = layoutCache(wild)('c-1133_-890')!;
  const physics = new PhysicsWorld(8);
  physics.ground = wild.heightAt;
  buildCity(layout, physics, false, wild.heightAt);
  const z = -113726,
    east = -145353,
    west = -145386;
  const near = outsideGate(layout, { x: east, z }, wild.heightAt, () => true);
  expect(near.x).toBeLessThan(-145376);
  expect(near.z).toBeCloseTo(z);
  expect(wild.townAt(near.x, near.z)).toBeNull();
  const alternate = outsideGate(layout, { x: east, z }, wild.heightAt, (x) => x > east);
  expect(alternate.x).toBeGreaterThan(east);
  expect(bridgeLanding(layout, 1, wild.heightAt)?.x).toBeLessThan(-145376);
  expect(bridgeEntry(layout, 1, wild.heightAt, { x: -145376, z: z + 10 })?.x).toBeLessThan(-145376);
  expect(bridgeEntry(layout, 1, wild.heightAt, { x: -145377, z })).toBeUndefined();
  const { halfWidth, height, stepHeight } = TUNING.player;
  for (const hz of [30, 60, 120]) {
    const body = makeBody(new Vector3(east, physics.ground(east, z), z), halfWidth, height, stepHeight);
    body.onGround = true;
    const dt = 1 / hz;
    for (const dir of [-1, 1]) {
      const start = body.pos.x;
      const speed = 5.5 * dir;
      for (let i = 0; i < 6 * hz; i++) {
        body.vel.set(speed, -0.32, 0);
        physics.moveBody(body, dt);
      }
      expect(body.pos.x).toBeCloseTo(start + speed * 6, 2);
      expect(body.pos.x).toBeCloseTo(dir < 0 ? west : east, 2);
      expect(body.pos.z).toBeCloseTo(z, 2);
    }
  }
});

it('retreats past the patrol that ambushed the previous arrival outside Qingyuan', () => {
  const wild = createWilderness(84392, [], 11, 4_000_000);
  const town = layoutCache(wild)('c-199_1875')!;
  const patrol = { x: -25294, z: 239978 };
  const open = (x: number, _y: number, z: number) => !wild.townAt(x, z);
  const clear = (p: { x: number; z: number }) => Math.hypot(p.x - patrol.x, p.z - patrol.z) >= 44;
  const before = outsideGate(town, patrol, wild.heightAt, open);
  expect(clear(before)).toBe(false);
  const after = outsideGate(town, patrol, wild.heightAt, open, clear);
  expect(clear(after)).toBe(true);
  expect(wild.townAt(after.x, after.z)).toBeNull();
  expect(outsideGate(town, patrol, wild.heightAt, open, () => false)).toEqual(before);
});

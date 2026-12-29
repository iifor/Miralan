import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PhysicsWorld } from '@/engine/physics/world';
import { fishScale, inSight, intermediate, meetAtCorner } from '@/systems/guiding-fish';

const eye = new Vector3(0, 1.5, 0);
const camera = new Vector3(-3.5, 2.5, 0);
const end = { x: 6, z: 2 };

it('keeps the fish at a short turn beside the well until the real end of the trip', () => {
  const short = { x: 0.61, z: -0.55 };
  expect(intermediate(eye, short, end)).toBe(true);
  const d = Math.hypot(short.x, short.z);
  expect(fishScale(d, true)).toBeGreaterThan(0.75);
  expect(fishScale(d, false)).toBe(0);
  expect(intermediate(eye, end, end)).toBe(false);
  expect(intermediate(eye, { x: 5, z: 1.93 }, end)).toBe(false);
  expect(intermediate(eye, short, { x: 1.8, z: 0.18 })).toBe(false);
  expect(fishScale(0, true)).toBe(0);
});
it('waits on the walker’s side of a house when only the chase camera sees the obstruction', () => {
  const world = new PhysicsWorld();
  world.addBox('house', { x: -2, y: 0, z: 0.85 }, { x: -0.6, y: 5, z: 5.2 });
  const q = new Vector3(0, 1.17, 4);
  expect(inSight(world, eye, q)).toBe(true);
  expect(inSight(world, camera, q)).toBe(false);
  expect(meetAtCorner(world, eye, camera, q)).toBe(true);
  expect(q.z).toBeGreaterThan(0.3);
  expect(q.y).toBeGreaterThan(eye.y);
  expect(inSight(world, eye, q)).toBe(true);
  expect(inSight(world, camera, q)).toBe(true);
});
it('does not cut through a tree and gives way under a very low awning', () => {
  const world = new PhysicsWorld();
  world.addBox('post', { x: -0.35, y: 0, z: 1.34 }, { x: 0.32, y: 3, z: 1.82 });
  const q = new Vector3(0, 1.15, 4);
  expect(meetAtCorner(world, eye, undefined, q)).toBe(true);
  expect(q.z).toBeLessThan(1.34);
  expect(q.y).toBeGreaterThan(eye.y);
  world.addBox('awning', { x: -2, y: 1.79, z: -0.3 }, { x: 1.4, y: 4.8, z: 1.4 });
  expect(meetAtCorner(world, eye, camera, q)).toBe(false);
});
it('leaves the open street pose alone and drops stale camera positions on a ferry crossing', () => {
  const world = new PhysicsWorld();
  const q = new Vector3(3.3, 1.09, 1);
  const before = q.clone();
  expect(meetAtCorner(world, eye, camera, q)).toBe(true);
  expect(q).toEqual(before);
  world.addBox('old-town', { x: -18, y: 0, z: -10 }, { x: -12, y: 7, z: 10 });
  expect(meetAtCorner(world, eye, new Vector3(-30, 2, 1), q)).toBe(true);
  expect(q).toEqual(before);
});

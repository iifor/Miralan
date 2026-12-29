import { expect, it } from 'vitest';
import { PhysicsWorld } from '@/engine/physics/world';
import { WalkingGuide } from '@/world/nav/walking-guide';
import { PathQueue } from '@/world/nav/path-queue';

const flat = () => 0;

it('re-plans when a sprint ends flush against a tree trunk on the way out', () => {
  const world = new PhysicsWorld(),
    paths = new PathQueue(),
    guide = new WalkingGuide(paths);
  const p = { x: -263226.96701139776, z: -69759.84999869188 };
  const goal = { x: -263240.9319226, z: -69609.78447 };
  const floor = () => 4.5349628675;
  world.addBox(
    'trunk',
    { x: -263227.499665, y: 4.339, z: -69759.49999869 },
    { x: -263226.899665, y: 6.739, z: -69758.899999 },
  );
  guide.steer(world, p, goal, floor, 0.35, 0);
  for (let i = 0; i < 15; i++) paths.update();
  const bend = guide.steer(world, p, goal, floor, 0.35, 0.4);
  expect(bend).not.toBe(goal);
  expect(bend.z).toBeLessThanOrEqual(p.z);
  expect(Math.abs(bend.x - p.x)).toBeGreaterThan(0.3);
});

it('guides a body wedged between two posts back onto the road without spending an unbounded frame', () => {
  // Recorded at the ink pool in 鹭川城. The actual body touches both posts.
  const world = new PhysicsWorld();
  world.addBox('steps', { x: 0.35, y: -1, z: 0.3463 }, { x: 1.03, y: 1.06, z: 1.0263 });
  world.addBox('steps', { x: -0.635, y: -1, z: -1.03 }, { x: 0.045, y: 1.59, z: -0.35 });
  const paths = new PathQueue();
  const guide = new WalkingGuide(paths);
  const p = { x: 0, z: 0 };
  const goal = { x: 10.58, z: -29.6 };
  expect(guide.steer(world, p, goal, flat, 0.35, 0)).toBe(goal);
  for (let i = 0; i < 10; i++) paths.update();
  const bend = guide.steer(world, p, goal, flat, 0.35, 0.2);
  expect(bend).not.toBe(goal);
  expect(bend.z).toBeGreaterThanOrEqual(0);
  expect(bend.x).toBeLessThanOrEqual(0);
  world.removeGroup('steps');
  expect(guide.steer(world, p, goal, flat, 0.35, 0.4)).toBe(goal);
});

it('does not keep an old detour when the destination or scene changes', () => {
  const world = new PhysicsWorld();
  world.addBox('post', { x: -1, y: 0, z: -4 }, { x: 1, y: 1.65, z: -3 });
  const paths = new PathQueue();
  const guide = new WalkingGuide(paths);
  const start = { x: 0, z: 0 },
    north = { x: 0, z: -14 },
    west = { x: -15, z: 0 };
  guide.steer(world, start, north, flat, 0.35, 0);
  for (let i = 0; i < 12; i++) paths.update();
  expect(guide.steer(world, start, north, flat, 0.35, 0.2)).not.toBe(north);
  expect(guide.steer(world, start, west, flat, 0.35, 0.3)).toBe(west);
  expect(guide.steer(new PhysicsWorld(), start, north, flat, 0.35, 0.5)).toBe(north);
});

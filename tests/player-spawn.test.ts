import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { TUNING } from '@/content/tuning';
import { makeBody, PhysicsWorld } from '@/engine/physics/world';
import { addTrunk } from '@/systems/wilderness/build-chunk';
import { generateWildChunk } from '@/world/wilderness/chunk';
import { chartAt } from '@/world/planet/surface';
import { startsPeaceful } from '@/world/city/origin';
import { bearing } from '@/world/objectives';
import { createWilderness, townDistance, WATER_LEVEL } from '@/world/wilderness/generator';
import { choosePlayerSpawn } from '@/world/wilderness/player-spawn';
import { SPAWN_CENTER } from '@/world/wilderness/spawn-circle';

const clear = () => true;

it.each([[42, 520836346], [4242, 12]])('clears the opening view of real trunks in world %i for player %i', (worldSeed, seed) => {
  const world = createWilderness(worldSeed);
  const first = choosePlayerSpawn(world, seed, clear);
  const size = TUNING.world.chunkSize;
  const cx = Math.floor(first.x / size), cz = Math.floor(first.z / size);
  const physics = new PhysicsWorld();
  for (const t of generateWildChunk(world, cx, cz).trees) addTrunk(physics, 'trees', t);
  const probe = makeBody(new Vector3(), 1, 2.8);
  const blocked = (x: number, y: number, z: number, halfWidth: number) => {
    probe.pos.set(x, y, z);
    probe.halfW = halfWidth;
    return physics.overlapsBody(probe);
  };
  const obscured = (p: typeof first) => [-4, -1, 2, 5, 9, 14].some((d) =>
    blocked(p.x - Math.sin(p.yaw) * d, p.y + 0.4, p.z - Math.cos(p.yaw) * d, 2));
  const next = choosePlayerSpawn(world, seed, clear, undefined, blocked);
  expect(obscured(first)).toBe(true);
  expect(obscured(next)).toBe(false);
  expect(Math.hypot(next.x - first.x, next.z - first.z)).toBeLessThanOrEqual(26);
  const closest = (p: typeof first) => world.entrancesNear(p.x, p.z, 2)
    .sort((a, b) => townDistance(a, p.x, p.z) - townDistance(b, p.x, p.z))[0]?.cityId;
  expect(closest(next)).toBe(closest(first));
  expect(Math.floor(next.x / size)).toBe(cx);
  expect(Math.floor(next.z / size)).toBe(cz);
  expect(Math.cos(next.yaw - first.yaw)).toBeGreaterThan(0.99);
  expect(choosePlayerSpawn(world, seed, clear, undefined, blocked)).toEqual(next);
  expect(choosePlayerSpawn(world, seed, clear, undefined, () => true)).toEqual(first);
});

it('lands every player on 洄禾 outside a Minglan village, facing it, on walkable dry terrain', () => {
  const world = createWilderness(4242);
  const positions = new Set<string>();
  const half = TUNING.world.cellSize / 2;
  for (let player = 1; player <= 24; player++) {
    const p = choosePlayerSpawn(world, player, clear);
    expect(chartAt(p.x, p.z)).toBe(0);
    positions.add(`${p.x},${p.z}`);
    const ahead = world
      .entrancesNear(p.x, p.z, 2)
      .filter((town) => startsPeaceful(world.seed, town.cityId) && bearing(p, p.yaw, town).arrow === '↑')
      .sort((a, b) => townDistance(a, p.x, p.z) - townDistance(b, p.x, p.z));
    const first = ahead[0]!;
    const dist = townDistance(first, p.x, p.z);
    expect(dist).toBeGreaterThan(120);
    expect(dist).toBeLessThan(420);
    // The starting Minglan village borders a Xuanmo village so Step 3 is a short walk.
    const xuanmoGap = Math.min(
      ...world
        .entrancesNear(first.x, first.z, 1)
        .filter((town) => !startsPeaceful(world.seed, town.cityId))
        .map((town) =>
          Math.hypot(
            Math.max(first.ox - (town.ox + town.size), town.ox - (first.ox + first.size), 0),
            Math.max(first.oz - (town.oz + town.size), town.oz - (first.oz + first.size), 0),
          ),
        ),
    );
    expect(xuanmoGap).toBeLessThanOrEqual(550);
    expect(world.planet!.valid(p.x, p.z)).toBe(true);
    expect(world.townAt(p.x, p.z)).toBeNull();
    expect(p.y).toBe(world.heightAt(p.x, p.z));
    for (const dx of [-half, half])
      for (const dz of [-half, half]) expect(world.heightAt(p.x + dx, p.z + dz)).toBeGreaterThan(WATER_LEVEL);
    if (player === 1) expect(choosePlayerSpawn(world, player, clear)).toEqual(p);
  }
  expect(positions.size).toBe(24);
}, 15_000);

it('lands beside the village the caller counts as Minglan', () => {
  const world = createWilderness(4242);
  const usual = choosePlayerSpawn(world, 3, clear);
  const occupied = choosePlayerSpawn(world, 3, clear, (town) => !startsPeaceful(world.seed, town.cityId));
  expect(occupied).not.toEqual(usual);
  const beside = world.entrancesNear(occupied.x, occupied.z, 2).filter((town) => townDistance(town, occupied.x, occupied.z) < 420);
  expect(beside.some((town) => !startsPeaceful(world.seed, town.cityId))).toBe(true);
});

it('finds dry ground on legacy worlds and retries when scenery blocks the first landing', () => {
  const world = createWilderness(8494, [], 1);
  const first = choosePlayerSpawn(world, 21, clear);
  const next = choosePlayerSpawn(world, 21, (x, _y, z) => x !== first.x || z !== first.z);
  expect(next).not.toEqual(first);
  expect(next.y).toBe(world.heightAt(next.x, next.z));
  expect(next.y).toBeGreaterThan(WATER_LEVEL);
});

it('checks the fallback too and never returns a submerged or cliff-edge landing', () => {
  const land = createWilderness(9, [], 1);
  const nearClearing = (x: number, z: number) => Math.hypot(x - SPAWN_CENTER, z - SPAWN_CENTER) < 16;
  const world = {
    ...land,
    townAt: () => null,
    terrainHeightAt: () => 3,
    heightAt: (x: number, z: number) => nearClearing(x, z) ? 3 : WATER_LEVEL - 2,
  };
  const fallback = choosePlayerSpawn(world, 8, clear);
  expect(nearClearing(fallback.x, fallback.z)).toBe(true);
  expect(fallback.y).toBe(3);
  for (const heightAt of [() => WATER_LEVEL, (x: number) => 5 + Math.abs(x % 8)]) {
    expect(() => choosePlayerSpawn({ ...world, heightAt }, 8, clear)).toThrow('陆地');
  }
});

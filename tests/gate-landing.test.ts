import { describe, it, expect, vi } from 'vitest';
import { Scene, Group, Vector3 } from 'three';
import { createWilderness, townDistance } from '@/world/wilderness/generator';
import { generateCity, townLayout } from '@/world/city/layout';
import { WET } from '@/world/city/site';
import { cityStates } from '@/world/state';
import { continentGatesOf, hasGrandGate } from '@/world/planet/continent-gates';
import { MemoryKeyValue } from '@/world/store';
import { townSubtitle } from '@/world/wilderness/place-names';
import { GateLanding, opposingGate, ARRIVAL_CLEARANCE, FERRY_FADE } from '@/systems/scenes/gate-landing';
import { SceneManager } from '@/systems/scenes/scene-manager';
import type { CityScene } from '@/systems/city/city-scene';
import type { WildScene } from '@/systems/wilderness/wild-scene';
import { InteractionSystem } from '@/systems/interaction/interaction';
import { headless } from './support/headless';

describe('a journey to a contested grand gate', () => {
  it('honours a smaller fixed hub in sparse desert and keeps the first village connected to it', () => {
    const h = headless(),
      { ctx } = h;
    const w = createWilderness(84231, [], 11, 4_000_000);
    const gates = continentGatesOf(w);
    const desert = gates.find((g) => g.continent === '赭泉')!;
    const { entrance, id } = desert;
    expect(id).toBe('c130_10329');
    expect(entrance.chunks).toBe(3);
    expect(hasGrandGate(w, id, entrance.chunks)).toBe(true);
    expect(townSubtitle(w, entrance, true, false)).toContain('跨洲传送阵');
    const small = w.entrancesNear(entrance.x, entrance.z, 8).find((e) => e.cityId !== id && e.chunks < 4)!;
    expect(hasGrandGate(w, small.cityId, small.chunks)).toBe(false);
    Object.assign(ctx.state, { seed: w.seed });
    const layout = townLayout(small, w);
    cityStates(ctx.state, small.cityId, layout);
    ctx.state.cities.get(small.cityId)!.peaceful = true;
    const nameOf = vi.fn(() => layout.name);
    Object.assign(ctx, {
      wilderness: w,
      renderer: { scene: new Scene() },
      cities: {
        entranceOf: (name: string) => (name === id ? entrance : small),
        byId: () => undefined,
        nameOf,
        prefetch() {},
        layout: () => layout,
        isPending: () => false,
        ready: () => true,
      },
    });
    const manager = new SceneManager(ctx, { ...ctx.scenes.active } as WildScene, () => {
      throw Error('unexpected build');
    });
    try {
      h.place(small.x, small.y, small.z);
      const first = manager.travelAction(small.cityId, 'E');
      expect(first.label()).toContain('传送阵');
      first.activate();
      expect(h.count('travel:picker')).toBe(1);
      const atDesert = manager.travelDestinations(id);
      expect(atDesert.filter((d) => d.kind === 'gate' && !d.here && !d.lockedReason)).toHaveLength(3);
      const stop = atDesert.find((d) => d.id === small.cityId)!;
      expect(stop.name).not.toContain(small.cityId);
      expect(nameOf).not.toHaveBeenCalled();
      expect(stop.approximate).toBe(true);
      const x = small.x + 19,
        z = small.z - 21;
      Object.assign(ctx.cities, { altarOf: () => ({ x, z }) });
      expect(stop.readDistance?.()).toBeCloseTo(Math.hypot(19, 21), 1);
      expect(manager.travelDestinations(id).find((d) => d.id === small.cityId)?.distance).toBeCloseTo(
        stop.readDistance!()!,
      );
      expect(stop.readName?.()).toBe(layout.name);
      const action = manager.travelAction(id, 'E');
      expect(action.label()).toContain('跨洲');
      expect(action.holdSeconds).toBe(0.9);
      action.activate();
      expect(h.count('travel:picker')).toBe(2);
    } finally {
      manager.dispose();
    }
  });
  it('waits for the road, walks past a rock, a bank, water and live threats and can exhaust the approaches', () => {
    const city = generateCity('probe', 4321, 1);
    const { physics } = headless();
    const gate = new GateLanding(city);
    const terrain = { townAt: () => null, heightAt: () => 3 };
    let rock = new Vector3();
    const ready = vi.fn((x: number, z: number) => {
      rock.set(x, 3, z);
      return false;
    });
    expect(gate.advance(terrain, physics, ready, () => true)).toBeUndefined();
    expect(ready).toHaveBeenCalledTimes(1);
    physics.addBox('rock', rock.clone().addScalar(-1), rock.clone().addScalar(1), {});
    let checks = 0;
    const quiet = vi.fn(() => ++checks >= 2);
    const q = gate.advance(terrain, physics, () => true, quiet);
    expect(q!.pos.distanceTo(rock)).toBeGreaterThan(3);
    expect(quiet).toHaveBeenCalledTimes(2);
    const wait = new GateLanding(city);
    let result;
    for (let tick = 0; tick < 150 && result === undefined; tick++)
      result = wait.advance(
        { ...terrain, heightAt: (x, z) => (x % 4 > 2 ? WET - 1 : x + z) },
        physics,
        () => true,
        () => true,
      );
    expect(result).toBeNull();
  });

  it('diverts an actual crossing when ownership flips while the terrain is loading', () => {
    const h = headless(),
      { ctx, physics } = h;
    const w = createWilderness(84231, [], 11, 4_000_000);
    Object.assign(ctx.state, { seed: w.seed });
    const gate = continentGatesOf(w).find((e) => e.continent === '洄禾')!;
    const { id, entrance } = gate;
    const layout = townLayout(entrance, w);
    cityStates(ctx.state, id, layout);
    const city = ctx.state.cities.get(id)!;
    city.peaceful = true;
    city.completed = false;
    const interactions = new InteractionSystem(ctx);
    Object.assign(ctx, {
      wilderness: w,
      renderer: { scene: new Scene() },
      interactions,
      cities: {
        entranceOf: (id: string) => (id === gate.id ? entrance : undefined),
        byId: () => layout,
        prefetch() {},
        layout: () => layout,
        isPending: () => false,
        ready: () => true,
      },
    });
    expect(opposingGate(ctx.state, id)).toBe(false);
    ctx.state.infectedAt = { scene: { kind: 'wild' }, x: 0, y: 0, z: 0 };
    expect(opposingGate(ctx.state, id)).toBe(true);
    ctx.state.infectedAt = null;
    let loaded = false;
    const prepare = vi.fn(() => loaded);
    const wild = {
      ...ctx.scenes.active,
      clearArrival() {},
      prepareArrival: prepare,
      ensureAt() {},
      activate() {},
    } as unknown as WildScene;
    const kv = new MemoryKeyValue();
    const manager = new SceneManager(
      ctx,
      wild,
      (e) =>
        ({
          layout: { ...layout, id: e.cityId },
          entrance: e,
          root: new Group(),
          ready: true,
          updateDetail: () => true,
          finish() {},
          updateOutside() {},
          updateResidents() {},
          update() {},
          dispose() {},
          ref: { kind: 'city', id: e.cityId },
        }) as unknown as CityScene,
      kv,
    );
    Object.assign(ctx, { scenes: manager });
    try {
      const option = () => manager.travelDestinations(undefined, true).find((row) => row.id === id)!;
      expect(option().outside).toBeUndefined();
      expect(manager.travelTo(id)).toBe(true);
      h.run(0.65, (dt) => manager.update(dt));
      expect(h.count('gate:arrived')).toBe(0);
      city.peaceful = false;
      expect(option().outside).toBe(true);
      loaded = true;
      h.run(2, (dt) => manager.update(dt));
      const lamp = manager.ferry!;
      expect(lamp.city).toBe(id);
      expect(townDistance(entrance, lamp.pos.x, lamp.pos.z)).toBeGreaterThanOrEqual(ARRIVAL_CLEARANCE);
      expect(ctx.player.position.distanceTo(lamp.pos)).toBeLessThan(0.2);
      expect(option().here).toBe(true);
      expect(h.count('gate:arrived')).toBe(1);
      expect(h.count('player:hurt')).toBe(0);
      expect(manager.active).toBe(wild);
      interactions.update(0.1);
      expect(interactions.focused?.label()).toContain('换乘');
      interactions.focused!.activate();
      expect(h.count('travel:picker')).toBe(1);
      const key = kv.key(0)!;
      const record = kv.getItem(key)!;
      expect(JSON.parse(record)).toMatchObject({ city: id, x: lamp.pos.x, z: lamp.pos.z });
      const scan = new GateLanding(layout);
      expect(scan.recall(w, physics, lamp.pos, JSON.parse(record))?.pos).toEqual(lamp.pos);
      expect(scan.recall(w, physics, lamp.pos, { x: lamp.pos.x + 1, z: lamp.pos.z })).toBeUndefined();
      expect(scan.recall(w, physics, lamp.pos.clone().addScalar(30), lamp.pos)).toBeUndefined();
      h.place(lamp.pos.x + FERRY_FADE + 1, lamp.pos.y, lamp.pos.z);
      manager.update(0.05);
      expect(manager.ferry).toBeUndefined();
      expect(kv.getItem(key)).toBeNull();
      expect(interactions.focused).toBeNull();
      kv.setItem(key, record);
      const save = {
        scene: { kind: 'wild' as const },
        x: lamp.pos.x,
        y: lamp.pos.y,
        z: lamp.pos.z,
        yaw: lamp.yaw,
      };
      manager.restore(save);
      expect(manager.ferry?.pos).toEqual(lamp.pos);
      ctx.events.emit('player:attack', { seconds: 0.4 });
      expect(manager.ferry).toBeUndefined();
      expect(kv.getItem(key)).toBeNull();
      manager.restore(save);
      expect(manager.ferry).toBeUndefined();
    } finally {
      interactions.dispose();
      manager.dispose();
    }
  });
});

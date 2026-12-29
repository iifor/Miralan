import { residentWorld } from './support/identified-player';
import { expect, it } from 'vitest';
import type { GameContext } from '@/game/types';
import { farmPopulation, villagePopulation } from '@/systems/city/residents';
import { Homecomings, returnedCount } from '@/world/city/homecoming';
import { townLayout } from '@/world/city/layout';
import { startsPeaceful } from '@/world/city/origin';
import { applyFix, cityFix } from '@/world/net/fix';
import { worldPatchContext } from '@/world/net/patch-context';
import { applyPatch } from '@/world/patch';
import { ALTAR_CAPTURED } from '@/world/city/liberation';
import { cityStates, deserializeWorld, serializeWorld } from '@/world/state';
import { generateWildChunk } from '@/world/wilderness/chunk';
import { createWilderness } from '@/world/wilderness/generator';
import { TUNING } from '@/content/tuning';

it('keeps native guard defeats separate from legacy rescued households', () => {
  const state = residentWorld('guard-home', 4242);
  const w = createWilderness(state.seed);
  const town = w.entrancesNear(0, 0, 2).find(t => !startsPeaceful(w.seed, t.cityId))!;
  const layout = townLayout(town, w);
  const patchCtx = worldPatchContext(w, () => layout, () => 0);
  const killed = { kind: 'defeat' as const, city: town.cityId, monster: 0 };
  expect(applyPatch(state, killed, patchCtx).ok).toBe(true);
  expect(applyPatch(state, killed, patchCtx).ok).toBe(false);
  const people = (s: typeof state) => villagePopulation({ state: s } as GameContext, layout, town, new Homecomings(w, s))();
  expect(people(state)).toEqual([]);
  state.rescueHomes.set(town.cityId + ':guard:0', { city: town.cityId, since: 0 });
  const restored = people(state);
  expect(restored).toHaveLength(1);
  expect(restored[0]?.id).toBe('resident:rescued:' + town.cityId + ':guard:0');
  expect(people(deserializeWorld(serializeWorld(state)))).toEqual(restored);
});

it('returns the same people one household at a time, including farms never visited before restoration', () => {
  const state = residentWorld('test', 4242);
  const w = createWilderness(state.seed);
  const town = w.entrancesNear(0, 0, 2).find((t) => t.chunks === 2 && !startsPeaceful(w.seed, t.cityId))!;
  const layout = townLayout(town, w);
  const ctx = { state, wilderness: w, cities: { entranceOf: () => town } } as unknown as GameContext;
  const moves = new Homecomings(w, state);
  const inside = villagePopulation(ctx, layout, town, moves);
  cityStates(state, town.cityId, layout).defeated.fill(1);
  state.cities.get(town.cityId)!.altarGuards = ALTAR_CAPTURED;
  expect(inside()).toEqual([]);
  const before = structuredClone(state.cities.get(town.cityId)!);
  state.clock = 100;
  const patch = { kind: 'restoreAltar', city: town.cityId } as const;
  const patchCtx = worldPatchContext(
    w,
    () => layout,
    () => 0,
  );
  expect(applyPatch(state, patch, patchCtx).ok).toBe(true);
  const city = state.cities.get(town.cityId)!;
  const other = deserializeWorld(serializeWorld(state));
  const copy = other.cities.get(town.cityId)!;
  copy.restoredAt = 102;
  applyFix(other, { city: cityFix(town.cityId, before, city) });
  expect(copy.restoredAt).toBe(100);

  while (!moves.plan(town)) moves.update();
  const plan = moves.plan(town)!;
  expect(plan.families.length).toBeGreaterThan(2);
  const chunks = new Map<string, ReturnType<typeof farmPopulation>>();
  for (const family of plan.families) {
    const [cx, cz] = family.key.split(',').map((s) => Math.floor(Number(s) / TUNING.world.chunkSize));
    const key = [cx, cz].join(',');
    if (!chunks.has(key)) {
      const farm = generateWildChunk(w, cx!, cz!).farmstead!;
      expect(farm.refugeFor).toBe(town.cityId);
      chunks.set(key, farmPopulation(ctx, farm, moves));
    }
  }
  const outside = () => [...chunks.values()].flatMap((population) => population());
  const identities = (people: ReturnType<typeof inside>) =>
    people.map((p) => [p.seed, p.name].join(':')).sort();
  const original = identities(outside());
  for (const [clock, number] of [
    [129, 0],
    [130, 1],
    [189, 1],
    [190, 2],
    [1e6, plan.families.length],
  ] as const) {
    state.clock = clock;
    expect(inside().length).toBe(plan.families.slice(0, number).reduce((sum, f) => sum + f.members, 0));
    expect(identities([...outside(), ...inside()])).toEqual(original);
  }
  expect(outside()).toHaveLength(0);
  expect(applyPatch(state, patch, patchCtx).ok).toBe(false);
  expect(city.restoredAt).toBe(100);
  const loaded = deserializeWorld(serializeWorld(state));
  expect(returnedCount(loaded.clock, loaded.cities.get(town.cityId)!.restoredAt, plan.families.length)).toBe(
    plan.families.length,
  );

  const old = JSON.parse(serializeWorld(state));
  old.version = 7;
  delete old.cities[town.cityId].restoredAt;
  expect(deserializeWorld(JSON.stringify(old)).cities.get(town.cityId)!.restoredAt).toBe(state.clock);
});

it('keeps one family inside, pauses the next on its farm and resumes without duplicating either', () => {
  const state = residentWorld('repeat-home',4242);
  const w = createWilderness(state.seed);
  const town = w.entrancesNear(0,0,2).find(t=>t.chunks===2&&!startsPeaceful(w.seed,t.cityId))!;
  const city = town.cityId, layout = townLayout(town,w);
  cityStates(state,city,layout);
  const rules = worldPatchContext(w,()=>layout,()=>0);
  const saved = state.cities.get(city)!;
  const ctx = {state,wilderness:w,cities:{entranceOf:()=>town}} as unknown as GameContext;
  const moves = new Homecomings(w,state);
  const people = villagePopulation(ctx,layout,town,moves);
  const repair = () => {
    state.infectedAt = null;
    saved.defeated.fill(1);
    saved.altarGuards = ALTAR_CAPTURED;
    expect(applyPatch(state,{kind:'restoreAltar',city},rules).ok).toBe(true);
  };
  state.clock = 100;
  repair();
  while(!moves.plan(town))moves.update();
  const families = moves.plan(town)!.families;
  const farms = new Map<string, ReturnType<typeof farmPopulation>>();
  for (const f of families) {
    const [x,z] = f.key.split(',').map(s=>Math.floor(Number(s)/TUNING.world.chunkSize));
    const key = x+','+z;
    if(!farms.has(key))farms.set(key,farmPopulation(ctx,generateWildChunk(w,x!,z!).farmstead!,moves));
  }
  const everyone = () => [...people(), ...[...farms.values()].flatMap(f=>f())].map(p=>p.seed).sort();
  const before = everyone();
  state.clock = 139;
  const here = people();
  expect(here.length).toBe(families[0]!.members);
  const altar = rules.altarOf!(city)!;
  state.player = {...altar,scene:{kind:'city',id:city},yaw:0};
  state.infectedAt = {...state.player};
  expect(applyPatch(state,{kind:'captureVillage',city,quiet:true},rules).ok).toBe(true);
  state.clock += 1600;
  expect(people()).toBe(here);
  expect(everyone()).toEqual(before);
  const copy = deserializeWorld(serializeWorld(state));
  expect(copy.cities.get(city)).toMatchObject({restoredAt:100,openRoadTime:39});
  expect(villagePopulation({...ctx,state:copy},layout,town,moves)().map(p=>p.seed)).toEqual(here.map(p=>p.seed));
  repair();
  state.clock += 50;
  expect(people()).toBe(here);
  expect(everyone()).toEqual(before);
  state.clock++;
  expect(people().length).toBe(here.length+families[1]!.members);
  expect(people().at(-1)!.since).toBe(state.clock);
  expect(people()[0]).toBe(here[0]);
  expect(everyone()).toEqual(before);
});

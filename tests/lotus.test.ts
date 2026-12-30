import { describe, expect, it, vi } from 'vitest';
import { Group, InstancedMesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { Input } from '@/engine/input/input';
import { FieldNotes } from '@/shell/journal/field';
import { pageFor } from '@/shell/journal/pages';
import { chosenObjective } from '@/shell/journal/guide';
import { readJournal } from '@/world/journey';
import { MemoryKeyValue } from '@/world/store';
import { FISH_SPECIES } from '@/content/fish';
import { WATER_LEVEL, createWilderness } from '@/world/wilderness/generator';
import { aimLotus, castAt, LotusDrift } from '@/world/wilderness/lotus';
import { WildFish } from '@/systems/wilderness/fish';
import { LotusLight } from '@/systems/wilderness/lotus-light';
import { WildScene } from '@/systems/wilderness/wild-scene';
import { WaterStudy } from '@/systems/player/water-study';
import type { WildChunk } from '@/world/wilderness/chunk';
import { headless } from './support/headless';

const w = { ...createWilderness(7), heightAt: () => WATER_LEVEL - 3 };
const eye = new Vector3(0, 1.25, 0);
const down = new Vector3(0, -0.2, -1).normalize();

describe('paper lotus in running water', () => {
  it('previews a bounded arc and lands where the player aimed', () => {
    const flight = aimLotus(eye, 0, eye, down)!;
    const v = new Vector3();
    expect(flight.end.x).toBeCloseTo(0);
    expect(flight.end.z).toBeCloseTo(-10);
    expect(castAt(flight, 0, v)).toEqual(flight.start);
    expect(castAt(flight, 0.5, v).y).toBeGreaterThan(flight.start.y);
    expect(castAt(flight, 1, v).y).toBeCloseTo(WATER_LEVEL);
    expect(aimLotus(eye, 0, eye, new Vector3(0, 0, -1))).toBeUndefined();
    expect(aimLotus(eye, 0, eye, new Vector3(0, -0.04, -1))!.end.z).toBe(-16);
    expect(aimLotus(eye.clone().setY(60), 0, eye, down)).toBeUndefined();
  });
  it('follows the current, slides along a bank and cannot skip over a narrow spit', () => {
    const drift = new LotusDrift(aimLotus(eye, 0, eye, down)!);
    const wet = (x: number) => x < 2 || x > 2.23;
    drift.step(5, { x: 3.6, z: 1.5 }, { x: 0, z: 0.2 }, wet);
    expect(drift.x).toBeLessThan(2);
    expect(drift.x).toBeGreaterThan(1.7);
    expect(drift.z).toBeGreaterThan(-4);
    expect(drift.vx).toBe(0);
    drift.step(0.8, { x: -1, z: 0 }, { x: 0, z: 0 }, wet);
    expect(drift.x).toBeLessThan(1.6);
  });
  it('uses actual water, overhead clearance, hulls and scene lifetime', () => {
    const { ctx, physics, place, count, run } = headless();
    const { root } = ctx.scenes.active;
    place(0, -0.35, 0, down);
    const camera = new PerspectiveCamera();
    camera.position.copy(ctx.player.eye);
    const waterLight = vi.fn(),
      waterAim = vi.fn(),
      ripple = vi.fn();
    const material = new MeshBasicMaterial();
    Object.assign(ctx, {
      wilderness: w,
      renderer: { camera, waterLight, waterAim, ripple, atmosphere: { weather: { windX: 3, windZ: 0 } } },
    });
    const light = new LotusLight(ctx, root, material, physics);
    expect(light.aim(false)).toBe(true);
    expect(waterAim).toHaveBeenCalledWith(0, expect.closeTo(-10), true);
    light.cancelPreview();
    expect(waterAim).toHaveBeenLastCalledWith();
    physics.addBox('beam', { x: -1, y: 1.6, z: -6 }, { x: 1, y: 4, z: -4 });
    expect(light.aim(true)).toBe(false);
    physics.removeGroup('beam');
    physics.addBox('hull', { x: -1, y: WATER_LEVEL - 0.25, z: -11 }, { x: 1, y: WATER_LEVEL + 0.32, z: -9 });
    expect(light.aim(true)).toBe(false);
    physics.removeGroup('hull');
    Object.assign(ctx, { wilderness: { ...w, heightAt: () => WATER_LEVEL + 1 } });
    expect(light.aim(true)).toBe(false);
    Object.assign(ctx, { wilderness: w });
    expect(light.aim(true)).toBe(true);
    const tick = (dt: number) => light.update(dt);
    run(0.4, tick);
    expect(light.alight).toBeUndefined();
    expect(count('water:touch')).toBe(0);
    run(2.4, tick);
    expect(count('water:touch')).toBe(1);
    expect(light.alight?.strength).toBeCloseTo(1);
    expect(ripple).toHaveBeenCalled();
    expect(root.children).toHaveLength(1);
    expect(light.aim(false)).toBe(true);
    run(0.6, tick);
    light.cancelPreview();
    expect(waterAim).toHaveBeenLastCalledWith();
    expect(light.alight?.strength).toBeCloseTo(1);
    expect(waterLight.mock.lastCall?.[2]).toBeGreaterThan(0.6);
    expect(count('water:touch')).toBe(1);
    expect(light.aim(true)).toBe(true);
    expect(light.alight).toBeUndefined();
    run(2, tick);
    expect(count('water:touch')).toBe(2);
    const clean = () => expect(waterLight).toHaveBeenLastCalledWith(0, 0, 0);
    run(73, tick);
    expect(light.out).toBe(false);
    clean();
    light.aim(true);
    run(2, tick);
    expect(root.children).toHaveLength(1);
    Object.assign(ctx.scenes, { active: { root: new Group() } });
    tick(0.01);
    expect(light.out).toBe(false);
    clean();
    light.dispose();
    expect(root.children).toHaveLength(0);
    material.dispose();
  });
});

it('draws the existing four fish closer without moving them through a bank or overriding alarm', () => {
  const fish = new WildFish(new Group(), () => {});
  const single = { hasWater: true, n: 5, cell: 4, x0: 0, z0: 0 } as WildChunk;
  const root = new Group();
  const live = new WildFish(root, () => {});
  const stable = { ...w, heightAt: (x: number) => (x > 17 ? 0 : WATER_LEVEL - 4) };
  const remove = live.add(single, stable);
  const player = new Vector3(8, 1, 28);
  let t = 0;
  const school = () => live.sight(player, 0, 30, true);
  const run = (lamp?: { x: number; z: number; strength: number }, boat?: Vector3) => {
    for (let i = 0; i < 190; i++) live.update((t += 1 / 60), player, 1 / 60, boat ? [boat] : undefined, lamp);
    return school();
  };
  const first = run()!;
  const glimpse = live.sight(player, 0, 30, true, undefined, (x, z) => x !== first.x || z !== first.z);
  expect(glimpse?.school).toBe(first.school);
  expect([glimpse?.x, glimpse?.z]).not.toEqual([first.x, first.z]);
  expect(live.sight(player, 0, 30, true, undefined, () => false)).toBeUndefined();
  expect(live.sight(player, 0, 30, true, [first.key])).toBeUndefined();
  expect((root.children[0] as InstancedMesh).count).toBe(4);
  expect(fish.sight(player, 0, 50, false)).toBeUndefined();
  expect(run({ x: 20, z: 8, strength: 1 })?.lit).toBe(false);
  const lamp = { x: 13, z: 10, strength: 1 };
  const near = run(lamp)!;
  expect(near.lit).toBe(true);
  expect(near.school).toBe(first.school);
  expect(Math.hypot(near.x - lamp.x, near.z - lamp.z)).toBeLessThan(3);
  expect(run(lamp, new Vector3(13, 0, 10))).toMatchObject({ alarm: true, lit: false });
  expect(run(lamp)?.alarm).toBe(false);
  expect(run()?.lit).toBe(false);
  remove();
  expect(school()).toBeUndefined();
  fish.dispose();
  live.dispose();
});

function riverbank() {
  const h = headless();
  const { ctx, place } = h;
  place(8, 0, 24, new Vector3(0, -0.12, -1));
  const kv = new MemoryKeyValue();
  const active = Object.setPrototypeOf(ctx.scenes.active, WildScene.prototype);
  const school = {
    x: 8,
    z: 8,
    members: [
      { x: -1, z: -1 },
      { x: 1, z: 1 },
    ],
  };
  const trout = { key: 'trout', name: '斑点鳟鱼', alarm: false, school, x: 8, z: 8, lit: false };
  const silver = {
    key: 'minnow',
    name: '银色小鱼',
    alarm: false,
    school: { ...school, z: 12 },
    x: 8,
    z: 12,
    lit: false,
  };
  const shoal = vi.fn(
    (_r: number, _face: boolean, skip?: string[], visible?: (x: number, z: number) => boolean) => {
      const fish = skip?.includes('minnow') ? trout : silver;
      return visible && !visible(fish.x, fish.z) ? undefined : fish;
    },
  );
  const input = new Input({} as HTMLCanvasElement, new AbortController().signal, false);
  Object.assign(ctx, { wilderness: w, interactions: { focused: null }, input });
  const lotus = { aim: vi.fn(() => true), clear: vi.fn(), cancelPreview: vi.fn() };
  Object.assign(active, { shoal, nearbySpring: () => undefined, rubbing: () => undefined, lotus });
  const open = vi.fn();
  const field = new FieldNotes(ctx, kv, open);
  const lens = new WaterStudy();
  const book = field.book;
  const step = (seconds: number) => {
    h.run(seconds, (dt) => {
      input.update();
      field.update(dt);
      lens.update(ctx, dt, true);
    });
  };
  const hold = (seconds: number) => {
    input.tap('talk');
    input.setHeld('talk', true);
    step(seconds);
  };
  const release = () => {
    input.setHeld('talk', false);
    step(0.15);
  };
  const page = () => pageFor(field, 'fish', [0, 0]);
  const cue = () =>
    chosenObjective(
      field,
      { scene: 'wild', drop: null, nextCity: null, visitedCity: false },
      { text: '', target: null },
    );
  return {
    ...h,
    kv,
    school,
    trout,
    silver,
    shoal,
    lotus,
    open,
    field,
    book,
    step,
    lens,
    hold,
    release,
    page,
    cue,
    input,
  };
}

it('taps a sketch, looks for an undrawn school, and records the light without changing the guiding fish', () => {
  const { ctx, book, step, open, input, field, cue, page, kv, hold, lens, release, trout } = riverbank();
  expect(field.knowsLotus).toBe(false);
  expect(field.foldLotus()).toBeTruthy();
  expect(page().controls).not.toContain('data-act="lotus"');
  expect(JSON.stringify(page())).not.toContain(trout.name);
  step(2.6);
  input.tap('talk');
  step(0.13);
  expect(book.fish).toEqual(['minnow']);
  expect(page().controls).toContain('data-act="lotus"');
  expect(field.fold('minnow')).toBe(true);
  expect(field.seekFish()).toBe(true);
  expect(cue().target).toMatchObject({ x: 8, z: 8 });
  step(0.26);
  expect(field.watching?.key).toBe('trout');
  expect(cue()).toMatchObject({ text: '', target: null });
  hold(1.5);
  expect(lens.blend).toBeGreaterThan(0.98);
  expect(lens.target.z).toBeCloseTo(8);
  expect(book.fish).toEqual(['minnow']);
  trout.lit = true;
  step(1.1);
  expect(field.prompt).toContain('松开 T 描下灯边的鱼');
  release();
  expect(book.fish).toEqual(['minnow', 'trout']);
  expect(book.glints).toHaveLength(1);
  expect(book.focus).toBe('auto');
  expect(book.fishAim).toBeUndefined();
  expect(book.paper).toBe('minnow');
  expect(page().art).toContain('斑点鳟鱼 · 荷灯下的金边鱼画');
  expect(page().caption).not.toContain('纸鱼的样子');
  step(0.6);
  expect(lens.blend).toBe(0);
  expect(open).not.toHaveBeenCalled();
  const next = new FieldNotes(ctx, kv, () => {});
  expect(next.book.glints).toEqual(book.glints);
  expect(next.book.paper).toBe('minnow');
  next.dispose();
  field.dispose();
});

it.each(['move', 'turn', 'hurt', 'suspend', 'fright', 'board'] as const)(
  'cancels a close look without writing a sketch on %s',
  (why) => {
    const { ctx, field, book, step, hold, lens, release, input, silver, combat } = riverbank();
    step(2.4);
    hold(0.8);
    expect(field.studying).toBe(true);
    if (why === 'move') Object.assign(ctx.player, { speed: 1 });
    if (why === 'turn') ctx.player.forward.set(0, 0, 1);
    if (why === 'hurt') combat.damagePlayer(3);
    if (why === 'suspend') input.suspended = true;
    if (why === 'fright') silver.alarm = true;
    if (why === 'board') ctx.events.emit('interaction:activated', { key: 'interact' });
    step(0.23);
    expect(field.studying).toBe(false);
    release();
    step(0.75);
    expect(lens.blend).toBe(0);
    expect(book.fish).toEqual([]);
    field.dispose();
  },
);

it('cancels a pending tap when the journal opens before a long look starts', () => {
  const { field, book, step, hold, release } = riverbank();
  step(2.4);
  hold(0.08);
  expect(field.studying).toBe(false);
  field.putAway();
  release();
  expect(book.fish).toEqual([]);
  field.dispose();
});

it('aims without taking over an existing route and can put the unspent lantern away', () => {
  const { ctx, lotus, field, book, step, input } = riverbank();
  book.fish.push('trout');
  field.select('tide');
  expect(field.foldLotus()).toBeUndefined();
  expect(field.aiming).toBe(true);
  step(0.2);
  expect(lotus.aim).toHaveBeenCalledWith(false);
  field.putAway();
  expect(lotus.aim).not.toHaveBeenCalledWith(true);
  expect(lotus.cancelPreview).toHaveBeenCalled();
  expect(lotus.clear).not.toHaveBeenCalled();
  field.foldLotus();
  step(0.2);
  input.tap('talk');
  step(0.2);
  expect(lotus.aim).toHaveBeenCalledWith(true);
  expect(field.aiming).toBe(false);
  expect(book.focus).toBe('tide');
  Object.assign(ctx.player, { waterMode: 'swimming' });
  expect(field.foldLotus()).toBeTruthy();
  Object.assign(ctx.player, { waterMode: 'dry', grounded: false, pilotBoat: () => {} });
  expect(field.foldLotus()).toBeUndefined();
  field.dispose();
});

it('waits for the hull to stop, even when the seated player has zero foot speed', () => {
  const { ctx, field, lotus, book, step, hold, release, lens } = riverbank();
  const boats = { steadyAtHelm: false };
  Object.assign(ctx.scenes.active, { boats });
  Object.assign(ctx.player, { pilotBoat: () => {}, grounded: false, speed: 0 });
  book.fish.push('trout');
  expect(field.foldLotus()).toBeUndefined();
  step(0.45);
  expect(lotus.aim).not.toHaveBeenCalled();
  expect(field.prompt).toContain('等船停稳');
  boats.steadyAtHelm = true;
  step(0.5);
  expect(lotus.aim).toHaveBeenCalledWith(false);
  field.putAway();
  step(2.5);
  hold(0.8);
  expect(lens.blend).toBeGreaterThan(0.9);
  boats.steadyAtHelm = false;
  step(0.65);
  expect(field.prompt).toContain('停船看鱼');
  release();
  expect(book.fish).toEqual(['trout']);
  boats.steadyAtHelm = true;
  step(2.5);
  hold(0.4);
  release();
  expect(book.fish).toEqual(['trout', 'minnow']);
  field.dispose();
});

it('falls back to an ecological clue, without revealing the missing sea species', () => {
  const { field, shoal, cue, page } = riverbank();
  field.book.fish = FISH_SPECIES.filter((v) => !v.weights.sea).map((v) => v.key);
  field.seekFish();
  shoal.mockReturnValue(undefined);
  expect(cue().target).toBeNull();
  expect(cue().text).toContain('河口');
  expect(JSON.stringify(page())).not.toContain('鲷');
  field.dispose();
});

it('only restores one credible lamp note per drawn species and clears stale tracking', () => {
  const note = { fish: 'minnow', place: '朝露原', season: 0, night: true };
  const book = readJournal({
    fish: ['minnow', 'trout'],
    glints: [note, note, { ...note, fish: 'carp' }, { ...note, fish: 'trout', season: 7 }],
    focus: 'roam',
    fishAim: 'new',
  });
  expect(book.glints).toEqual([note]);
  expect(book.fishAim).toBeUndefined();
  expect(readJournal({ ...book, fishAim: 'new', focus: 'fish' }).fishAim).toBe('new');
});

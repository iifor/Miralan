import { describe, it, expect, vi } from 'vitest';
import { Vector3, Mesh, MeshBasicMaterial, Group, Box3 } from 'three';
import { ruinInCell } from '@/world/wilderness/ruins';
import { headless } from './support/headless';
import { readJournal, focusOf, type Witness } from '@/world/journey';
import { canMake, ROADS, SOUVENIRS, type Companion } from '@/world/company';
import { laneStory } from '@/content/lane-stories';
import { companionStep, ShoulderWalk } from '@/systems/player/companion';
import { CityScene } from '@/systems/city/city-scene';
import { Residents } from '@/systems/city/residents';
import { DoorGifts } from '@/systems/door-gifts';
import { createWilderness } from '@/world/wilderness/generator';
import { layoutCache } from '@/world/net/patch-context';
import { cityStates } from '@/world/state';
import { groundAt } from '@/world/city/layout';
import { MemoryKeyValue } from '@/world/store';
import { FieldNotes } from '@/shell/journal/field';
import { leaves, pageFor } from '@/shell/journal/pages';
import { chosenObjective } from '@/shell/journal/guide';

const land = createWilderness(7);
const entrance = land.entranceInCell(0, 0)!;
const town = layoutCache(land)(entrance.cityId)!;
const neighbour: Witness = { id: 'resident:77', face: 77, name: '阿福', city: town.id, village: town.name };
const first: Companion = { ...neighbour, kind: 'patrol', season: 0, night: true };
const fish = { ...first, face: 78, gift: 'fish', specimen: 'koi', thanked: true };
const second = { ...first, id: 'resident:18', face: 18, night: false, gift: 'knot' };
const wind = { face: 1, high: true, place: '北海', season: 0, night: false, direction: 3, sky: 0 };

describe('record of actual people', () => {
  it('keeps a pin on the original resident through invalid entries, deduplicating by address and generation', () => {
    const book = readJournal({
      focus: 'friend',
      visiting: 5,
      fish: ['koi'],
      friends: [null, { ...first, kind: 'boss' }, first, first, second, fish],
    });
    expect(book.friends).toEqual([first, second, fish]);
    expect(book.visiting).toBe(2);
    expect(focusOf(book, 'villager')).toBe('friend');
    expect(focusOf(book, 'ink')).toBe('auto');
    expect(readJournal(book).friends).toEqual(book.friends);
    expect(readJournal({ focus: 'friend', visiting: 8, friends: [first] }).focus).toBe('auto');
    expect(
      readJournal({ focus: 'friend', visiting: 0, friends: [{ ...first, face: '77' }, second] }).focus,
    ).toBe('auto');
  });
  it('never adds made-up memories, species or missing halves of a rubbing', () => {
    const book = readJournal({
      friends: [
        fish,
        { ...first, gift: 'stone', print: { template: 99999, light: 'both' } },
        { ...second, gift: 'kite', thanked: true },
        { ...first, city: 'xx1_2' },
        { ...first, id: 'pool' },
        { ...first, face: 0.01 },
      ],
      fish: ['crucian'],
      stones: [{ id: 'r0_0', light: 'sun' }],
    });
    expect(book.friends).toHaveLength(3);
    for (const w of book.friends!) {
      expect(w.gift).toBeUndefined();
      expect(w.thanked).toBeUndefined();
      expect(w.specimen).toBeUndefined();
    }
    expect(SOUVENIRS.filter((key) => canMake(readJournal(), key))).toEqual(['knot']);
    expect(canMake(book, 'kite')).toBe(false);
    expect(canMake(book, '__proto__')).toBe(false);
    const seen = readJournal({
      friends: [{ ...first, gift: 'stone', print: { template: 0, light: 'sun' } }],
      stones: book.stones,
    });
    expect(seen.friends?.[0]?.print).toEqual({ template: 0, light: 'sun' });
    expect(
      readJournal({
        friends: [{ ...first, gift: 'stone', print: { template: 0, light: 'both' } }],
        stones: book.stones,
      }).friends?.[0]?.gift,
    ).toBeUndefined();
  });
  it('has three short, distinct voices for each context, stable on rereading', () => {
    const all = new Set<string>();
    for (const kind of ROADS) {
      const lines = new Set(Array.from({ length: 100 }, (_, face) => laneStory(face, kind)));
      expect(lines.size).toBe(3);
      lines.forEach((triplet) => {
        expect(triplet).toHaveLength(3);
        expect(triplet.every((s) => s.length < 25)).toBe(true);
        all.add(triplet.join(''));
      });
    }
    expect(all.size).toBe(24);
  });
});

describe('shared pace', () => {
  for (const rate of [30, 60, 120])
    for (const side of [-1, 1]) {
      it(
        'holds a shoulder at ' + rate + ' Hz, side ' + side + ' and relinquishes movement immediately',
        () => {
          const h = headless(),
            p = h.ctx.player.position;
          h.place(side * 0.5, 0, -2);
          h.held.add('talk');
          const at = new Vector3(),
            walk = new ShoulderWalk(h.ctx, at, 0);
          let angle = 0;
          h.run(
            11,
            (dt) => {
              if (h.ctx.state.clock > 4 && h.ctx.state.clock < 6) angle += (dt * Math.PI) / 4;
              at.x += dt * 1.65 * Math.sin(angle);
              at.z += dt * 1.65 * Math.cos(angle);
              expect(walk.update(dt)).toBe(true);
              const step = companionStep(h.ctx)!;
              expect(step.speed).toBeLessThanOrEqual(3.25);
              expect(Math.hypot(step.x, step.z)).toBeCloseTo(1);
              p.x += step.x * step.speed * dt;
              p.z += step.z * step.speed * dt;
              expect(at.distanceTo(p)).toBeGreaterThan(0.84);
            },
            1 / rate,
          );
          expect(walk.metres).toBeGreaterThan(12);
          expect((at.z - p.z) * side).toBeGreaterThan(0.87);
          expect(at.distanceTo(p)).toBeLessThan(2.1);
          h.held.add('forward');
          expect(companionStep(h.ctx)).toBeUndefined();
          h.held.delete('forward');
          expect(companionStep(h.ctx)).toBeUndefined();
        },
      );
    }
  it('drops in behind the neighbour along a narrow ledge instead of trying to cut the corner', () => {
    const h = headless(),
      p = h.ctx.player.position;
    h.held.add('talk');
    h.physics.ground = (x) => (x > 0.47 ? -4 : 0);
    h.place(0.2, 0, -1.45);
    const at = new Vector3(),
      walk = new ShoulderWalk(h.ctx, at, 0);
    h.run(4, (dt) => {
      at.z += 1.5 * dt;
      expect(walk.update(dt)).toBe(true);
      const step = companionStep(h.ctx)!;
      p.x += step.x * step.speed * dt;
      p.z += step.z * step.speed * dt;
      expect(p.x).toBeLessThan(0.5);
    });
    expect(p.x).toBeCloseTo(0);
  });
  it('cannot earn distance against a wall, during a teleport or while standing still', () => {
    const h = headless();
    h.held.add('talk');
    h.place(0, 0, -1.45);
    const at = new Vector3(),
      walk = new ShoulderWalk(h.ctx, at, 0);
    let stopped = false;
    h.run(1.8, (dt) => {
      if (stopped) return;
      at.z += 1.55 * dt;
      stopped = !walk.update(dt);
    });
    expect(stopped).toBe(true);
    expect(walk.metres).toBe(0);
    const jumped = new ShoulderWalk(h.ctx, at, 0);
    h.place(0, 0, 2);
    expect(jumped.update(0.03)).toBe(false);
  });
});

function lane() {
  const h = headless(),
    { ctx, held, physics } = h;
  Object.assign(ctx.state, { seed: 7, id: 'companions', observing: true });
  cityStates(ctx.state, town.id, town);
  Object.assign(ctx.state.cities.get(town.id)!, { peaceful: true });
  Object.assign(ctx, {
    interactions: { focused: null },
    cities: { entranceOf: (id: string) => (id === town.id ? entrance : undefined), byId: () => town },
    wilderness: land,
  });
  const { x, z } = town.spawn,
    y = groundAt(town, x, z);
  const home = { x, y, z, angle: 0, porch: { x, y, z: z - 1.8, slot: 0 } };
  const scene = Object.setPrototypeOf(ctx.scenes.active, CityScene.prototype) as CityScene;
  const at = new Vector3(x, y, z - 1.9);
  let here = true,
    press = false;
  const step = vi.fn(() => here),
    greet = vi.fn();
  const walk = { at, angle: Math.PI, kind: 'patrol' as const, step };
  const local = { ...neighbour, walk, greet, at };
  Object.assign(scene, {
    ctx,
    layout: town,
    entrance,
    ref: { kind: 'city', id: town.id },
    listener: (_reach: number, who?: Witness) =>
      here && (!who || who.face === local.face) ? local : undefined,
    doorstep: (who: Witness) => (who.id === local.id && who.face === local.face ? home : undefined),
  });
  Object.assign(ctx.input, {
    pressed: (key: string) => key === 'talk' && press,
    consume: (key: string) => {
      if (key !== 'talk' || !press) return false;
      press = false;
      return true;
    },
  });
  physics.ground = () => y;
  h.place(x, y, z);
  const store = new MemoryKeyValue();
  const pages: string[] = [];
  const f = new FieldNotes(ctx, store, (k) => pages.push(k));
  const tick = (dt: number) => {
    ctx.state.clock += dt;
    f.update(dt);
  };
  const start = () => {
    held.add('talk');
    press = true;
    tick(1 / 60);
  };
  const release = () => {
    held.delete('talk');
    tick(1 / 60);
  };
  const stroll = (n: number) =>
    h.run(
      n,
      (dt) => {
        at.z -= 1.55 * dt;
        const p = ctx.player.position;
        const step = companionStep(ctx);
        if (step) h.place(p.x + step.x * step.speed * dt, p.y, p.z + step.z * step.speed * dt);
        f.update(dt);
      },
      1 / 60,
    );
  const enter = () => {
    h.place(x, y, z);
    at.set(x, y, z - 1.9);
  };
  return {
    h,
    ctx,
    home,
    scene,
    pages,
    store,
    f,
    local,
    start,
    release,
    tick,
    stroll,
    enter,
    leave: () => {
      here = false;
    },
  };
}

describe('the player owns the decision to stay', () => {
  it('keeps the lamp a two-tap offer when the speaker was walking', () => {
    const { f, start, release, local } = lane();
    start();
    expect(f.prompt).toContain('长按同行');
    expect(local.greet).not.toHaveBeenCalled();
    release();
    expect(local.greet).toHaveBeenCalledOnce();
    expect(f.book.errand).toBeUndefined();
    start();
    release();
    expect(f.book.errand?.id).toBe(neighbour.id);
    expect(f.book.friends).toBeUndefined();
  });
  it('records the last line only after real shared steps, leaving other guidance alone', () => {
    const { f, start, release, stroll, ctx, local, h, store, enter } = lane();
    f.select('fish');
    expect(leaves(f).some((i) => i.id === 'friend')).toBe(false);
    start();
    stroll(4.8);
    expect(f.company.active).toBe(true);
    expect(f.prompt).toContain(laneStory(77, 'patrol')[1]);
    expect(f.book.friends).toBeUndefined();
    stroll(2.4);
    expect(f.prompt).toContain(laneStory(77, 'patrol')[2]);
    expect(f.book.friends).toHaveLength(1);
    expect(f.fresh).toBe('friend');
    expect(f.book.focus).toBe('fish');
    expect(f.book.errand).toBeUndefined();
    expect(pageFor(f, 'friend', [0, 0]).text).toContain(laneStory(77, 'patrol').join(''));
    release();
    expect(companionStep(ctx)).toBeUndefined();
    expect(f.company.active).toBe(false);
    expect(local.greet).not.toHaveBeenCalled();
    const reloaded = new FieldNotes(ctx, store, () => {});
    expect(reloaded.book.friends).toEqual(f.book.friends);
    expect(reloaded.book.focus).toBe('fish');
    reloaded.dispose();
    enter();
    start();
    stroll(7);
    release();
    expect(f.book.friends).toHaveLength(1);
    expect(h.count('player:attack')).toBe(0);
  });
  it.each([
    'jump',
    'forward',
    'left',
    'sprint',
    'skill',
    'interact',
    'journal',
    'use',
    'secondary',
    'sit',
    'pause',
    'alt',
  ])('immediately yields to %s, even before the journal ticks', (button) => {
    const { h, ctx, f, local, start, release, stroll } = lane();
    start();
    stroll(1.1);
    expect(companionStep(ctx)).toBeDefined();
    h.held.add(button);
    expect(companionStep(ctx)).toBeUndefined();
    stroll(0.2);
    h.held.delete(button);
    release();
    expect(f.company.active).toBe(false);
    expect(f.book.friends).toBeUndefined();
    expect(local.greet).not.toHaveBeenCalled();
  });
  it.each(['crowd', 'scene', 'hit', 'water', 'pause', 'disappear', 'role'])(
    'never hands out a late tap or an unearned note after %s',
    (caseName) => {
      const { h, ctx, f, local, start, leave, release, stroll, scene } = lane();
      start();
      stroll(1.1);
      if (caseName === 'crowd') Object.assign(ctx.player, { grounded: false });
      if (caseName === 'scene') Object.assign(scene, { layout: { ...town, id: 'c10_0' } });
      if (caseName === 'hit') h.combat.hp -= 1;
      if (caseName === 'water') Object.assign(ctx.player, { waterMode: 'swimming' });
      if (caseName === 'pause') ctx.input.suspended = true;
      if (caseName === 'disappear') leave();
      if (caseName === 'role') Object.assign(ctx.state, { observing: false, infectedAt: { kills: 3 } });
      stroll(0.2);
      release();
      expect(f.company.active).toBe(false);
      expect(f.book.friends).toBeUndefined();
      expect(companionStep(ctx)).toBeUndefined();
      expect(local.greet).not.toHaveBeenCalled();
    },
  );
  it('checks identity even for a short tap, and survives opening the journal mid-conversation', () => {
    const { f, start, release, local, stroll, ctx } = lane();
    start();
    local.face++;
    release();
    expect(local.greet).not.toHaveBeenCalled();
    start();
    stroll(1);
    f.company.stop();
    expect(companionStep(ctx)).toBeUndefined();
    release();
    expect(local.greet).not.toHaveBeenCalled();
  });
});

describe('things left at home', () => {
  it('a same-named successor cannot receive or acknowledge a gift', () => {
    const { f, ctx, h, local, home, enter, store } = lane();
    f.book.friends = [{ ...first }];
    const obj = () =>
      chosenObjective(
        f,
        { scene: 'city', drop: null, nextCity: null, visitedCity: true },
        { text: '路', target: null },
      );
    expect(f.company.pin()).toBe(true);
    expect(f.company.visiting?.face).toBe(77);
    h.place(home.x + 30, home.y, home.z);
    expect(obj().target).toMatchObject({ x: home.x, z: home.z });
    expect(f.company.leave('knot')).toBe(false);
    enter();
    expect(obj().target).toBeNull();
    local.face++;
    expect(obj().text).toContain('没寻到');
    expect(f.company.leave('knot')).toBe(false);
    local.face--;
    h.physics.addBox(
      'gate',
      new Vector3(home.x - 1, home.y, home.z - 1),
      new Vector3(home.x + 1, home.y + 2, home.z - 0.84),
    );
    expect(f.company.leave('knot')).toBe(false);
    h.physics.removeGroup('gate');
    ctx.state.observing = false;
    Object.assign(ctx.state, { infectedAt: { kills: 3 } });
    expect(f.company.leave('knot')).toBe(false);
    expect(pageFor(f, 'friend', [0, 0]).actions).not.toContain('visit');
    Object.assign(ctx.state, { infectedAt: null });
    expect(f.company.leave('field')).toBe(false);
    expect(f.company.leave('knot')).toBe(true);
    expect(f.company.leave('knot')).toBe(false);
    expect(f.focus).toBe('auto');
    expect(f.company.answer({ ...neighbour, face: 78 })).toBeUndefined();
    expect(f.company.answer({ ...neighbour, city: 'c50_60' })).toBeUndefined();
    expect(f.book.friends[0]?.thanked).toBeUndefined();
    expect(f.company.answer(neighbour)).toContain('草鞋');
    const reloaded = new FieldNotes(ctx, store, () => {});
    expect(reloaded.book.friends?.[0]).toMatchObject({ gift: 'knot', thanked: true });
    expect(pageFor(reloaded, 'friend', [0, 0]).hint).toContain('草鞋');
    reloaded.dispose();
  });
  it('the fish stays the one actually folded, and a later change to the guide does not recolour it', () => {
    const { f, ctx, store } = lane();
    f.book.friends = [{ ...first }];
    f.select('fish');
    expect(f.company.leave('fish')).toBe(false);
    const leaf = () => pageFor(f, 'friend', [0, 0]);
    expect(leaf().controls).not.toContain('make-fish');
    f.book.fish.push('koi', 'mackerel');
    f.book.paper = 'koi';
    expect(leaf().controls).toContain('make-fish');
    expect(f.company.leave('fish')).toBe(true);
    f.book.paper = 'mackerel';
    f.save();
    const reloaded = new FieldNotes(ctx, store, () => {});
    expect(reloaded.book.fish).toEqual(['koi', 'mackerel']);
    expect(reloaded.book.friends?.[0]?.specimen).toBe('koi');
    expect(reloaded.focus).toBe('fish');
    reloaded.dispose();
  });
  it('keeps an incomplete stone print as it was when given, including after both halves were discovered', () => {
    const { f, ctx, store } = lane();
    const ruin = Array.from({ length: 70 }, (_, i) => ruinInCell(land, i, 0)).find(Boolean)!;
    f.book.friends = [{ ...first }];
    expect(f.company.leave('stone')).toBe(false);
    const row = { id: ruin.id, light: 'moon' as 'moon' | 'both' };
    f.book.stones.push(row);
    expect(f.company.leave('stone')).toBe(true);
    row.light = 'both';
    f.save();
    const reloaded = new FieldNotes(ctx, store, () => {});
    expect(reloaded.book.friends?.[0]?.print).toEqual({ template: ruin.template, light: 'moon' });
    reloaded.dispose();
  });
  it('hides undiscovered crafts and preserves the one held wind', () => {
    const { f } = lane();
    f.book.friends = [{ ...first }];
    expect(f.company.leave('kite')).toBe(false);
    f.book.winds.push(wind);
    expect(f.company.leave('kite')).toBe(true);
    expect(f.book.winds).toEqual([wind]);
  });

  it('handles a large family at one jamb, with no coincident charms, ground intersections or stale geometry', () => {
    const { scene, home, ctx } = lane();
    const root = new Group(),
      material = new MeshBasicMaterial();
    const gifts = new DoorGifts(root, material);
    const book = readJournal();
    book.friends = Array.from({ length: 7 }, (_, i) => ({
      ...first,
      face: i,
      gift: SOUVENIRS[i % 4]!,
      specimen: 'koi',
      print: { template: i % 2, light: 'both' },
    }));
    Object.assign(scene, { doorstep: () => home });
    gifts.update(scene, book, ctx.player.position, 1, true);
    expect(root.children).toHaveLength(7);
    const charms: Box3[] = [];
    const disposed = vi.fn();
    root.updateMatrixWorld(true);
    root.traverse((s) => {
      if (s instanceof Mesh) s.geometry.addEventListener('dispose', disposed);
    });
    for (const mount of root.children) {
      const hanging = mount.children.find((child) => child instanceof Group)!;
      const box = new Box3().setFromObject(hanging, true);
      expect(box.min.y).toBeGreaterThan(home.y + 0.3);
      expect(box.min.z).toBeGreaterThan(home.porch.z);
      expect(charms.some((q) => q.intersectsBox(box))).toBe(false);
      charms.push(box);
    }
    gifts.update(scene, book, ctx.player.position, 1.5, true);
    expect(disposed).not.toHaveBeenCalled();
    Object.assign(scene, { doorstep: () => undefined });
    gifts.update(scene, book, ctx.player.position, 2, true);
    expect(root.children).toHaveLength(0);
    expect(disposed).toHaveBeenCalled();
    gifts.dispose();
    material.dispose();
  });
  it('selects the person we face, disregarding distance to someone just behind us', () => {
    const { ctx, h } = lane();
    h.place(0, 0, 0);
    const spots = [
      { seed: 2, x: 0, y: 0, z: 1.1 },
      { seed: 3, x: 0.12, y: 0, z: -2 },
    ].map((s) => ({ ...s, angle: 0, name: '阿福' }));
    const residents = Object.create(Residents.prototype) as Residents;
    Object.assign(residents, {
      ctx,
      spots,
      topic: () => 'street',
      actors: new Map(
        spots.map((s) => [s, { root: { visible: true, position: new Vector3(s.x, s.y, s.z) } }]),
      ),
      fighters: new Map(spots.map((s) => [s, { alive: true, busy: false, down: false }])),
      visitors: { canSee: () => true },
      strides: new WeakMap(),
      population: () => spots,
    });
    expect(residents.listener(3.6)?.face).toBe(3);
    h.place(0, 0, 0, new Vector3(0, 0, 1));
    expect(residents.listener(3.6)?.face).toBe(2);
    const old = { id: 'resident:2', face: 2 };
    expect(residents.doorstep(old)).toBeDefined();
    ctx.state.infectedPeople.set(old.id, {
      ...ctx.state.infectedPeople.get(old.id)!,
      generation: 1,
      defeated: true,
    });
    expect(residents.doorstep(old)).toBeUndefined();
    expect(residents.listener(3.6, old)).toBeUndefined();
  });
});
describe('one family story, not a line repeated by the whole village', () => {
  it('does not make a neighbour relay a message on a casual greeting, a timeout or a walk away', () => {
    const { f, start, release, tick, leave, local } = lane();
    f.book.errand = { ...neighbour, id: 'resident:26', name: '清禾', face: 26, at: 'well' };
    expect(f.routeLetter('well')).toBe(true);
    const talk = () => {
      start();
      release();
      tick(0.2);
    };
    talk();
    expect(f.book.errand).toMatchObject({ toward: 'well' });
    expect(f.book.errand.reply).toBeUndefined();
    expect(f.prompt).toContain('改请阿福转告');
    tick(7);
    expect(f.prompt).not.toContain('转告');
    talk();
    expect(f.book.errand.reply).toBeUndefined();
    local.face++;
    talk();
    expect(f.book.errand.reply).toBeUndefined();
    f.select('fish');
    talk();
    expect(f.book.errand.reply).toBeUndefined();
    leave();
    tick(0.2);
    expect(f.prompt).not.toContain('转告');
    expect(f.book.errand.reply).toBeUndefined();
  });
  it('waits for a clear second tap before reporting to the original owner', () => {
    const { f, start, release, tick } = lane();
    f.book.errand = { ...neighbour, at: 'well' };
    start();
    release();
    tick(0.2);
    expect(f.prompt).toContain('向阿福回话');
    expect(f.book.errand.reply).toBeUndefined();
    start();
    release();
    expect(f.book.errand.reply).toBe('witness');
    expect(f.book.errand.answeredBy).toBeUndefined();
  });
  it('distinguishes a namesake in the street, in the conversation and in the memory after reload', () => {
    const { f, h, ctx, store, start, release, tick } = lane();
    f.book.errand = { ...neighbour, id: 'resident:26', face: 26, at: 'well', joint: true };
    expect(f.routeLetter('voice')).toBe(true);
    const aim = chosenObjective(
      f,
      { scene: 'city', drop: null, nextCity: null, visitedCity: true },
      { text: '', target: null },
    );
    expect(aim.text).toContain('另一位阿福');
    tick(0.17);
    expect(f.prompt).toContain('另一位阿福');
    start();
    release();
    tick(0.17);
    expect(f.book.errand?.reply).toBeUndefined();
    expect(f.prompt).toContain('请另一位阿福转告');
    start();
    release();
    expect(
      h.log.some(
        (event) =>
          event.type === 'toast' &&
          (event.payload as { text: string }).text.includes('我替你给另一位阿福捎个话'),
      ),
    ).toBe(true);
    expect(
      h.log.some(
        (e) => e.type === 'toast' && (e.payload as { text: string }).text.startsWith('另一位阿福「'),
      ),
    ).toBe(true);
    const restored = new FieldNotes(ctx, store, () => {});
    const page = pageFor(restored, 'light', [0, 0]);
    expect(restored.book.errand).toMatchObject({ reply: 'neighbour', answeredBy: '阿福' });
    expect(page.text).toContain('另一位阿福');
    expect(page.hint).toContain('我和阿福合扎的灯');
    restored.dispose();
  });
  it('lets the player walk away and be the one to invite a different neighbour, including after a reload', () => {
    const { f, ctx, h, local, start, release, tick, store } = lane();
    start();
    release();
    expect(f.book.invitedBy).toEqual(neighbour);
    expect(f.book.errand).toBeUndefined();
    expect(pageFor(f, 'light', [0, 0]).title).toContain('没应下');
    const other = new FieldNotes(ctx, store, () => {});
    expect(other.book.invitedBy).toEqual(neighbour);
    other.dispose();
    tick(8);
    local.face++;
    start();
    release();
    const lines = h.log.filter((e) => e.type === 'toast').map((e) => (e.payload as { text: string }).text);
    expect(lines.some((t) => t.includes('我娘'))).toBe(true);
    expect(lines.at(-1)).not.toContain('我娘');
    tick(0.16);
    expect(f.prompt).toContain('一起扎灯');
    expect(f.book.errand).toBeUndefined();
    start();
    release();
    expect(f.book.invitedBy).toBeUndefined();
    expect(f.book.errand).toMatchObject({ face: 78, joint: true });
    expect(pageFor(f, 'light', [0, 0]).text).toContain('剪个圆');
    const { x, z } = town.square;
    h.place(x, groundAt(town, x, z), z);
    expect(f.hang('well')).toBe(true);
    const reloaded = new FieldNotes(ctx, store, () => {});
    expect(reloaded.book.errand).toMatchObject({ face: 78, joint: true, at: 'well' });
    expect(reloaded.book.invitedBy).toBeUndefined();
    reloaded.dispose();
  });
  it('keeps an ink invitation a water story and never opens the alternate route by accident', () => {
    const e = readJournal({ invitedBy: first, errand: { ...first, id: 'pool', joint: true } });
    expect(e.errand?.joint).toBeUndefined();
    expect(e.invitedBy).toBeUndefined();
  });
});
describe('short conversations', () => {
  it('keeps both people visible without rotating the eye or touching combat aim, then releases the mouse', async () => {
    const { greetResident, stillSpeaking, partner, ConversationView } =
      await import('@/systems/player/conversation');
    const { PerspectiveCamera } = await import('three');
    for (const x of [-0.28, 0.28]) {
      const { ctx, place } = headless();
      place(0, 0, 0);
      const eye = ctx.player.eye.clone(),
        forward = ctx.player.forward.clone(),
        other = new Vector3(x, 0, -1.55);
      greetResident(ctx, other, 6);
      const view = new ConversationView();
      const cam = new PerspectiveCamera(65, 16 / 9, 0.1, 80);
      const offset = new Vector3(),
        aim = new Vector3();
      for (let i = 0; i < 54; i++) {
        ctx.state.clock += 1 / 60;
        stillSpeaking(ctx, other);
        view.place(ctx, eye, offset.set(0.55, 0.42, 3.8), 1 / 60, true);
        cam.position.copy(eye).add(offset);
        view.frame(cam.position, aim.copy(eye).addScaledVector(forward, 45));
        cam.lookAt(aim);
        cam.updateMatrixWorld();
      }
      const a = eye.clone().project(cam),
        b = other.clone().setY(1.52).project(cam);
      expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.16);
      for (const q of [a, b]) {
        expect(Math.abs(q.x)).toBeLessThan(0.75);
        expect(Math.abs(q.y)).toBeLessThan(0.78);
      }
      expect(ctx.player.eye).toEqual(eye);
      expect(ctx.player.forward).toEqual(forward);
      expect(partner(ctx)?.target).toBe(other);
      Object.assign(ctx.input, { peekLook: () => ({ yaw: 0.04, pitch: 0 }) });
      expect(partner(ctx)).toBeUndefined();
      view.place(ctx, eye, offset.set(0.55, 0.42, 3.8), 1 / 60, false);
      expect(offset.x).toBe(0.55);
    }
  });
  it('chooses the open side in a lane, or leaves the view alone against two walls', async () => {
    const { greetResident, partner } = await import('@/systems/player/conversation');
    const { ctx, physics, place } = headless();
    place(0, 0, 0);
    physics.addBox('right', new Vector3(0.72, 0, -1), new Vector3(0.9, 3, 4));
    greetResident(ctx, new Vector3(0, 0, -2), 5);
    expect(partner(ctx)?.side).toBe(-1);
    ctx.state.clock = 1;
    expect(partner(ctx)).toBeUndefined();
    physics.addBox('left', new Vector3(-0.9, 0, -1), new Vector3(-0.72, 3, 4));
    greetResident(ctx, new Vector3(0, 0, -2), 6);
    expect(partner(ctx)).toBeUndefined();
  });
});

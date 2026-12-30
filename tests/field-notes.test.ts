import { describe, it, expect, vi } from 'vitest';
import { RealmTrail } from '@/systems/dungeon/trail';
import { Vector3 } from 'three';
import { triedInkCombat } from '@/shell/objectives';
import { loseInkGrowth } from '@/world/infection';
import { FieldNotes, gatePoint } from '@/shell/journal/field';
import { chosenObjective, beyondGate } from '@/shell/journal/guide';
import { pageFor } from '@/shell/journal/pages';
import { isNight, waitForLight } from '@/systems/clock/field-light';
import { CityScene } from '@/systems/city/city-scene';
import { TUNING } from '@/content/tuning';
import { MemoryKeyValue } from '@/world/store';
import { townDistance, createWilderness } from '@/world/wilderness/generator';
import { layoutCache } from '@/world/net/patch-context';
import { groundAt } from '@/world/city/layout';
import { travelAltar } from '@/world/city/travel-altar';
import { cityStates } from '@/world/state';
import { alignFish, type Thread, witnessTide, keepWatermark, readJournal } from '@/world/journey';
import { calendarClock } from '@/world/climate/calendar';
import { headless } from './support/headless';

const land = createWilderness(7);
const getLayout = layoutCache(land);
const entrance = land.entranceInCell(0, 0)!;
const town = getLayout(entrance.cityId)!;

function village() {
  const h = headless();
  const { ctx } = h;
  Object.assign(ctx.state, { id: 'field-notes', seed: 7, observing: true });
  cityStates(ctx.state, town.id, town);
  const saved = ctx.state.cities.get(town.id)!;
  Object.assign(saved, { completed: false, peaceful: true });
  Object.assign(ctx, { interactions: { focused: null }, wilderness: land, cities: { byId: getLayout } });
  let press = false;
  Object.assign(ctx.input, {
    pressed: (k: string) => press && k === 'talk',
    consume: (k: string) => {
      if (!press || k !== 'talk') return false;
      press = false;
      return true;
    },
  });
  const scene = Object.setPrototypeOf(ctx.scenes.active, CityScene.prototype);
  let local = false;
  const witness = { name: '清禾', id: 'resident:7', face: 7, greet: () => {}, at: new Vector3() };
  Object.assign(scene, {
    ctx,
    ref: { kind: 'city', id: town.id },
    layout: town,
    entrance,
    listener: () => (local ? witness : undefined),
    doorstep: () => undefined,
  });
  const pages: Thread[] = [];
  const store = new MemoryKeyValue();
  const notes = new FieldNotes(ctx, store, (id) => pages.push(id));
  const move = (q: { x: number; z: number }) => h.place(q.x, groundAt(town, q.x, q.z), q.z);
  const key = () => {
    press = true;
    notes.update(0.15);
    press = false;
  };
  const greet = () => {
    move(town.spawn);
    local = true;
    key();
    key();
    local = false;
  };
  return { h, ctx, notes, store, pages, saved, move, key, witness, greet };
}

describe('hands-on field interactions', () => {
  it('can take a red-flag detour without erasing a pinned village or a later decision to roam', () => {
    const { ctx, notes: f, store, move } = village();
    ctx.state.observing = false;
    f.select('front');
    f.book.crossing = { city: town.id, as: 'villager', aim: 'contest' };
    const drop = { scene: { kind: 'wild' as const }, x: town.spawn.x + 500, y: 3, z: town.spawn.z, ink: 18 };
    const facts = { scene: 'city' as const, drop: null, nextCity: null, visitedCity: true };
    const idle = { text: '', target: null };
    move(town.square);
    expect(f.followFlag()).toBe(false);
    ctx.state.drop = drop;
    expect(f.followFlag()).toBe(true);
    const next = chosenObjective(f, facts, idle);
    expect(next.text).toContain('18 墨');
    expect(next.onward).toBe(drop);
    expect(
      town.gates.some((_, i) => {
        const q = gatePoint(town, i);
        return q.x === next.target?.x && q.z === next.target.z;
      }),
    ).toBe(true);
    const again = new FieldNotes(ctx, store, () => {});
    expect(again.returning).toBe(true);
    expect(again.followFlag()).toBe(true);
    expect(again.returning).toBe(false);
    expect(again.book.crossing).toEqual(f.book.crossing);
    again.followFlag();
    expect(ctx.apply({ kind: 'recover' }).ok).toBe(true);
    expect(again.book.redFlag).toBeUndefined();
    expect(again.focus).toBe('front');
    expect(again.book.crossing?.city).toBe(town.id);
    ctx.state.drop = drop;
    again.select('roam');
    again.followFlag();
    again.select('roam');
    expect(again.returning).toBe(false);
    expect(chosenObjective(again, facts, idle)).toEqual(idle);
  });

  it('matches the exact drop, never the flag for an earlier defeat or an empty bag', () => {
    const { ctx, notes: f } = village();
    ctx.state.observing = false;
    const drop = { scene: { kind: 'city' as const, id: town.id }, x: 12, y: 4, z: 9, ink: 17 };
    ctx.state.drop = drop;
    f.followFlag();
    const next = chosenObjective(
      f,
      { scene: 'city', drop, nextCity: null, visitedCity: true },
      { text: '', target: null },
    );
    expect(next.target).toBe(drop);
    ctx.state.drop = { ...drop, x: 13 };
    expect(f.returning).toBe(false);
    ctx.state.drop = { ...drop, ink: 0 };
    expect(f.lostInk).toBeUndefined();
  });

  it('only shows the paper lamp after the second interaction, then illustrates the actual choice', () => {
    const { notes: f, greet, move } = village();
    expect(pageFor(f, 'tide', [0, 0]).art).toContain('河湾边的村子');
    const image = () => pageFor(f, 'light', [0, 0]).art;
    expect(image()).toContain('檐下说话的街坊');
    expect(image()).not.toContain('纸灯');
    greet();
    expect(image()).toContain('双穗');
    move(town.square);
    expect(f.hang('well')).toBe(true);
    expect(image()).toContain('井畔纸灯');
  });
  it('lets a realm-first traveller keep the well and choose whether to set off immediately', () => {
    const { ctx, notes: f, store, move } = village();
    move(town.square);
    const page = () => pageFor(f, 'tide', [0, 0]);
    ctx.state.growth.milestones.push('realm:1:relics');
    witnessTide(f.book, 'sun', town.name);
    witnessTide(f.book, 'pool', '柳坡镇');
    expect(page().actions).not.toContain('系灯');
    expect(f.choose('both')).toBe(false);
    expect(alignFish(f.book, !!f.well, 0, 0)).toBe(true);
    f.select('roam');
    expect(page().actions).toContain('data-act="home"');
    expect(page().actions).toContain('data-act="both"');
    expect(page().hint).toContain('两簇');
    expect(f.choose('both')).toBe(true);
    expect(f.focus).toBe('stone');
    expect(f.book.stoneAim).toBe('new');
    expect(f.choose('both')).toBe(false);
    const after = new FieldNotes(ctx, store, () => {});
    expect(after.book.lamp).toMatchObject({ mode: 'home', city: town.id });
    expect([after.canAnchor, after.canDrift]).toEqual([true, true]);
    expect(after.book.stoneAim).toBe('new');
    expect(page().actions).not.toContain('data-act="both"');
    after.dispose();
  });
  it('opens the chosen well thread instead of executing an earlier lamp errand', () => {
    const { notes: f, greet, move, key, pages } = village();
    greet();
    expect(f.routeLetter('well')).toBe(true);
    f.select('echo');
    move(town.square);
    key();
    expect(pages.at(-1)).toBe('echo');
    expect(f.book.errand?.at).toBeUndefined();
    expect(f.book.errand?.toward).toBe('well');
    f.select('light');
    key();
    expect(pages.at(-1)).toBe('light');
  });
  it('cycles one set of actual trail choices with both the notebook and the well', () => {
    const { ctx, notes: f, move } = village();
    const bar = { hidden: true, dataset: {}, querySelector: () => ({ style: {} }), remove() {} };
    vi.stubGlobal('document', { createElement: () => bar });
    try {
      const trail = new RealmTrail(ctx, [{ name: '钟' }, { name: '日' }, { name: '莲' }], {
        after() {},
      } as unknown as HTMLElement);
      Object.assign(ctx, { dungeons: { active: false, trail, guided: false } });
      Object.assign(ctx.input, { suspended: false });
      const { x, z } = town.square;
      move(town.square);
      const pos = new Vector3(x, groundAt(town, x, z), z);
      const survey = vi.spyOn(trail.atlas, 'clues').mockImplementation(function* () {
        return ([0, 1, 2] as const).map((variant) => ({
          variant,
          id: String(variant),
          seed: 7,
          landmark: '海',
          x: x + 20,
          z,
        }));
      });
      for (const [i, expected] of [0, 1, 2, 0].entries()) {
        if (i === 2) trail.ask(pos);
        else expect(f.listen()).toBe(true);
        trail.update();
        expect(trail.target?.variant).toBe(expected);
      }
      expect(ctx.dungeons?.guided).toBe(true);
      expect(survey).toHaveBeenCalledTimes(1);
      expect(f.listen(2)).toBe(true);
      trail.update();
      expect(trail.target?.variant).toBe(2);
      ctx.state.observing = false;
      ctx.state.drop = { scene: { kind: 'wild' }, x: x + 70, y: 3, z, ink: 25 };
      expect(f.followFlag()).toBe(true);
      trail.detour = f.returning;
      expect(trail.detour).toBe(true);
      const dismiss = vi.spyOn(ctx.input, 'pressed').mockImplementation((k) => k === 'dismissTrail');
      trail.update();
      expect(bar.hidden).toBe(true);
      expect(trail.target?.variant).toBe(2);
      dismiss.mockRestore();
      expect(f.followFlag()).toBe(true);
      trail.detour = f.returning;
      trail.update();
      expect(bar.hidden).toBe(false);
      expect(trail.target?.variant).toBe(2);
      expect(f.followFlag()).toBe(true);
      trail.ask(pos);
      expect(f.returning).toBe(false);
      expect(trail.target?.variant).toBe(0);
      f.select('roam');
      expect(trail.target).toBeUndefined();
      expect(ctx.dungeons?.guided).toBe(false);
      trail.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('makes the well an option after two impressions, while preserving a walk without guidance', () => {
    const { ctx, notes: f, move } = village();
    Object.assign(ctx.cities, { progress: () => 1 });
    const facts = {
      scene: 'city' as const,
      drop: null,
      nextCity: null,
      visitedCity: true,
      traveller: { altar: true, ink: true },
    };
    const fallback = { text: '保持原路', target: null };
    const next = () => chosenObjective(f, facts, fallback);
    move(town.spawn);
    witnessTide(f.book, 'spring', '');
    expect(next()).toBe(fallback);
    witnessTide(f.book, 'sun', town.name);
    expect(next().target).toBe(town.square);
    f.select('roam');
    expect(next().target).toBeNull();
    f.select('auto');
    move(town.square);
    expect(f.focus).toBe('tide');
    expect(next()).toEqual({ text: '', target: null });
    f.book.solved = true;
    f.choose('home');
    move(town.spawn);
    expect(next()).toBe(fallback);
  });
  it('flies twice from the same ground without swapping an active investigation, and puts the line away before a fight', () => {
    const { h, ctx, move, notes: f, store } = village();
    f.select('tide');
    move(town.square);
    const { player } = ctx;
    player.yaw = 1.4;
    player.pitch = -0.31;
    const look = [player.yaw, player.pitch];
    let down = false;
    Object.assign(ctx.input, { held: (key: string) => key === 'talk' && down });
    const fly = (seconds: number) => {
      expect(f.wind.start()).toBe('');
      down = true;
      h.run(seconds, (dt) => f.update(dt));
      down = false;
      f.update(1 / 60);
    };
    fly(1.1);
    expect(f.book.winds).toMatchObject([{ face: 0, place: town.name, high: false }]);
    expect(f.book.ribbon).toBe(0);
    expect(f.wind.wear(1)).toBe(false);
    f.wind.stop();
    expect([player.yaw, player.pitch]).toEqual(look);
    fly(4);
    expect(f.book.winds.at(-1)).toMatchObject({ high: true });
    expect(f.wind.wear(1)).toBe(true);
    f.wind.reading = true;
    const spread = () => pageFor(f, 'fish', [0, 0]);
    const firstReading = spread();
    expect(firstReading.controls).toContain('wind-read-0');
    expect(firstReading.controls).not.toContain('wind-read-2');
    expect(f.wind.turnTo(2)).toBe(false);
    expect(f.wind.turnTo(0)).toBe(true);
    expect(spread().text).not.toEqual(firstReading.text);
    expect(f.book.ribbon).toBe(1);
    f.wind.reading = false;
    player.yaw = -2.82;
    f.wind.stop();
    expect(player.yaw).toBe(-2.82);
    expect(f.wind.start()).toBe('');
    ctx.events.emit('player:attack', { seconds: 0.4 });
    expect(f.wind.flight).toBeUndefined();
    expect(f.book.focus).toBe('tide');
    const copy = new FieldNotes(ctx, store, () => {});
    expect(copy.book.winds).toEqual(f.book.winds);
    expect(copy.book.ribbon).toBe(1);
    expect(copy.wind.wear(1)).toBe(true);
    expect(copy.book.ribbon).toBeUndefined();
    copy.dispose();
    const p = player.position;
    h.physics.addBox(
      'ceiling',
      { x: p.x - 12, y: p.y + 1.82, z: p.z - 12 },
      { x: p.x + 12, y: p.y + 2.5, z: p.z + 12 },
    );
    expect(f.wind.start()).toContain('挂住');
    expect(f.wind.flight).toBeUndefined();
    f.dispose();
  });
  it('aims through each gate until the city scene really ends', () => {
    for (const [i] of town.gates.entries()) {
      const q = gatePoint(town, i),
        out = beyondGate(town, q, q);
      expect(townDistance(entrance, q.x, q.z)).toBe(0);
      expect(townDistance(entrance, out!.x, out!.z)).toBeGreaterThan(1);
      expect(beyondGate(town, town.square, q)).toBeUndefined();
    }
  });
  it('uses the real exit for the realm compass even when the field guide was put away', () => {
    const { ctx, move, notes: f } = village();
    const dest = { x: town.ox - 80, z: town.oz - 390 };
    f.select('roam');
    Object.assign(ctx, { dungeons: { trail: { destination: dest } } });
    move(town.square);
    const facts = {
      scene: 'city' as const,
      drop: null,
      nextCity: null,
      visitedCity: true,
      traveller: { altar: true, ink: true },
    };
    const chosen = chosenObjective(f, facts, { text: '', target: null });
    expect(chosen.onward).toEqual(dest);
    expect(chosen.compass).toBe(true);
    expect(town.gates.map((_, i) => gatePoint(town, i))).toContainEqual(chosen.target);
    Object.assign(ctx.player, { flying: true });
    expect(chosenObjective(f, facts, { text: '', target: null }).target).toEqual(dest);
    Object.assign(ctx.dungeons!.trail, { destination: undefined });
    expect(chosenObjective(f, facts, { text: '', target: null })).toEqual({ text: '', target: null });
  });
  it('restores actual memories after clearing device notes and etches only a nearby well after the gate', () => {
    const { ctx, move, notes: f, store } = village();
    move(town.square);
    const seen = () => JSON.stringify(pageFor(f, 'echo', [0, 0]));
    ctx.events.emit('realm:heard', { variant: 1 });
    expect(f.fresh).toBe('echo');
    expect(seen()).not.toContain('etch-1');
    expect(f.etch(1)).toBe(false);
    ctx.state.growth.milestones.push('realm:1:relics');
    expect(seen()).toContain('etch-1');
    expect(f.memories[1]).toEqual({ mask: 7, cleared: true, relics: 3 });
    expect(f.etch(1)).toBe(true);
    expect(f.etch(1)).toBe(false);
    ctx.state.growth.milestones.push('realm:0:relics');
    expect(f.etch(0)).toBe(false);
    expect(seen()).not.toContain('etch-0');
    expect(f.marks[0]).toMatchObject({ realm: 1, city: town.id, who: 'traveller' });
    expect(new FieldNotes(ctx, store, () => {}).marks).toEqual(f.marks);
    move(town.spawn);
    expect(f.etch(2)).toBe(false);
    ctx.state.growth.milestones.length = 0;
    expect(f.marks).toEqual([]);
    expect(f.recall(1)).toBe(false);
    move(town.square);
    ctx.state.growth.milestones.push('realm:0:relics');
    expect(seen()).not.toContain('etch-0');
    expect(seen()).toContain('旧痕');
    expect(f.book.marks[0]?.realm).toBe(1);
  });
  it.each([0, 1, 2])(
    'only discloses earned marks, and uses the actual first mark for the final line (%s)',
    (first) => {
      const { ctx, notes: f, move } = village();
      move(town.square);
      const other = land
        .entrancesNear(town.ox, town.oz, 4)
        .filter((e) => e.cityId !== town.id)
        .slice(0, 2);
      const towns = [town, ...other.map((e) => getLayout(e.cityId)!)];
      Object.assign(f.book, { lamp: { mode: 'home', city: town.id, village: town.name }, solved: true });
      const book = () => pageFor(f, 'echo', [0, 0]);
      for (let i = 0; i < 3; i++) {
        const realm = (first + i) % 3,
          l = towns[i]!;
        expect(book().title).not.toContain('同一条河');
        expect(book().controls).not.toContain('sail-' + realm);
        cityStates(ctx.state, l.id, l);
        ctx.state.growth.milestones.push('realm:' + realm + ':relics');
        f.book.marks.push({ realm, city: l.id, village: l.name, who: 'traveller', season: i, night: i > 0 });
      }
      const page = book();
      expect(page.title).toContain('同一条河');
      expect(page.text).toContain(town.name + '的春日');
      expect(page.text).toContain(['铃舌', '日轮', '湿脚印'][first]);
      expect(page.controls?.match(/data-act="sail-/g)).toHaveLength(2);
      expect(page.controls).not.toContain('sail-' + first);
      expect(page.actions).toContain('see-tide');
      const far = getLayout(
        land.entrancesNear(town.ox, town.oz, 7).find((e) => !towns.some((t) => t.id === e.cityId))!.cityId,
      )!;
      cityStates(ctx.state, far.id, far);
      expect(
        keepWatermark(f.book, ctx.state, {
          realm: first,
          city: far.id,
          village: far.name,
          season: 3,
          night: true,
          who: 'ink',
        }),
      ).toBe(true);
      Object.assign(f.book, readJournal(JSON.parse(JSON.stringify(f.book))));
      expect(book().text).toEqual(page.text);
      expect(book().controls).toContain('最初，这道水痕在' + town.name);
      expect(book().controls).toContain('sail-' + first);
      expect(f.marks.some((m) => m.city === town.id)).toBe(false);
      ctx.state.growth.milestones.length = 2;
      expect(book().title).not.toContain('同一条河');
    },
  );
  it.each([false, true])(
    'never takes an impression merely by walking, flying, or looking at the chapter (pool first %s)',
    (dark) => {
      const { ctx, notes: f, saved, move, key } = village();
      const altar = travelAltar(town)!;
      move(altar);
      saved.peaceful = !dark;
      f.update(0.17);
      expect(f.prompt).toContain('拓下');
      expect(f.book.rubbings).toEqual([]);
      Object.assign(ctx.player, { flying: true });
      key();
      expect(f.book.rubbings).toEqual([]);
      Object.assign(ctx.player, { flying: false });
      key();
      key();
      expect(f.book.rubbings.map((r) => r.source)).toEqual([dark ? 'pool' : 'sun']);
      saved.peaceful = dark;
      key();
      expect(f.book.rubbings).toHaveLength(2);
      expect(pageFor(f, 'tide', [0, 0]).puzzle).toBeFalsy();
      expect(f.choose('drift')).toBe(false);
      move(town.square);
      expect(pageFor(f, 'tide', [0, 0]).puzzle).toBe(true);
      expect(alignFish(f.book, !!f.well, 0, 0)).toBe(true);
      expect(f.choose('home')).toBe(true);
      expect([f.canAnchor, f.canDrift]).toEqual([true, false]);
      expect(f.choose('drift')).toBe(true);
      expect([f.canAnchor, f.canDrift]).toEqual([false, true]);
      ctx.state.growth.milestones.push('realm:1:relics');
      expect([f.canAnchor, f.canDrift]).toEqual([true, true]);
      expect(ctx.state.observing).toBe(true);
    },
  );
  it('requires a second tap without moving away or letting the offer lapse', () => {
    const { ctx, notes: f, move, key } = village();
    move(town.spawn);
    Object.assign(ctx.scenes.active, {
      listener: () => ({ id: 'resident:0', name: '淮', face: 0, greet: () => {} }),
    });
    key();
    expect(f.book.errand).toBeUndefined();
    ctx.state.clock += 7;
    key();
    expect(f.book.errand).toBeUndefined();
    move(town.square);
    f.update(0.2);
    move(town.spawn);
    key();
    expect(f.book.errand).toBeUndefined();
    key();
    expect(f.book.errand?.name).toBe('淮');
  });
  it('gives the old NPC interaction precedence, supports changing the route and fixes the light only at the chosen gate', () => {
    const { ctx, notes: f, greet, move, pages, key, witness, store } = village();
    Object.assign(ctx.interactions, { focused: { talk: { label: () => '旧对话' } } });
    greet();
    expect(f.book.errand).toBeUndefined();
    Object.assign(ctx.interactions, { focused: null });
    greet();
    expect(f.book.errand?.id).toBe(witness.id);
    move(town.square);
    expect(f.routeLetter('gate')).toBe(true);
    expect(f.hang(0)).toBe(false);
    const goal = () =>
      chosenObjective(
        f,
        { scene: 'city', drop: null, nextCity: null, visitedCity: true },
        { text: '', target: null },
      );
    expect(goal().text).toContain('村门');
    expect(f.routeLetter('well')).toBe(true);
    expect(goal().target).toBe(town.square);
    move(gatePoint(town, 0));
    key();
    expect(pages).toEqual(['light']);
    expect(f.hang('well')).toBe(false);
    expect(f.hang(0)).toBe(true);
    expect(f.hang(0)).toBe(false);
    expect(f.answer()).toBe(false);
    expect(f.routeLetter('gate')).toBe(false);
    expect(f.routeLetter('voice')).toBe(true);
    witness.face++;
    greet();
    expect(f.book.errand).toMatchObject({ at: 0, reply: 'neighbour', answeredBy: '清禾' });
    move(town.square);
    expect(f.answer()).toBe(false);
    expect(new FieldNotes(ctx, store, () => {}).book.errand).toMatchObject({ at: 0, reply: 'neighbour' });
  });
  it('uses another voice when the village no longer has the original resident', () => {
    const { notes: f, greet, move, saved } = village();
    greet();
    move(town.square);
    expect(f.hang('well')).toBe(true);
    saved.peaceful = false;
    expect(f.answer()).toBe(true);
    expect(f.book.errand).toMatchObject({ at: 'well', reply: 'water' });
    expect(f.routeLetter('voice')).toBe(false);
  });
  it('only offers a local wait at a settled well after dark, and keeps play time unchanged', () => {
    const { ctx, notes, move, saved } = village();
    ctx.state.calendarOffset = 14 * 60;
    move(town.square);
    expect(notes.night).toBe(true);
    expect(notes.canWaitAtWell).toBe(true);
    saved.peaceful = false;
    expect(notes.waitForMorning()).toBe(false);
    saved.peaceful = true;
    Object.assign(ctx, { net: {} });
    expect(notes.waitForMorning()).toBe(false);
    Object.assign(ctx, { net: undefined });
    move(town.spawn);
    expect(notes.waitForMorning()).toBe(false);
    move(town.square);
    const before = ctx.state.clock;
    expect(notes.waitForMorning()).toBe(true);
    expect(ctx.state.clock).toBe(before);
    expect(notes.night).toBe(false);
    expect(notes.waitForMorning()).toBe(false);
  });
  it.each(['light', 'roam', 'front', 'spring', 'echo', 'fish'] as const)(
    'does not redirect %s while solving at a well',
    (focus) => {
      const { notes: f, move, ctx, store } = village();
      move(town.square);
      f.book.solved = true;
      f.book.rubbings = [
        { source: 'pool', place: '柳坡镇' },
        { source: 'sun', place: '青原城' },
      ];
      f.select(focus);
      const stream = focus === 'spring' ? { as: f.who } : undefined;
      f.book.stream = stream;
      for (const next of ['drift', 'home'] as const) {
        expect(f.choose(next)).toBe(true);
        expect(f.book.focus).toBe(focus);
        expect(f.book.stream).toBe(stream);
        const reread = new FieldNotes(ctx, store, () => {});
        expect(reread.book.focus).toBe(focus);
        expect(reread.book.lamp?.mode).toBe(next);
        reread.dispose();
      }
      f.dispose();
    },
  );
  it.each(['fish', 'stone', 'knot'] as const)(
    'previews a second %s without changing equipment and remembers only what was sealed',
    (kind) => {
      const { notes: f, greet, move, ctx, store } = village();
      greet();
      move(town.square);
      expect(f.hang('well')).toBe(true);
      expect(f.answer()).toBe(true);
      const b = f.book;
      b.fish = ['trout', 'koi'];
      b.paper = 'koi';
      b.glints = [{ fish: 'trout', place: '朝露原', season: 0, night: true }];
      b.winds = [
        { face: 0, high: false, direction: 0, sky: 0, night: false, season: 0, place: '青港' },
        { face: 1, high: true, direction: 5, sky: 3, night: true, season: 1, place: '柳坡镇' },
      ];
      b.ribbon = 0;
      b.stones = [
        { id: 'r23_51', light: 'both' },
        { id: 'r4_22', light: 'moon' },
        { id: 'r2_38', light: 'both' },
      ];
      f.select('roam');
      const page = () => pageFor(f, 'light', [0, 0]);
      expect(page().actions).toContain('挑一幅鱼画');
      expect(f.enclosures(kind)).toHaveLength(2);
      expect(f.carry(kind, 2)).toBe(false);
      f.picking = { kind, index: 0 };
      expect(page().caption).toContain('1 / 2');
      f.turnEnclosure(-1);
      expect(page().caption).toContain('2 / 2');
      if (kind === 'fish') expect(page().art).toContain('荷灯下的金边鱼画');
      expect(b.letter).toBeUndefined();
      expect(new FieldNotes(ctx, store, () => {}).picking).toBeUndefined();
      expect(f.carry(kind, f.picking?.index)).toBe(true);
      expect(f.picking).toBeUndefined();
      expect(f.focus).toBe('roam');
      expect([b.paper, b.ribbon]).toEqual(['koi', 0]);
      const expected = { fish: { fish: 'trout', gold: true }, stone: { stone: 'r23_51' }, knot: { tie: 3 } };
      expect(b.letter).toEqual(expected[kind]);
      expect(f.fold('koi')).toBe(true);
      expect(f.wind.wear(0)).toBe(true);
      expect(new FieldNotes(ctx, store, () => {}).book.letter).toEqual(expected[kind]);
      expect(JSON.stringify(page())).not.toContain('我沿着金线');
      f.dispose();
    },
  );
  it('does not gild a letter retrospectively or invent an undrawn lamp sketch', () => {
    const { notes: f, greet, move } = village();
    greet();
    move(town.square);
    f.hang('well');
    f.answer();
    f.book.fish.push('minnow');
    expect(f.carry('fish')).toBe(true);
    const saved = readJournal({ ...f.book, letter: { fish: 'minnow', gold: true } });
    expect(saved.letter).toEqual({ fish: 'minnow' });
    f.book.glints = [{ fish: 'minnow', place: '朝露原', season: 0, night: false }];
    expect(readJournal(f.book).letter).toEqual({ fish: 'minnow' });
    f.dispose();
  });
  it.each(['plain', 'fish', 'stone', 'knot'] as const)(
    'carries one %s letter between real wells and opens it only back at the lamp',
    (enclosure) => {
      const { ctx, notes: f, move, greet, h, store } = village();
      const enter = (l: typeof town) => {
        Object.assign(ctx.scenes.active, { layout: l, ref: { kind: 'city', id: l.id } });
        h.place(l.square.x, groundAt(l, l.square.x, l.square.z), l.square.z);
      };
      greet();
      move(town.square);
      expect(f.carry(enclosure)).toBe(false);
      expect(f.hang('well')).toBe(true);
      expect(f.answer()).toBe(true);
      expect(f.carry('fish')).toBe(false);
      expect(f.carry('stone')).toBe(false);
      expect(f.carry('knot')).toBe(false);
      f.book.winds.push({
        face: 0,
        high: false,
        direction: 3,
        sky: 0,
        season: 1,
        night: false,
        place: '云港',
      });
      f.book.ribbon = 0;
      expect(pageFor(f, 'light', [0, 0]).actions).toContain('系一段稻浪短穗');
      f.book.fish.push('koi');
      f.book.stones.push({ id: 'r23_51', light: 'both' });
      f.select('roam');
      expect(f.carry(enclosure)).toBe(true);
      expect(f.wind.wear(0)).toBe(true);
      expect(f.book.ribbon).toBeUndefined();
      expect(f.book.letter?.tie).toBe(enclosure === 'knot' ? 0 : undefined);
      expect(f.focus).toBe('roam');
      expect(f.carry('plain')).toBe(false);
      expect(f.deliver()).toBe(false);
      expect(f.unfold()).toBe(false);
      const other = land.entrancesNear(town.ox, town.oz, 4).find((e) => e.cityId !== town.id)!;
      const otherTown = getLayout(other.cityId)!;
      enter(otherTown);
      expect(f.recipient?.id).toBe('well');
      expect(f.deliver()).toBe(true);
      expect(f.focus).toBe('roam');
      const reply = () => pageFor(f, 'light', [0, 0]);
      expect(reply().art).toContain('未拆的信');
      expect(JSON.stringify(reply())).not.toMatch(/两尾|折成|小纸鱼/);
      expect(f.deliver()).toBe(false);
      expect(f.unfold()).toBe(false);
      expect(f.pair()).toBe(false);
      expect(f.routeReply(true)).toBe(false);
      cityStates(ctx.state, otherTown.id, otherTown);
      f.book.solved = true;
      f.book.rubbings = [
        { source: 'sun', place: '甲' },
        { source: 'pool', place: '乙' },
      ];
      f.book.lamp = { mode: 'home', city: town.id, village: town.name };
      expect(f.letterPassage).toBe('recall');
      expect(reply().actions).toContain('循井回');
      expect(f.routeReply(true)).toBe(true);
      expect(new FieldNotes(ctx, store, () => {}).book.letter?.viaWell).toBe(true);
      f.book.lamp.city = otherTown.id;
      expect(f.letterPassage).toBeUndefined();
      ctx.state.growth.milestones.push('realm:0:relics');
      f.book.marks.push({
        realm: 0,
        city: town.id,
        village: town.name,
        who: 'traveller',
        season: 1,
        night: true,
      });
      expect(f.letterPassage).toBe('sail-0');
      expect(f.routeReply(false)).toBe(true);
      expect(f.book.letter?.viaWell).toBeUndefined();
      expect(new FieldNotes(ctx, store, () => {}).book.letter).toMatchObject({
        to: { id: 'well', city: otherTown.id },
      });
      enter(town);
      expect(f.unfold()).toBe(true);
      expect(reply().art).toContain('两尾');
      expect(reply().caption).toContain(otherTown.name);
      expect(f.unfold()).toBe(false);
      expect(f.book.letter?.paired).toBe(true);
      expect(f.pair()).toBe(true);
      expect(new FieldNotes(ctx, store, () => {}).book.letter).toMatchObject({ opened: true, paired: false });
      expect(f.book.letter?.fish).toBe(enclosure === 'fish' ? 'koi' : undefined);
      expect(f.book.letter?.stone).toBe(enclosure === 'stone' ? 'r23_51' : undefined);
      expect(new FieldNotes(ctx, store, () => {}).book.letter?.tie).toBe(
        enclosure === 'knot' ? 0 : undefined,
      );
    },
  );
  it('validates a crossing again after the map loads and if ownership changes mid-fade', () => {
    const { ctx, notes: f, move, saved } = village();
    ctx.state.observing = false;
    move(town.square);
    const home = land.entrancesNear(town.ox, town.oz, 4).find((e) => e.cityId !== town.id)!;
    const l = getLayout(home.cityId)!;
    cityStates(ctx.state, l.id, l);
    const other = ctx.state.cities.get(l.id)!;
    Object.assign(other, { completed: true, peaceful: false });
    Object.assign(f.book, { solved: true, lamp: { city: l.id, mode: 'home', village: l.name } });
    let ready = false,
      asked = false;
    Object.assign(ctx.cities, {
      entranceOf: () => home,
      byId: () => (ready ? l : undefined),
      isPending: () => !ready,
      prefetch: () => {
        asked = true;
      },
    });
    let get: Parameters<typeof ctx.scenes.travelNear>[0] | undefined;
    ctx.scenes.travelNear = (fn, source) => {
      expect(source).toBe('well');
      get = fn;
      return true;
    };
    expect(f.recall()).toBe(true);
    expect(get!()).toBeUndefined();
    expect(asked).toBe(true);
    ready = true;
    expect(get!()?.pos.x).toBe(l.square.x);
    other.completed = false;
    expect(get!()).toBe(null);
    other.completed = true;
    saved.peaceful = false;
    expect(get!()).toBe(null);
    saved.peaceful = true;
    move(town.spawn);
    expect(get!()).toBe(null);
  });
});

it('reaches the other light all year without moving the gameplay clock or a shared calendar', () => {
  const { ctx } = headless();
  const { state } = ctx;
  for (let i = 0; i < 192; i++) {
    const now = TUNING.day.length * (TUNING.season.days * Math.floor(i / 48) + (i % 48) / 48);
    state.clock = now;
    state.calendarOffset = 0;
    expect(waitForLight(ctx)).toBe(true);
    expect(isNight(calendarClock(state))).not.toBe(isNight(now));
    expect(state.clock).toBe(now);
    expect(state.calendarOffset).toBeLessThan(TUNING.day.length);
    const delta = state.calendarOffset;
    expect(waitForLight({ state, net: {} as NonNullable<typeof ctx.net> })).toBe(false);
    expect(state.calendarOffset).toBe(delta);
  }
});

describe('local defeat in a settlement', () => {
  it.each([{ melee: true }, { inkMonster: true }])('protects the first wild defeat from %j', (source) => {
    const h = headless();
    h.combat.damagePlayer(9999, new Vector3(1, 0, 0), source);
    h.run(40, (dt) => h.combat.update(dt));
    expect(h.combat.awaitingRise).toBe(true);
    expect(h.combat.alive).toBe(false);
    expect(h.combat.retreat).toBeUndefined();
    expect(h.count('player:died')).toBe(1);
  });
  it.each(['rise', 'withdraw'])(
    'waits in hostile territory, even through an idle minute, until %s',
    (choice) => {
      const { ctx, h, saved } = village();
      ctx.state.observing = false;
      ctx.state.growth.xp = 46;
      ctx.state.inventory.ink = 50;
      saved.peaceful = false;
      const tick = (t: number) => h.combat.update(t);
      let leave = 0,
        pressed = '';
      ctx.scenes.enterWild = () => {
        leave++;
      };
      Object.assign(ctx.input, { consume: (key: string) => key === pressed });
      h.combat.damagePlayer(10000);
      const drop = ctx.state.drop,
        xp = ctx.state.growth.xp;
      expect(drop).toBeTruthy();
      expect(xp).toBeLessThan(46);
      h.run(61, tick);
      expect(h.combat.awaitingRise).toBe(true);
      expect(h.combat.alive).toBe(false);
      expect(h.combat.damagePlayer(10000)).toBe(0);
      expect(ctx.state.growth.xp).toBe(xp);
      expect(h.count('player:died')).toBe(1);
      pressed = choice;
      Object.assign(ctx.input, { suspended: true });
      h.run(2, tick);
      expect(h.combat.alive).toBe(false);
      Object.assign(ctx.input, { suspended: false });
      tick(0.02);
      expect(h.combat.alive).toBe(true);
      expect(h.combat.awaitingRise).toBe(false);
      expect(ctx.state.drop).toEqual(drop);
      expect(leave).toBe(Number(choice === 'withdraw'));
      expect(h.combat.damagePlayer(10000)).toBe(0);
    },
  );
  it('holds a second defeat in the wild without giving a teleport or skipping the recovery pause', () => {
    const { ctx, combat, run } = headless();
    const tick = (t: number) => combat.update(t);
    let press = false;
    Object.assign(ctx.input, { consume: (k: string) => press && k === 'rise' });
    combat.damagePlayer(10000);
    run(7, tick);
    expect(combat.alive).toBe(true);
    combat.damagePlayer(10000);
    expect(combat.retreat).toBeUndefined();
    expect(combat.awaitingRise).toBe(true);
    run(0.2, tick);
    press = true;
    tick(0.01);
    press = false;
    expect(combat.alive).toBe(false);
    run(33, tick);
    expect(combat.alive).toBe(true);
    combat.damagePlayer(10000);
    expect(combat.awaitingRise).toBe(false);
  });
  it.each(['down', 'grace', 'stay', 'online', 'arena'] as const)(
    'handles %s without moving a drop or giving a second heal',
    (when) => {
      const { ctx, h } = village();
      ctx.state.observing = false;
      h.place(7, 2, 1);
      ctx.state.inventory.ink = 42;
      let leave = 0,
        press = false;
      ctx.scenes.enterWild = () => {
        leave++;
      };
      Object.assign(ctx.input, { consume: (key: string) => key === 'withdraw' && press });
      if (when === 'online') Object.assign(ctx, { net: { me: 7 } });
      if (when === 'arena') Object.assign(ctx, { arena: { inside: true } });
      h.combat.damagePlayer(10000, new Vector3());
      const local = when !== 'online' && when !== 'arena';
      expect(h.combat.retreat).toBe(local ? 'available' : undefined);
      const dropped = ctx.state.drop;
      press = when !== 'stay' && when !== 'grace';
      h.run(1.4, (t) => h.combat.update(t));
      if (when === 'grace') {
        h.combat.hp = 71;
        press = true;
        h.combat.update(0.01);
        expect(h.combat.hp).toBe(71);
      }
      expect(leave).toBe(Number(when === 'down' || when === 'grace'));
      h.run(3, (t) => h.combat.update(t));
      expect(h.combat.retreat).toBeUndefined();
      expect(ctx.state.drop).toEqual(dropped);
      expect(leave).toBe(Number(when === 'down' || when === 'grace'));
    },
  );
});

it('does not follow an old order into a friendly settlement or across a change of sides', () => {
  const { ctx, notes: f } = village();
  let bright = false;
  const e = land.entrancesNear(town.ox, town.oz, 4).find((e) => e.cityId !== town.id)!;
  const target = getLayout(e.cityId)!;
  Object.assign(ctx.cities, {
    entranceOf: () => e,
    nameOf: () => target.name,
    progress: () => (bright ? 1 : 0),
  });
  expect(f.goTo(e.cityId, 'contest')).toBe(false);
  ctx.state.observing = false;
  const leaf = pageFor(f, 'front', [0, 0]);
  expect(leaf.actions).toContain('pick-road');
  expect(leaf.actions).not.toContain('循此线索');
  expect(f.book.crossing).toBeUndefined();
  expect(f.goTo(e.cityId, 'contest')).toBe(true);
  const route = () =>
    chosenObjective(
      f,
      { scene: 'city', drop: null, nextCity: null, visitedCity: true },
      { text: 'fallback', target: null },
    );
  expect(route().text).toContain(target.name);
  bright = true;
  expect(route().target).toBe(null);
  expect(route().text).toContain('已安稳');
  ctx.events.emit('city:completed', {
    city: e.cityId,
    name: target.name,
    owner: 'villager',
    outcome: 'victory',
    at: new Vector3(),
  });
  expect(f.book.entries.at(-1)?.village).toEqual(target.name);
  Object.assign(ctx.state, { infectedAt: { kills: 0 } });
  expect(route().text).toBe('fallback');
});

it('checks old reports at the actual altar without overwriting a former victory', () => {
  const { ctx, notes: f, saved, pages, key, move } = village();
  ctx.state.observing = false;
  Object.assign(ctx.cities, {
    // Match CityRegistry's nonblocking lookups. Only the visited town is
    // loaded here; asking for a route must not build every nearby layout.
    byId: (id: string) => (id === town.id ? town : undefined),
    entranceOf: (id: string) => (id === town.id ? entrance : undefined),
    nameOf: (e: typeof entrance) => (e.cityId === town.id ? town.name : null),
    progress: () => Number(saved.peaceful || saved.completed),
  });
  const altar = travelAltar(town)!;
  ctx.events.emit('city:completed', {
    city: town.id,
    name: town.name,
    owner: 'villager',
    outcome: 'victory',
    at: new Vector3(),
  });
  expect(f.book.entries[0]?.owner).toBe('villager');
  expect(f.goTo(town.id, 'contest')).toBe(false);
  expect(f.justRestored).toBe(true);
  ctx.events.emit('scene:entered', { ref: { kind: 'wild' }, name: '野外' });
  ctx.events.emit('scene:entered', { ref: { kind: 'city', id: town.id }, name: town.name });
  expect(f.justRestored).toBe(false);
  expect(f.goTo(town.id, 'visit')).toBe(true);
  saved.peaceful = false;
  move(town.spawn);
  f.update(0.2);
  expect(f.book.entries[0]?.after).toBeUndefined();
  const chapter = () => pageFor(f, 'front', [0, 0]);
  expect(chapter().controls).toContain('已易主');
  expect(chapter().controls).toContain('go-visit-' + town.id);
  move(altar);
  key();
  expect(pages.at(-1)).toBe('front');
  expect(f.book.entries[0]).toMatchObject({ owner: 'villager', outcome: 'victory', after: { owner: 'ink' } });
  expect(chapter().title).toBe('再到' + town.name);
  expect(chapter().text).toContain('重访');
  expect(f.book.crossing).toBeUndefined();
  ctx.events.emit('city:completed', {
    city: town.id,
    name: town.name,
    owner: 'ink',
    outcome: 'loss',
    at: new Vector3(),
  });
  expect(chapter().controls?.match(/go-visit-/g)).toHaveLength(1);
  expect(f.book.entries[0]?.owner).toBe('villager');
});
it('keeps the vigil in the personal account and yields T to other scenes after one response', () => {
  const { ctx, notes: f, saved, move, key, store } = village();
  const at = travelAltar(town)!;
  ctx.state.infectedAt = { ...at, scene: { kind: 'city', id: town.id } };
  ctx.state.observing = false;
  saved.peaceful = false;
  move(at);
  f.select('front');
  ctx.events.emit('city:completed', {
    city: town.id,
    name: town.name,
    owner: 'ink',
    outcome: 'victory',
    vigil: true,
    at: new Vector3(),
  });
  f.update(0.15);
  expect(f.prompt).toContain('金漆');
  key();
  f.update(0.15);
  expect(f.prompt).toContain('拓下');
  expect(f.justRestored).toBe(false);
  f.dispose();
  const after = new FieldNotes(ctx, store, () => {});
  expect(after.book.entries.at(-1)).toMatchObject({ city: town.id, vigil: true, listened: true });
  after.update(0.15);
  expect(after.prompt).not.toContain('金漆');
  after.dispose();
});
it('remembers a first infection through a fall, without giving back the lost growth', () => {
  const form = { scene: { kind: 'wild' as const }, x: 2, y: 0, z: 5 };
  expect(triedInkCombat({ infectedAt: form })).toBe(false);
  expect(triedInkCombat({ infectedAt: { ...form, kills: 1 } })).toBe(true);
  const fallen = loseInkGrowth({ ...form, kills: 1, infections: 1 });
  expect(fallen).toMatchObject({ kills: 0, infections: 1, lostStacks: 1 });
  expect(triedInkCombat({ infectedAt: fallen })).toBe(true);
  expect(triedInkCombat({ infectedAt: null })).toBe(false);
});

import { describe, expect, it } from 'vitest';
import { type CitySave, createWorldState } from '@/world/state';
import { applyPatch, type PatchContext } from '@/world/patch';
import { XP } from '@/content/progression';
import { loseHumanGrowth, validGrowth } from '@/world/progression';
import { createWilderness } from '@/world/wilderness/generator';
import { RUINS } from '@/content/templates';
import { CONTINENTS } from '@/world/planet/geography';
import { MemoryKeyValue } from '@/world/store';
import {
  type Witness,
  keepWatermark,
  knowsRealm,
  readJournal,
  witnessTide,
  alignFish,
  hasLamp,
  focusOf,
  traceStone,
  sameWitness,
  canReturn,
  seekRuin,
  continentCounts,
  nextContinent,
} from '@/world/journey';
import { knownRelics, loadRealmProgress, saveRealmProgress } from '@/shell/hints';
import { FieldNotes } from '@/shell/journal/field';
import { leaves, pageFor } from '@/shell/journal/pages';
import { names } from '@/systems/dungeon/relic';
import { REALMS } from '@/systems/dungeon/dungeons';
import { SIGHTS } from '@/content/realm-sights';
import { headless } from './support/headless';

const village = (completed = false, peaceful = false): CitySave => ({
  completed,
  peaceful,
  fingerprint: null,
  monsterFingerprint: null,
  states: new Uint8Array(),
  defeated: new Uint8Array(),
  restoredAt: null,
});
const witness: Witness = { id: 'resident:7', face: 7, city: 'c2_-5', village: '雨亭', name: '山伯' };
const lamp = { mode: 'home' as const, city: 'c2_-5', village: '雨亭' };

describe('field journal', () => {
  it.each(['pool', 'spring'] as const)(
    'accepts %s first, and never counts a second dark impression as the sun',
    (source) => {
      const b = readJournal();
      expect(witnessTide(b, source, '石涧')).toBe(true);
      expect(witnessTide(b, 'pool', '鹭川')).toBe(false);
      expect(witnessTide(b, 'spring', '泉边')).toBe(false);
      expect(alignFish(b, true, 0, 0)).toBe(false);
      expect(witnessTide(b, 'sun', '雨亭')).toBe(true);
      expect(focusOf(b, 'traveller')).toBe('tide');
      expect(focusOf(b, 'ink')).toBe('auto');
      expect(alignFish(b, false, 0, 0)).toBe(false);
      for (const offsets of [
        [1, 1],
        [-1, 0],
        [1, -2],
        [0, 2],
      ])
        expect(alignFish(b, true, offsets[0]!, offsets[1]!)).toBe(false);
      expect(alignFish(b, true, 0, 0)).toBe(true);
      expect(alignFish(b, true, 0, 0)).toBe(false);
      expect(hasLamp(b, 'home', true)).toBe(false);
      b.lamp = lamp;
      expect(hasLamp(b, 'home', false)).toBe(true);
      expect(hasLamp(b, 'drift', false)).toBe(false);
      expect(hasLamp(b, 'drift', true)).toBe(true);
      expect(readJournal(JSON.parse(JSON.stringify(b)))).toMatchObject(b);
    },
  );
  it('keeps one movable seal per earned realm, with a distinct village on each bank', () => {
    const b = readJournal();
    const state = createWorldState('seal', 7);
    const a = { realm: 1, city: 'c2_-5', village: '雨亭', season: 0, night: true, who: 'traveller' as const };
    const d = { ...a, city: 'c3_-1', village: '松原城' };
    state.cities.set(a.city, village());
    expect(keepWatermark(b, state, a)).toBe(false);
    state.growth.milestones.push('realm:1:relics', 'realm:2:relics', 'realm:8:relics');
    expect(knowsRealm(state, 8)).toBe(false);
    expect(keepWatermark(b, state, a)).toBe(true);
    expect(keepWatermark(b, state, { ...a, realm: 2 })).toBe(false);
    expect(keepWatermark(b, state, d)).toBe(false);
    expect(b.marks).toEqual([a]);
    state.cities.set(d.city, village(true));
    expect(keepWatermark(b, state, d)).toBe(true);
    expect(keepWatermark(b, state, { ...a, realm: 2 })).toBe(true);
    expect(readJournal(JSON.parse(JSON.stringify(b))).marks).toEqual([d, { ...a, realm: 2 }]);
    expect(readJournal(b).firstMarks).toEqual([a, { ...a, realm: 2 }]);
    expect(readJournal({ marks: [d], firstMarks: [{ ...a, realm: 2 }] }).firstMarks).toBeUndefined();
    expect(readJournal({ marks: [d], firstMarks: [{ ...a, season: 9 }] }).firstMarks).toBeUndefined();
    expect(readJournal({ marks: [{ ...a, season: 8 }, d, { ...a, realm: 1 }] }).marks).toEqual([d]);
    expect(readJournal({ marks: [null, {}, 'x'] }).marks).toEqual([]);
  });
  it('remembers gate zero and the actual witness, not a replacement with the same name or home', () => {
    const b = readJournal({ errand: { ...witness, at: 0, reply: 'witness' } });
    expect(b.errand).toEqual({ ...witness, at: 0, reply: 'witness' });
    expect(sameWitness(b.errand!, witness)).toBe(true);
    for (const changed of [{ face: 19 }, { city: 'c2_3' }, { id: 'resident:6' }])
      expect(sameWitness(b.errand!, { ...witness, ...changed })).toBe(false);
    expect(readJournal({ errand: { ...witness, at: 6, reply: 'water' } }).errand).toEqual(witness);
  });
  it('recovers damaged records without revealing unwitnessed sites or inventing a lamp', () => {
    for (const value of [null, {}, 42, [], [1], true, 'broken'])
      expect(readJournal(value)).toMatchObject({ focus: 'auto', solved: false, rubbings: [] });
    const bad = readJournal({
      lamp,
      solved: true,
      rubbings: [null, { source: 'pool' }, { source: 'spring' }],
      stones: [{ id: 'c-2_0', light: 'moon' }],
      fish: ['koi', undefined, 'koi', 'eel'],
      realms: [3, -1, 0, 0, null],
      focus: 'toString',
    });
    expect(bad).toMatchObject({ solved: false, fish: ['koi'], realms: [0], stones: [], focus: 'auto' });
    expect(bad.lamp).toBeUndefined();
    expect(bad.rubbings).toHaveLength(1);
  });
  it('requires the same place in opposing light and keeps the first complete pair', () => {
    const b = readJournal();
    expect(traceStone(b, 'r1_-1', true)).toBe(true);
    expect(traceStone(b, 'r1_-1', true)).toBe(false);
    expect(traceStone(b, 'r2_-1', false)).toBe(true);
    expect(b.stones.some((r) => r.light === 'both')).toBe(false);
    expect(traceStone(b, 'r1_-1', false)).toBe(true);
    expect(traceStone(b, 'r1_-1', true)).toBe(false);
    for (let i = 3; i < 50; i++) traceStone(b, 'r' + i + '_0', true);
    expect(b.stones.length).toBe(32);
    expect(readJournal(b).stones[0]).toEqual({ id: 'r1_-1', light: 'both' });
  });
  it('requires live village control on both shores once a side has been chosen', () => {
    const s = createWorldState('visit', 42);
    s.cities.set('a', village(true));
    expect(canReturn(s, 'a', 'b')).toBe(false);
    s.cities.set('b', village());
    expect(canReturn(s, 'a', 'a')).toBe(false);
    expect(canReturn(s, 'a', 'b')).toBe(true);
    s.observing = false;
    expect(canReturn(s, 'a', 'b')).toBe(false);
    s.cities.get('b')!.peaceful = true;
    expect(canReturn(s, 'a', 'b')).toBe(true);
    s.infectedAt = { x: 0, y: 0, z: 0, kills: 0, scene: { kind: 'wild' } };
    expect(canReturn(s, 'a', 'b')).toBe(false);
    s.cities.set('a', village());
    s.cities.set('b', village());
    expect(canReturn(s, 'a', 'b')).toBe(true);
  });
  it('keeps the two personal notebooks apart and releases event listeners', () => {
    const kv = new MemoryKeyValue();
    const { ctx } = headless();
    const init = () => new FieldNotes(ctx, kv, () => {});
    const f = init();
    f.book.errand = witness;
    f.select('roam');
    ctx.events.emit('realm:heard', { variant: 1 });
    ctx.events.emit('realm:heard', { variant: 1 });
    f.dispose();
    ctx.events.emit('realm:heard', { variant: 2 });
    expect(init().book).toMatchObject({ focus: 'roam', errand: witness, realms: [1] });
    const other = headless().ctx;
    Object.assign(other.state, { seed: 2 });
    expect(new FieldNotes(other, kv, () => {}).book).toMatchObject({ focus: 'auto', realms: [] });
  });
  it('only exposes a personal observation after the matching event, with no effect on progression', () => {
    const { ctx } = headless();
    const kv = new MemoryKeyValue();
    const f = new FieldNotes(ctx, kv, () => {});
    const page = () => JSON.stringify(pageFor(f, 'echo', [0, 0]));
    const before = JSON.stringify(ctx.state.growth);
    ctx.events.emit('realm:sight', { variant: 2 });
    expect(f.book.sights).toBeUndefined();
    ctx.events.emit('realm:heard', { variant: 0 });
    for (const s of SIGHTS) expect(page()).not.toContain(s.line);
    ctx.events.emit('realm:sight', { variant: 0 });
    ctx.events.emit('realm:sight', { variant: 0 });
    expect(f.book.sights).toEqual([0]);
    expect(f.unreadSight).toBe(0);
    expect(page()).toContain(SIGHTS[0].line);
    expect(page()).not.toContain(SIGHTS[0].water);
    expect(page()).not.toContain(SIGHTS[1].line);
    expect(JSON.stringify(ctx.state.growth)).toBe(before);
    expect(readJournal({ realms: [0], sights: [1, 2, '0', -1, 0, 0] }).sights).toEqual([0]);
    f.dispose();
    const restored = new FieldNotes(ctx, kv, () => {});
    expect(restored.book.sights).toEqual([0]);
    expect(restored.unreadSight).toBeUndefined();
    restored.dispose();
  });
  it('does not name unheard realms or unsighted relics, even when a legacy save has totals', () => {
    const { ctx } = headless();
    Object.assign(ctx.state, { id: 'fog-of-memory', observing: true });
    const f = new FieldNotes(ctx, new MemoryKeyValue(), () => {});
    expect(leaves(f).map((i) => i.id)).toEqual(['tide', 'light', 'fish']);
    saveRealmProgress(f.key, 2, false, 2);
    expect(knownRelics(loadRealmProgress(f.key)[2])).toBe(0);
    const page = () => JSON.stringify(pageFor(f, 'echo', [0, 0]));
    for (const name of names.flat()) expect(page()).not.toContain(name);
    for (const r of REALMS.slice(0, 2)) expect(page()).not.toContain(r.name);
    saveRealmProgress(f.key, 2, false, 1, 4);
    expect(page()).toContain(names[2][2]);
    expect(page()).not.toContain(names[2][0]);
    expect(saveRealmProgress(f.key, 2, false, 1, 1)).toMatchObject({ relics: 2, mask: 5 });
    expect(saveRealmProgress(f.key, 2, true, 1, 2)).toMatchObject({ relics: 3, mask: 7, cleared: true });
    expect(knownRelics({ cleared: true, relics: 3 })).toBe(7);
    f.dispose();
  });
});

describe('a living world', () => {
  it('uses the same accounting for both sides, and skips completed continents', () => {
    const [a, b, c, d] = CONTINENTS.map((r) => r.name);
    const map = new Map([
      [a!, 3],
      [b!, 3],
      [c!, 2],
      [d!, 3],
    ]);
    expect(nextContinent(map, b!)).toBe(c);
    expect(nextContinent(map, d!)).toBe(c);
    map.set(c!, 3);
    expect(nextContinent(map, d!)).toBeUndefined();
    const planet = { region: () => ({ name: a }) } as unknown as ReturnType<
      typeof createWilderness
    >['planet'];
    const state = createWorldState('counter', 3);
    state.cities.set('c4_4', village(true));
    state.cities.set('c1_2', village(false, true));
    state.cities.set('c1_1', village());
    expect(continentCounts(state, planet, []).get(a!)).toBe(1);
    state.infectedAt = { x: 0, y: 0, z: 0, kills: 0, scene: { kind: 'wild' } };
    const ids = ['c1_1', 'c1_1', 'c4_4', 'c1_2'];
    expect(continentCounts(state, planet, ids).get(a!)).toBe(1);
    state.cities.get('c1_1')!.completed = true;
    expect(continentCounts(state, planet, ids).size).toBe(0);
  });
  it('surveys real sites with bounded work, avoids repeat XP and keeps the traveller neutral', () => {
    const land = createWilderness(7);
    const from = { x: 0, z: 0 };
    function survey(old: string[]) {
      const scan = seekRuin(land, from, old);
      let next = scan.next(),
        steps = 0;
      while (!next.done) {
        steps++;
        next = scan.next();
      }
      expect(steps).toBeLessThanOrEqual(81);
      return next.value;
    }
    const site = survey([])!;
    expect(site).toBeTruthy();
    expect(RUINS[site.template]).toBeTruthy();
    expect(survey([site.id])?.id).not.toBe(site.id);
    const s = createWorldState('walker', 7);
    const env: PatchContext = {
      cityOf: () => null,
      ruinOf: (id) => (id === site.id ? site : null),
      wildMonsterOf: (id) => ({ id, x: 0, y: 0, z: 0, type: 0 }),
    };
    const patch = { kind: 'discover' as const, ruin: site.id };
    expect(applyPatch(s, patch, env).ok).toBe(true);
    expect(applyPatch(s, patch, env).ok).toBe(false);
    expect(s.observing).toBe(true);
    expect(s.growth).toMatchObject({ xp: XP.ruinFound, milestones: [] });
    const hunt = { kind: 'hunt' as const, monster: '0,0:1' };
    expect(applyPatch(s, hunt, env).ok).toBe(false);
    s.observing = false;
    expect(applyPatch(s, { ...hunt, npc: true }, env).ok).toBe(true);
    expect(s.growth.fought).toBeUndefined();
    expect(applyPatch(s, { ...hunt, monster: '1,0:1' }, env).ok).toBe(true);
    expect(s.growth.fought).toBe(true);
    expect(s.growth.milestones).toEqual([]);
    for (let k = 0; k < 8; k++) loseHumanGrowth(s.growth);
    expect(validGrowth(JSON.parse(JSON.stringify(s.growth)))).toMatchObject({ xp: 0, fought: true });
    expect(validGrowth({ fought: 'true' }).fought).toBeUndefined();
    expect(s.growth.points).toBe(0);
  });
});

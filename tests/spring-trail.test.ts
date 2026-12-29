import { expect, it, describe } from 'vitest';
import { headless } from './support/headless';
import { createWilderness } from '@/world/wilderness/generator';
import { readJournal } from '@/world/journey';
import {
  resolveSpring,
  springsAround,
  springReading,
  springTarget,
  sentries,
} from '@/world/wilderness/spring-trail';
import { finishSteps } from '@/world/math/steps';
import { entranceById, layoutCache, worldPatchContext } from '@/world/net/patch-context';
import { applyPatch } from '@/world/patch';
import { wellGarrisonSize, wellGuards } from '@/world/wilderness/ink-wells';
import { garrisonPost } from '@/world/state';
import { FieldNotes } from '@/shell/journal/field';
import { pageFor, leaves } from '@/shell/journal/pages';
import { springPrint } from '@/shell/journal/print';
import { MemoryKeyValue } from '@/world/store';
import { WildScene } from '@/systems/wilderness/wild-scene';
import { springBank } from '@/shell/journal/guide';
import { WELL_POOL_RADIUS } from '@/world/wilderness/ink-wells';
import { TUNING } from '@/content/tuning';

const seed = 4242;
const w = createWilderness(seed);
const lookup = layoutCache(w);
const controlled = () => 0;
const authority = worldPatchContext(w, lookup, controlled);
const at = { x: 0, z: 0 };
function outing() {
  const { ctx, place } = headless();
  Object.assign(ctx.state, { seed });
  Object.assign(ctx, {
    wilderness: w,
    cities: { progress: controlled, entranceOf: (id: string) => entranceById(w, id), nameOf: () => '测试村' },
  });
  const kv = new MemoryKeyValue();
  const f = new FieldNotes(ctx, kv, () => {});
  return { ctx, f, kv, place };
}
const { ctx: paper } = outing();
const all = finishSteps(springsAround(paper, at, false));
const well = all[0]!;
const nearby = w
  .entrancesNear(well.x, well.z, 2)
  .find((e) => authority.villageThreat!(e.cityId, paper.state) > 0)!;
function finish(f: FieldNotes) {
  for (let i = 0; i < 2000; i++) {
    f.spring.update();
    if (!f.spring.searching) return;
  }
  throw Error('survey did not finish');
}
describe('spring paths and shared water rules', () => {
  it('allows a detour without changing the selected route or mistaking another player’s work for ours', () => {
    const { ctx, f, place } = outing();
    const scene = Object.setPrototypeOf(ctx.scenes.active, WildScene.prototype);
    Object.assign(ctx, { interactions: { focused: null } });
    Object.assign(ctx.input, { pressed: (k: string) => k === 'talk', consume: (k: string) => k === 'talk' });
    Object.assign(scene, {
      nearbySpring: () => well,
      nearbyInkWell: () => (ctx.state.cleansed.has(well.id) ? null : well),
      rubbing: () => null,
      shoal: () => null,
    });
    f.select('fish');
    place(well.x, well.y, well.z);
    f.update(0.2);
    expect(f.book.rubbings).toHaveLength(0);
    expect(f.book.springs).toHaveLength(0);
    place(well.x + 3, well.y, well.z);
    f.update(0.2);
    expect(f.book.rubbings[0]?.source).toBe('spring');
    expect(f.book.springs[0]?.reading).toBe('seeping');
    const patch = { kind: 'cleanse' as const, well: well.id };
    ctx.state.cleansed.set(well.id, 1);
    ctx.events.emit('patch:applied', { patch, remote: true });
    expect(f.book.springs[0]?.reading).toBe('seeping');
    f.update(0.2);
    expect(f.book.springs[0]).toMatchObject({ first: 'seeping', reading: 'clear' });
    ctx.state.cleansed.delete(well.id);
    f.update(0.2);
    expect(f.book.springs[0]?.reading).toBe('seeping');
    ctx.state.cleansed.set(well.id, 2);
    ctx.events.emit('patch:applied', { patch });
    expect(f.book.springs[0]?.reading).toBe('clear');
    expect(f.book.springs).toHaveLength(1);
    expect(f.focus).toBe('fish');
    expect(f.spring.target).toBeUndefined();
  });
  it('leads to a reachable bank and never offers the only spring as a different one', () => {
    const { ctx, f, kv } = outing();
    for (let i = 0; i < 12; i++) {
      const side = { x: well.x + 18 * Math.cos(i), z: well.z + 18 * Math.sin(i) };
      const bank = springBank(side, well)!;
      const radius = Math.hypot(bank.x - well.x, bank.z - well.z);
      expect(radius).toBeGreaterThan(WELL_POOL_RADIUS);
      expect(radius).toBeLessThan(TUNING.combat.wells.reach);
      expect(springBank(bank, well)).toBeNull();
      expect(springBank(well, well)).toBeNull();
    }
    for (const other of all.slice(1)) ctx.state.cleansed.set(other.id, 0);
    f.spring.begin('wild');
    finish(f);
    expect(f.spring.target?.id).toBe(well.id);
    f.spring.read(well);
    f.spring.begin('next');
    finish(f);
    expect(f.spring.target).toBeUndefined();
    const again = new FieldNotes(ctx, kv, () => {});
    finish(again);
    expect(again.spring.target).toBeUndefined();
    expect(again.spring.begin('return', well.id)).toBe(true);
    finish(again);
    expect(again.spring.target?.id).toBe(well.id);
  });
  it('looks in the actual square of the village, keeping the same pressure as the simulation', () => {
    const { ctx, f } = outing();
    expect(all.length).toBeGreaterThan(1);
    const group = finishSteps(springsAround(ctx, nearby, true));
    f.book.stream = { city: nearby.cityId, as: 'villager' };
    f.select('spring');
    finish(f);
    const match = () =>
      expect(f.spring.local?.alive).toBe(authority.villageThreat!(nearby.cityId, ctx.state));
    match();
    expect(group).toContainEqual(f.spring.target);
    for (const q of group) {
      ctx.state.heldWells.add(q.id);
      match();
      ctx.state.heldWells.delete(q.id);
      ctx.state.cleansed.set(q.id, 5);
      match();
    }
    expect(f.spring.local?.alive).toBe(0);
    expect(f.spring.reading).toBe('clear');
  });
  it('keeps a place fixed across a changed shore, reloading, and an intentional revisit', () => {
    const { ctx, f, kv, place } = outing();
    f.spring.begin('wild');
    finish(f);
    const target = f.spring.target!;
    expect(f.spring.reading).toBe('seeping');
    expect(f.spring.canRead).toBe(false);
    place(target.x, target.y, target.z);
    expect(f.spring.entered).toBe(true);
    expect(f.spring.canRead).toBe(false);
    place(target.x + 3, target.y, target.z);
    f.spring.recordHere();
    expect(f.book.springs).toHaveLength(1);
    const hp = ctx.state.growth.xp;
    const guards = wellGuards(w, target, 0);
    for (const g of guards) ctx.state.hunted.set(g.id, ctx.state.clock);
    expect(f.spring.count).toBe(0);
    expect(applyPatch(ctx.state, { kind: 'cleanse', well: target.id }, authority).ok).toBe(true);
    const reward = ctx.state.growth.xp;
    expect(reward).toBeGreaterThan(hp);
    expect(f.spring.target?.id).toBe(target.id);
    expect(f.spring.reading).toBe('clear');
    f.spring.recordHere();
    expect(f.book.springs[0]).toMatchObject({ reading: 'clear', first: 'seeping' });
    const reread = new FieldNotes(ctx, kv, () => {});
    finish(reread);
    expect(reread.spring.target?.id).toBe(target.id);
    expect(reread.spring.record).toEqual(f.spring.record);
    expect(pageFor(reread, 'spring', []).art).toContain('开花');
    reread.spring.begin('next');
    finish(reread);
    expect(reread.spring.target?.id).not.toBe(target.id);
    expect(reread.spring.begin('return', 'w2_12')).toBe(false);
    expect(reread.spring.begin('return', target.id)).toBe(true);
    finish(reread);
    reread.spring.recordHere();
    expect(ctx.state.growth.xp).toBe(reward);
    expect(ctx.state.cleansed.size).toBe(1);
  });
  it('sends the two sides to different shores and never invents a guard', () => {
    const { ctx } = outing();
    const far = all.at(-1)!;
    ctx.state.heldWells.add(far.id);
    expect(springTarget(ctx, all, well, 'ink', [])).toBe(far);
    expect(springTarget(ctx, all, well, 'villager', [])).toBe(well);
    expect(springTarget(ctx, all, well, 'traveller', [])).toBe(well);
    expect(springReading(ctx, far)).toBe('held');
    const n = wellGarrisonSize(far);
    expect(sentries(ctx, far, 'held')).toBe(n);
    ctx.state.garrisonLosses.set(garrisonPost(far.id, 0), 0);
    expect(sentries(ctx, far, 'held')).toBe(n - 1);
    expect(sentries(ctx, far, 'dry')).toBe(0);
    expect(sentries(ctx, far, 'clear')).toBe(0);
  });
  it('stops stale pointers on changing role or selecting another thread', () => {
    const { ctx, f } = outing();
    f.spring.begin('wild');
    finish(f);
    expect(f.spring.target).toBeTruthy();
    ctx.state.infectedAt = { scene: { kind: 'wild' }, x: 0, y: 0, z: 0 };
    f.spring.update();
    expect(f.spring.target).toBeUndefined();
    expect(f.book.stream).toBeUndefined();
    f.spring.begin('wild');
    f.spring.update();
    f.select('light');
    expect(f.spring.target).toBeUndefined();
    expect(f.spring.searching).toBe(false);
    expect(f.book.stream).toBeUndefined();
  });
  it('keeps names, forms and shore outcomes out of an uninitiated traveller’s notebook', () => {
    const { f, ctx } = outing();
    ctx.state.observing = true;
    expect(leaves(f).some((item) => item.id === 'spring')).toBe(false);
    f.book.rubbings.push({ place: '测试村', source: 'sun' });
    expect(leaves(f).some((item) => item.id === 'spring')).toBe(true);
    const fresh = pageFor(f, 'spring', []);
    expect(JSON.stringify(fresh)).not.toMatch(/明澜|玄墨|归入|击倒|净化|开花/);
    expect(fresh.art).toContain('一滴水');
    expect(springPrint(well.seed, 'seeping')).not.toEqual(springPrint(all[1]!.seed, 'seeping'));
  });
  it('bounds imported notes and never treats a stored coordinate as a reachable spring', () => {
    expect(
      readJournal({
        springs: [null, {}, { well: 'w2_1', seed: NaN, place: '?', season: 1, night: true, reading: 'held' }],
      }).springs,
    ).toEqual([]);
    expect(
      readJournal({ focus: 'spring', stream: { as: 'ink', well: 'w0_1"bad', x: 1, z: 1 } }).stream,
    ).toEqual({ as: 'ink' });
    expect(finishSteps(resolveSpring(w, 'w1_2?x', at))).toBeUndefined();
    expect(finishSteps(resolveSpring(w, 'w999999_1', at))).toBeUndefined();
    expect(finishSteps(resolveSpring(w, well.id, at))).toEqual(well);
  });
});

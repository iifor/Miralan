import { Group, Mesh, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { defaultLook } from '@/content/characters';
import { TravelAltar } from '@/systems/city/travel-altar';
import { freshTrace, InkFront, readingAltar } from '@/systems/combat/ink-front';
import { inkFighter, populationSurvey } from '@/systems/combat/npc-combat';
import { InteractionSystem } from '@/systems/interaction/interaction';
import { InfectionSystem } from '@/systems/combat/infection';
import { NetSystem } from '@/systems/net/net-system';
import type { Connection } from '@/systems/net/connection';
import type { RemotePlayers } from '@/systems/net/remote-players';
import { travelAltar, ALTAR_SURFACE } from '@/world/city/travel-altar';
import { ALTAR_CAPTURED } from '@/world/city/liberation';
import { createWilderness } from '@/world/wilderness/generator';
import { cityStates, createWorldState, deserializeWorld, serializeWorld } from '@/world/state';
import { layoutCache } from '@/world/net/patch-context';
import { areaKey, CAPTURE_SECONDS, INFECTION_RADIUS, QUIET_ALTAR_SECONDS } from '@/world/infection';
import { applyPatch, type Patch } from '@/world/patch';
import { WorldHost } from '@/world/net/host';
import { applyFix } from '@/world/net/fix';
import * as slices from '@/world/net/slices';
import { validPatch } from '@/world/net/validate';
import {
  GROUNDED,
  FLYING,
  DOWNED,
  parseClientMessage,
  type Motion,
  type ServerMessage,
} from '@/world/net/protocol';
import { headless } from './support/headless';
import { useResidentPlayers } from './support/identified-player';

useResidentPlayers();
const seed = 7,
  land = createWilderness(seed);
const city = land.entrancesNear(0, 0, 1)[0]!.cityId,
  layout = layoutCache(land)(city)!;
const scene = { kind: 'city', id: city } as const;
const altar = travelAltar(layout)!;
const at = { scene, x: altar.x, y: altar.y + ALTAR_SURFACE, z: altar.z };
const quiet = { kind: 'captureVillage', city, quiet: true } as const;
const person = 'resident:97';
const mark = { kind: 'captureVillage', city, person } as const;

function village() {
  const h = headless(),
    ctx = h.ctx,
    state = ctx.state;
  Object.assign(ctx, { cities: { byId: () => layout }, wilderness: { townAt: () => ({ cityId: city }) } });
  Object.assign(ctx.scenes.active, { ref: scene });
  cityStates(state, city, layout);
  const saved = state.cities.get(city)!;
  Object.assign(saved, { peaceful: true, completed: false });
  state.infectedAt = { ...at, kills: 3, infections: 2 };
  state.clock = 90;
  h.place(at.x, at.y, at.z);
  const front = new InkFront(ctx);
  const patches: Patch[] = [];
  const rules = {
    cityOf: () => layout,
    altarOf: () => altar,
    wildMonsterOf: () => null,
    ruinOf: () => null,
    playerSite: () => ({ scene, ...ctx.player.position }),
  };
  ctx.apply = (p) => {
    const r = applyPatch(state, p, rules);
    if (r.ok) {
      patches.push(p);
      front.note(p);
      ctx.events.emit('patch:applied', { patch: p });
    }
    return r;
  };
  const wait = (sec: number) => h.run(sec, () => front.update());
  const strike = (x = 0, local = true) =>
    ctx.apply({ kind: 'defeatNpc', site: { ...at, x: at.x + x }, person, ...(local && { byPlayer: true }) });
  return { ...h, state, front, saved, wait, strike, patches, rules };
}

it('lets a late withdrawal unblock a live trace without issuing a second takedown', () => {
  const h = village();
  const guard = inkFighter(h.ctx, h.physics, new Vector3(at.x + 10, at.y, at.z), 'resident:31');
  const away = { x: at.x + 1, z: at.z };
  const off = populationSurvey(h.ctx, h.physics, (healthy) => healthy('resident:91', away));
  expect(h.strike().ok).toBe(true);
  h.wait(4);
  expect(freshTrace(h.ctx, city)?.remaining).toBeCloseTo(11);
  guard.position.x += 50;
  h.wait(8);
  expect(h.saved.peaceful).toBe(true);
  away.x += 50;
  h.wait(4);
  expect(h.saved.peaceful).toBe(false);
  expect(h.patches.map((p) => p.kind)).toEqual(['defeatNpc', 'overrun', 'captureVillage']);
  expect(h.state.infectedAt?.kills).toBe(4);
  expect(freshTrace(h.ctx, city)).toBeUndefined();
  expect(h.state.inkAreas.has(areaKey(at))).toBe(true);
  expect(h.state.infectedPeople.get(person)?.occupationClaimed).toBe(true);
  off();
  guard.dispose();
  h.front.dispose();
});

it.each([
  'away',
  'outside',
  'restored',
  'down',
  'expired',
  'flying',
  'remote',
  'replaced',
  'baptized',
  'other-city',
] as const)('cannot turn a blocked trace into a late win after %s', (reason) => {
  const h = village();
  const off = populationSurvey(h.ctx, h.physics, (healthy) => healthy('resident:90', { ...at, x: at.x + 1 }));
  h.strike(reason === 'outside' ? INFECTION_RADIUS + 0.01 : 0, reason !== 'remote');
  h.wait(1);
  switch (reason) {
    case 'away':
      h.place(at.x + INFECTION_RADIUS + 1, at.y, at.z);
      break;
    case 'restored':
      h.saved.restoredAt = h.state.clock;
      break;
    case 'down':
      h.combat.alive = false;
      break;
    case 'expired':
      h.state.clock += CAPTURE_SECONDS;
      break;
    case 'flying':
      Object.assign(h.ctx.player, { flying: true });
      break;
    case 'replaced':
      h.state.infectedPeople.set(person, { ...at, since: h.state.clock });
      break;
    case 'baptized':
      h.state.infectedAt = null;
      break;
    case 'other-city':
      Object.assign(h.ctx.scenes.active, { ref: { kind: 'wild' } });
      break;
  }
  off();
  h.wait(1);
  h.place(at.x, at.y, at.z);
  h.wait(1);
  expect(h.saved.peaceful).toBe(true);
  expect(h.state.inkAreas.size).toBe(0);
  expect(freshTrace(h.ctx, city)).toBeUndefined();
  h.front.dispose();
});

it('uses one uninterrupted hold, never trades a survivor or invents a kill, and lets a reading take priority', () => {
  const h = village(),
    { ctx } = h;
  const interactions = new InteractionSystem(ctx);
  Object.assign(ctx, { interactions });
  const plate = new TravelAltar(ctx, layout, h.physics, new Group());
  const petals = plate.root.getObjectByName('altar:vigil') as Mesh;
  const pressed = () => {
    h.held.add('talk');
    ctx.input.pressed = (action) => action === 'talk';
    interactions.update(0.01);
    ctx.input.pressed = () => false;
  };
  const wait = (sec: number) =>
    h.run(sec, (dt) => {
      interactions.update(dt);
      plate.update(dt);
    });
  const guard = inkFighter(ctx, h.physics, new Vector3(at.x, at.y, at.z + 7), 'resident:321');
  pressed();
  wait(0.25);
  expect(interactions.holdKey).toBeUndefined();
  guard.position.x += 50;
  readingAltar.set(ctx, (id) => id === city);
  pressed();
  wait(0.25);
  expect(interactions.holdKey).toBeUndefined();
  readingAltar.delete(ctx);
  pressed();
  wait(4);
  expect(interactions.holdProgress).toBeCloseTo(0.5);
  expect(petals.visible).toBe(true);
  expect(petals.geometry.drawRange.count).toBeLessThanOrEqual(
    (petals.geometry.index?.count ?? petals.geometry.getAttribute('position').count) / 2,
  );
  guard.position.x = at.x;
  wait(0.1);
  expect(interactions.holdProgress).toBe(0);
  expect(petals.visible).toBe(false);
  guard.position.x += 50;
  pressed();
  wait(2);
  h.combat.damagePlayer(1);
  expect(interactions.holdProgress).toBe(0);
  pressed();
  wait(1);
  h.held.clear();
  wait(0.1);
  expect(interactions.holdProgress).toBe(0);
  pressed();
  wait(2);
  h.place(at.x + 3, at.y, at.z);
  wait(0.1);
  expect(interactions.holdProgress).toBe(0);
  h.place(at.x, at.y, at.z);
  // Sheltered people still protect the ordinary overrun, but are not posted guards.
  const off = populationSurvey(ctx, h.physics, (healthy) => healthy('resident:91', at));
  pressed();
  wait(QUIET_ALTAR_SECONDS - 0.15);
  expect(h.saved.peaceful).toBe(true);
  wait(0.25);
  expect(h.saved.peaceful).toBe(false);
  expect(h.state.infectedAt).toMatchObject({ kills: 3, infections: 2 });
  expect(h.state.infectedPeople.size + h.state.inkAreas.size).toBe(0);
  expect(h.patches).toEqual([quiet]);
  expect(h.state.growth.xp).toBe(0);
  expect(h.ctx.apply(quiet).ok).toBe(false);
  off();
  guard.dispose();
  interactions.dispose();
  plate.dispose();
  h.front.dispose();
});

it('keeps the first families through a save and excludes earlier traces after a second repair', () => {
  const h = village();
  Object.assign(h.saved, { peaceful: false, completed: true, restoredAt: 12 });
  h.strike();
  h.ctx.apply({ kind: 'overrun', person, site: at });
  expect(h.ctx.apply(quiet).ok).toBe(true);
  const back = deserializeWorld(serializeWorld(h.state));
  const saved = back.cities.get(city)!;
  expect(saved).toMatchObject({ completed: false, peaceful: false, restoredAt: 12 });
  saved.defeated.fill(1);
  saved.altarGuards = ALTAR_CAPTURED;
  back.infectedAt = null;
  back.clock += 2;
  expect(applyPatch(back, { kind: 'restoreAltar', city }, h.rules).ok).toBe(true);
  const after = deserializeWorld(serializeWorld(back));
  expect(after.cities.get(city)).toMatchObject({ completed: true, restoredAt: 12, defendedAt: 92 });
  expect(applyPatch(after, mark, h.rules).ok).toBe(false);
  expect(applyPatch(after, quiet, h.rules).ok).toBe(false);
  h.front.dispose();
});

function party() {
  const state = createWorldState('vigil', seed);
  cityStates(state, city, layout);
  const saved = state.cities.get(city)!;
  Object.assign(saved, { peaceful: true, completed: false });
  const host = new WorldHost(state);
  const join = (key: string) => {
    const who = host.join(key, key, defaultLook('zhutang'));
    if (!who.ok) throw Error(who.reason);
    return who.id;
  };
  vi.mocked(slices.newSlice).mockReturnValueOnce({ ...slices.newSlice(), infectedAt: { ...at } });
  const ink = join('ink-side');
  const motion: Motion = { p: [at.x, at.y, at.z], v: [0, 0, 0], yaw: 0, pitch: 0, f: GROUNDED, vigil: true };
  const visit = (n = 1, extra: Partial<Motion> = {}) => {
    for (let i = 0; i < n; i++) {
      host.move(ink, { ...motion, ...extra }, scene, city);
      host.tick(0.1);
    }
  };
  return { state, saved, host, ink, join, motion, visit };
}

it('only accepts a vigil after a continuous stay and replicates a quiet change of control without deaths', () => {
  const { motion, host, ink, visit, state } = party();
  expect(validPatch(quiet)).toEqual(quiet);
  expect(validPatch({ ...quiet, person })).toBeNull();
  expect(validPatch({ ...quiet, quiet: 'yes' })).toBeNull();
  expect(parseClientMessage(JSON.stringify({ ...motion, t: 'move', scene, town: city }))).toMatchObject({
    vigil: true,
  });
  const copy = deserializeWorld(serializeWorld(state));
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(56);
  visit(1, { p: [at.x, at.y + 5, at.z] });
  visit(50);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(66);
  visit(1, { f: FLYING });
  visit(68);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(74);
  host.tick(1);
  visit(1);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(50);
  visit(1, { vigil: undefined });
  visit(36);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(52);
  host.gesture(ink);
  visit(31);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(51);
  host.chargeRole(ink, true);
  host.chargeRole(ink, false);
  visit(32);
  expect(host.patch(ink, quiet).ok).toBe(false);
  visit(81);
  const result = host.patch(ink, quiet);
  expect(result).toMatchObject({ ok: true, shared: true });
  applyFix(copy, result.fix);
  expect(copy.cities.get(city)).toEqual(state.cities.get(city));
  expect(copy.cities.get(city)?.peaceful).toBe(false);
  expect(state.infectedPeople.size).toBe(0);
  expect(host.patch(ink, quiet).ok).toBe(false);
});

it('rejects a human contest during the hold even when the defender leaves before the final move', () => {
  const { host, motion, join, visit, ink } = party();
  const human = join('bright-side');
  const place = (x: number) => host.move(human, { ...motion, p: [x, at.y, at.z] }, scene, city);
  place(at.x + 80);
  visit(55);
  place(at.x);
  visit(10);
  place(at.x + 80);
  visit(35);
  expect(host.patch(ink, quiet).ok).toBe(false);
  place(at.x);
  visit(88);
  expect(host.patch(human, quiet).ok).toBe(false);
  expect(host.patch(ink, quiet).ok).toBe(false);
  place(at.x + 80);
  visit(54);
  place(at.x);
  place(at.x + 80);
  visit(32);
  expect(host.patch(ink, quiet).ok).toBe(false);
  host.move(human, { ...motion, f: DOWNED }, scene, city);
  visit(85);
  expect(host.patch(ink, quiet).ok).toBe(true);
});

it.each([true, false])('waits for the host before recording the hold (accepted=%s)', (accepted) => {
  const { host, ink, motion, join } = party();
  const h = village(),
    { ctx } = h;
  const defender = join('bright-side');
  const replies: ServerMessage[] = [],
    applied: Patch[] = [],
    toasts: string[] = [];
  let contested = false,
    deliver = false,
    holding = 0;
  const connection = {
    welcome: { players: [] },
    closed: null,
    take: () => (deliver ? replies.splice(0) : []),
    send: (raw: unknown) => {
      const packet = parseClientMessage(JSON.stringify(raw));
      if (!packet) throw Error('invalid packet');
      if (packet.t === 'move') {
        if (packet.vigil) holding++;
        host.move(ink, packet, packet.scene, packet.town);
      }
      if (packet.t !== 'patch') return;
      const { seq, patch } = packet;
      const result = host.patch(ink, patch);
      const data = { seq, fix: result.fix, you: host.sliceOf(ink)! };
      replies.push(
        result.ok
          ? { t: 'ok', ...data }
          : { t: 'rejected', kind: patch.kind, reason: result.reason, ...data },
      );
    },
  } as unknown as Connection;
  const interactions = new InteractionSystem(ctx);
  Object.assign(ctx, { interactions });
  const infection = new InfectionSystem(ctx);
  infection.update(0);
  const plate = new TravelAltar(ctx, layout, h.physics, new Group());
  const remote = { contestedByPeer: () => contested } as unknown as RemotePlayers;
  const net = new NetSystem(
    ctx,
    connection,
    remote,
    {
      apply() {},
      flush() {},
      correct(fix) {
        applyFix(h.state, fix);
      },
    },
    () => ({ item: null, aiming: false }),
  );
  Object.assign(ctx, { net });
  ctx.apply = (patch) => {
    net.sendPatch(patch);
    return { ok: true };
  };
  ctx.events.on('patch:applied', (e) => applied.push(e.patch));
  ctx.events.on('toast', (e) => toasts.push(e.text));
  const step = (n: number, press = false) => {
    for (let k = 0; k < n; k++) {
      ctx.input.pressed = (a) => press && k === 0 && a === 'talk';
      h.state.clock += 0.05;
      net.update(0.05);
      interactions.update(0.05);
      host.tick(0.05);
    }
  };
  h.held.add('talk');
  step(55, true);
  expect(interactions.holdKey).toBe('talk');
  host.move(defender, motion, scene, city);
  contested = true;
  step(4);
  expect(interactions.holdProgress).toBe(0);
  expect(toasts).toContain('有脚步声靠近，静守中断');
  host.move(defender, { ...motion, p: [at.x + 70, at.y, at.z] }, scene, city);
  contested = false;
  step(122, true);
  // A peer arriving before they are drawn still wins the server-side race.
  if (!accepted) host.move(defender, motion, scene, city);
  step(47);
  expect(holding).toBeGreaterThan(70);
  expect(replies.map((r) => r.t)).toEqual([accepted ? 'ok' : 'rejected']);
  expect(h.saved.peaceful).toBe(true);
  expect(applied).toHaveLength(0);
  deliver = true;
  step(10);
  expect(h.saved.peaceful).toBe(!accepted);
  expect(applied).toEqual(accepted ? [quiet] : []);
  expect(toasts.some((t) => t.includes('服务器没有接受'))).toBe(!accepted);
  interactions.dispose();
  plate.dispose();
  infection.dispose();
  h.front.dispose();
});

it('orders the three host changes and sends back the consumed mark as well as the village', () => {
  const { host, visit, ink, state } = party();
  visit(1, { vigil: undefined });
  const copy = deserializeWorld(serializeWorld(state));
  for (const p of [
    { kind: 'defeatNpc', person, site: at, byPlayer: true },
    { kind: 'overrun', person, site: at },
    mark,
  ] as const) {
    const response = host.patch(ink, p);
    expect(response).toMatchObject({ ok: true, shared: true });
    applyFix(copy, response.fix);
  }
  expect(copy.infectedPeople.get(person)).toMatchObject({ occupationClaimed: true });
  expect(copy.cities.get(city)).toEqual(state.cities.get(city));
  expect(copy.inkAreas).toEqual(state.inkAreas);
});

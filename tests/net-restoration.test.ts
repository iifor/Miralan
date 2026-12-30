import * as THREE from 'three';
import { afterEach, expect, it } from 'vitest';
import { defaultLook } from '@/content/characters';
import { playerPatches, serverPatches } from '@/game/world-patches';
import { FieldNotes } from '@/shell/journal/field';
import { CityScene } from '@/systems/city/city-scene';
import { InteractionSystem } from '@/systems/interaction/interaction';
import type { Connection } from '@/systems/net/connection';
import { NetSystem } from '@/systems/net/net-system';
import type { RemotePlayers } from '@/systems/net/remote-players';
import { Homecomings } from '@/world/city/homecoming';
import { ALTAR_REPAIR_SECONDS } from '@/world/city/liberation';
import { startsPeaceful } from '@/world/city/origin';
import { travelAltar, ALTAR_SURFACE } from '@/world/city/travel-altar';
import { WorldHost } from '@/world/net/host';
import { layoutCache } from '@/world/net/patch-context';
import {
  GROUNDED,
  parseClientMessage,
  type ClientMessage,
  type Motion,
  type ServerMessage,
} from '@/world/net/protocol';
import { deserializeSlice, putSlice } from '@/world/net/slices';
import { cityStates, createWorldState } from '@/world/state';
import { createWilderness } from '@/world/wilderness/generator';
import { headless } from './support/headless';

const seed = 7;
const land = createWilderness(seed);
const e = land.entrancesNear(0, 0, 3).find((t) => !startsPeaceful(seed, t.cityId))!;
const city = e.cityId;
const layout = layoutCache(land)(city)!;
const altar = travelAltar(layout)!;
const repair = { kind: 'restoreAltar', city } as const;
const at: Motion = {
  p: [altar.x, altar.y + ALTAR_SURFACE, altar.z],
  v: [0, 0, 0],
  yaw: 0,
  pitch: 0,
  f: GROUNDED,
};
const scene = { kind: 'city', id: city } as const;
const token = (i: number) => 'restoration-seed-' + i;
const dispose: (() => void)[] = [];
afterEach(() => {
  while (dispose.length) dispose.pop()!();
});

function ready() {
  const host = new WorldHost(createWorldState('test', seed), new Map(), 10);
  cityStates(host.state, city, layout);
  const save = host.state.cities.get(city)!;
  save.altarGuards = 7;
  save.defeated.fill(1);
  return host;
}

function join(host: WorldHost, i: number, role: 'villager' | 'ink' | 'traveller' | 'return' = 'villager') {
  const r = host.join(token(i), '旅人' + i, defaultLook('yanzhou'));
  if (!r.ok) throw Error(r.reason);
  host.move(r.id, at, scene, city);
  if (role === 'villager' || role === 'ink')
    expect(host.patch(r.id, { kind: 'chooseFaction', faction: role }).ok).toBe(true);
  return r.id;
}

function client(host: WorldHost, id: number) {
  const h = headless(),
    { ctx } = h;
  h.place(...at.p);
  putSlice(ctx.state, deserializeSlice(host.sliceOf(id)!));
  ctx.state.cities.set(city, structuredClone(host.state.cities.get(city)!));
  const rules = { cityOf: () => layout, altarOf: () => altar, ruinOf: () => null, wildMonsterOf: () => null };
  const interactions = new InteractionSystem(ctx);
  Object.assign(ctx, {
    wilderness: land,
    interactions,
    cities: {
      byId: (c: string) => (c === city ? layout : undefined),
      takeBuilt: () => undefined,
      entranceOf: () => e,
      prefetch: () => {},
    },
    renderer: { camera: new THREE.PerspectiveCamera(), lamps: { add: () => () => {} } },
    apply: playerPatches(ctx, rules),
  });
  const sent: Extract<ClientMessage, { t: 'patch' }>[] = [];
  const inbox: ServerMessage[] = [];
  const conn = {
    welcome: { id, players: [] },
    closed: null,
    take: () => inbox.splice(0),
    send(raw: unknown) {
      const m = parseClientMessage(JSON.stringify(raw));
      if (!m) throw Error('invalid packet');
      if (m.t === 'patch') sent.push(m);
    },
  } as unknown as Connection;
  const net = new NetSystem(ctx, conn, {} as RemotePlayers, serverPatches(ctx, rules), () => ({
    item: null,
    aiming: false,
  }));
  Object.assign(ctx, { net });
  const town = new CityScene(ctx, e, layout, h.physics, new Homecomings(land, ctx.state));
  const wild = ctx.scenes.active;
  Object.assign(ctx.scenes, { active: town });
  town.finish();
  const notes = new FieldNotes(ctx, null, () => {});
  dispose.push(() => {
    notes.dispose();
    town.dispose();
    interactions.dispose();
  });
  const hold = () => {
    ctx.input.pressed = (k) => k === 'interact';
    h.held.add('interact');
    interactions.update(0.01);
    ctx.input.pressed = () => false;
    h.run(ALTAR_REPAIR_SECONDS + 0.1, (dt) => interactions.update(dt));
    h.held.delete('interact');
    expect(interactions.focused?.label()).toContain('等待祭坛回应');
    expect(sent.map((m) => m.patch)).toEqual([repair]);
  };
  const resolve = (i = 0) => {
    const { patch, seq } = sent[i]!;
    const r = host.patch(id, patch);
    const data = { seq, fix: r.fix, you: host.sliceOf(id, false)! };
    const reply: ServerMessage = r.ok
      ? { t: 'ok', ...data }
      : { t: 'rejected', kind: patch.kind, reason: r.reason, ...data };
    return { reply, to: (peer: number) => r.restoration!.find((d) => d.to === peer)!.m };
  };
  const receive = (...messages: ServerMessage[]) => {
    inbox.push(...messages);
    net.update(0.05);
  };
  return {
    ...h,
    id,
    notes,
    hold,
    sent,
    resolve,
    receive,
    leave: () => Object.assign(ctx.scenes, { active: wild }),
  };
}

function checkReward(s: ReturnType<typeof deserializeSlice>, paid = true) {
  expect(s.inventory.glider).toBe(paid);
  expect(s.inventory.ink).toBe(paid ? 40 : 0);
  expect(s.growth).toMatchObject({
    xp: paid ? 150 : 0,
    points: paid ? 3 : 0,
    milestones: paid ? [`city:${city}:restored`] : [],
  });
}

it('two actual holds finish before either reply, then one shared victory settles once per traveller', () => {
  const host = ready(),
    a = client(host, join(host, 1)),
    b = client(host, join(host, 2));
  for (const p of [a, b]) {
    p.hold();
    p.ctx.apply(repair);
    expect(p.sent).toHaveLength(1);
    expect(p.notes.book.entries).toHaveLength(0);
    expect(p.ctx.state.cities.get(city)?.completed).toBe(false);
    checkReward(p.ctx.state, false);
  }
  const win = a.resolve(),
    late = b.resolve();
  expect(win.reply.t).toBe('ok');
  expect(late.reply.t).toBe('rejected');
  const shared = win.to(b.id);
  // An unrelated cold town cannot delay the active city until after the rejection.
  b.receive(
    { t: 'applied', from: a.id, patch: { kind: 'defeat', city: 'c111_111', monster: 0 }, fix: null },
    shared,
  );
  checkReward(b.ctx.state);
  b.receive(late.reply, shared, late.reply);
  a.receive(win.reply, win.reply);
  for (const p of [a, b]) {
    checkReward(p.ctx.state);
    checkReward(deserializeSlice(host.sliceOf(p.id)!));
    expect(p.sent).toHaveLength(1);
    expect(p.count('city:completed')).toBe(1);
    expect(p.count('growth:points')).toBe(1);
    expect(p.notes.book.entries).toMatchObject([{ city, outcome: 'victory' }]);
    const toasts = JSON.stringify(p.log.filter((e) => e.type === 'toast'));
    expect(p.log.filter((e) => e.type === 'city:rewarded').map((e) => e.payload)).toEqual([
      { city, level: 2, xp: 150, ink: 40, points: 3, glider: true },
    ]);
    expect(toasts).not.toContain('服务器没有接受');
  }
});

it('keeps a rejected attempt out of the journal and allows a fresh hold', () => {
  const host = ready(),
    a = client(host, join(host, 1));
  a.hold();
  host.move(a.id, { ...at, p: [altar.x + 8, altar.y, altar.z] }, scene, city);
  a.receive(a.resolve().reply);
  checkReward(a.ctx.state, false);
  expect(a.count('city:completed')).toBe(0);
  expect(a.count('patch:rejected')).toBe(1);
  expect(a.notes.book.entries).toHaveLength(0);
  a.sent.length = 0;
  host.move(a.id, at, scene, city);
  a.hold();
  a.receive(a.resolve().reply);
  checkReward(a.ctx.state);
  expect(a.count('city:completed')).toBe(1);
});

it('keeps the award through an unrelated in-flight patch without rolling back that action', () => {
  const host = ready(),
    a = client(host, join(host, 1));
  a.hold();
  a.ctx.apply({ kind: 'claimRealm', variant: 1 });
  const win = a.resolve(),
    other = a.resolve(1);
  a.receive(win.reply);
  expect(a.ctx.state.growth.points).toBe(5);
  expect(a.ctx.state.inventory.ink).toBe(70);
  a.receive(other.reply);
  expect(a.ctx.state.growth.points).toBe(5);
  expect(a.ctx.state.inventory.ink).toBe(70);
  expect(a.count('growth:points')).toBe(2);
});

it('settles an on-site teammate before disconnect, never a spectator, enemy or departed client', () => {
  const host = ready(),
    a = join(host, 1),
    b = join(host, 2),
    spectator = join(host, 3, 'traveller'),
    ink = join(host, 4, 'ink'),
    left = join(host, 5);
  const old = client(host, left);
  old.leave();
  host.move(left, at, { kind: 'wild' }, null);
  const win = host.patch(a, repair);
  old.receive(win.restoration!.find((d) => d.to === left)!.m);
  expect(old.sent).toHaveLength(0);
  expect(old.count('city:completed')).toBe(0);
  checkReward(old.ctx.state, false);
  for (const id of [spectator, ink, left]) {
    expect(win.restoration!.find((d) => d.to === id)!.m).toMatchObject({
      fix: { city: { completed: true, reward: false } },
    });
    expect(deserializeSlice(host.sliceOf(id)!).inventory.glider).toBe(false);
  }
  host.move(left, at, scene, city);
  expect(host.patch(left, { kind: 'complete', city }).ok).toBe(false);
  host.leave(b);
  const loaded = WorldHost.load(host.save());
  const back = join(loaded, 2, 'return');
  checkReward(deserializeSlice(loaded.sliceOf(back)!));
  expect(loaded.patch(back, repair).ok).toBe(false);
  checkReward(deserializeSlice(loaded.sliceOf(back)!));
});

import { Group, Mesh, Texture, TextureLoader, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { defaultLook } from '@/content/characters';
import { WorldHost } from '@/world/net/host';
import { type KiteMotion, blendKite, validKiteMotion } from '@/world/net/kite';
import {
  GROUNDED,
  SWIMMING,
  GLIDING,
  FLYING,
  AIMING,
  DASHING,
  DOWNED,
  parseClientMessage,
  type Motion,
} from '@/world/net/protocol';
import { PlanetSurface, PLANET_CIRCUMFERENCE } from '@/world/planet/surface';
import { createWorldState } from '@/world/state';
import { Reel } from '@/world/wind-line';
import { kiteGrips, type FlyingLine } from '@/systems/figures/kite-grip';
import type { Connection } from '@/systems/net/connection';
import { NetSystem } from '@/systems/net/net-system';
import { lineSample, RemoteKite } from '@/systems/net/remote-kite';
import { interpolate, type RemotePlayers } from '@/systems/net/remote-players';
import { headless } from './support/headless';

const line = (): FlyingLine => ({
  face: 1,
  air: { speed: 5.0926, yaw: Math.PI },
  yaw: 2.87,
  reel: new Reel(),
  posed: false,
  palm: new Vector3(),
  spool: new Vector3(),
});
const pose = lineSample(line(), 1.561);
const motion: Motion = { p: [0, 0, 0], v: [0, 0, 0], f: GROUNDED, yaw: -3.12, pitch: 0.14 };
const wild = { kind: 'wild' } as const;
const wire = (kite: unknown, more: object = {}) =>
  parseClientMessage(JSON.stringify({ t: 'move', ...motion, scene: wild, town: null, kite, ...more }));

it('allows only a small, grounded visual signal, distinct from weapon, altar and arena input', () => {
  expect(wire(pose)).toMatchObject({ kite: pose });
  expect(wire(undefined)).not.toHaveProperty('kite');
  expect(JSON.stringify(pose).length).toBeLessThan(70);
  for (const invalid of [
    null,
    {},
    [...pose, 'notes'],
    [],
    [1],
    ...[1.5, 5, 1, 72, -1, 2, 11, 3, 12].map((n, i) => pose.map((a, j) => (i === j ? n : a))),
  ])
    expect(wire(invalid)).toBeNull();
  for (const f of [FLYING, SWIMMING, GLIDING, DOWNED, DASHING, AIMING])
    expect(wire(pose, { f: GROUNDED | f })).not.toHaveProperty('kite');
  for (const patch of [
    { h: 'rifle' },
    { vigil: true },
    { prep: { fraction: 0.11 } },
    { scene: { kind: 'arena' } },
    { f: 0 },
  ]) {
    expect(wire(pose, patch)).not.toBeNull();
    expect(wire(pose, patch)).not.toHaveProperty('kite');
  }
});

it('sends the actual draw, release and receding bounce, and leaves equipment untouched', () => {
  const { ctx } = headless();
  const sent: Motion[] = [];
  const connection = {
    welcome: { players: [] },
    closed: null,
    take: () => [],
    send: (x: Motion) => sent.push(x),
  } as unknown as Connection;
  const net = new NetSystem(
    ctx,
    connection,
    {} as RemotePlayers,
    { apply: () => {}, flush: () => {}, correct: () => {} },
    () => ({ item: 'rifle', aiming: false }),
  );
  const flight = line();
  kiteGrips.set(ctx, flight);
  for (let i = 0; i < 48; i++) {
    flight.reel.step(0.1, i < 28, flight.air.speed);
    net.update(0.1);
    const m = sent.at(-1)!;
    expect(validKiteMotion(m.kite)).toBeTruthy();
    expect(m.h).toBeUndefined();
    expect(m.kite![5]).toBeCloseTo(flight.reel.height, 2);
  }
  expect(sent.at(-1)!.kite![7]).toBe(2);
  kiteGrips.delete(ctx);
  net.update(0.1);
  expect(sent.at(-1)).not.toHaveProperty('kite');
  expect(sent.at(-1)!.h).toBe('rifle');
});

it('interpolates height and yaw across the seam but releases the line on the very next clear snapshot', () => {
  const a: KiteMotion = [0, 3.13, 0, 3, 6, 0.42, 0.6, 0, 1.6];
  const b: KiteMotion = [0, -3.13, 0, 3, 6.05, 1, 1, 2, 1.6];
  const sample = (first?: KiteMotion, last?: KiteMotion) =>
    interpolate(
      [
        { t: 0, m: { ...motion, kite: first } },
        { t: 0.05, m: { ...motion, kite: last } },
      ],
      0.025,
    )?.kite;
  const m = sample(a, b)!;
  expect(Math.abs(m[1])).toBeCloseTo(Math.PI);
  expect(m[5]).toBeCloseTo(0.71);
  expect(m[7]).toBe(2);
  expect(sample(a)).toBeUndefined();
  expect(sample(undefined, b)).toBe(b);
  expect(blendKite(b, a, 0.3)).toBe(a);
});

it('projects the kite and its owner together across chart boundaries without putting the line into a save', () => {
  const host = new WorldHost(createWorldState('kite-world', 5));
  const globe = new PlanetSurface();
  const join = (offset: number) => {
    const p = globe.advance(0, 0, PLANET_CIRCUMFERENCE / 8 + offset, 0);
    const member = host.join('sample-' + offset, '风' + offset, defaultLook('courier'));
    if (!member.ok) throw Error(member.reason);
    const m: Motion = { ...motion, p: [p.x, 1, p.z], yaw: 2.37, ...(offset > 0 && { kite: pose }) };
    host.move(member.id, m, wild, null);
    return member.id;
  };
  const me = join(-2),
    them = join(2);
  const peer = host.nearby(me)[0]!;
  expect(peer.id).toBe(them);
  expect(Math.cos(peer.kite![1] - peer.yaw)).toBeCloseTo(Math.cos(pose[1] - 2.37));
  expect(host.nearby(them)[0]).not.toHaveProperty('kite');
  expect(JSON.stringify(host.save())).not.toContain('"kite":');
  host.leave(them);
  expect(host.nearby(me)).toHaveLength(0);
});

it('follows the receiving rig, hides when stale and disposes the sail when the traveller leaves', () => {
  const root = new Group(),
    texture = new Texture();
  texture.image = { width: 64, height: 64 };
  const load = vi.spyOn(TextureLoader.prototype, 'load').mockReturnValue(texture);
  const dispose = vi.spyOn(texture, 'dispose');
  try {
    const flight = new RemoteKite(root);
    const grip = flight.pose(pose, [192103, 0, -73080]);
    grip.posed = true;
    grip.palm.set(192103.5, 1.18, -73080.5);
    grip.spool.set(192102.9, 0.91, -73080.22);
    flight.draw(false);
    const sail = root.getObjectByName('journey:fish-kite')!;
    expect(sail.visible).toBe(true);
    expect(sail.position.x).toBe(192103);
    const reel = root.getObjectByName('journey:reel') as Mesh;
    expect(reel.visible).toBe(true);
    expect(reel.position.clone().add(sail.position).distanceTo(grip.spool)).toBeLessThan(0.1);
    const eye = sail.position.clone().add(new Vector3(0, 0, -4));
    const target = sail.children[0]!.position.clone().add(sail.position);
    // A label on a nearer or more distant player must not print through the silk.
    expect(flight.sail.overlapsTag(eye, target.clone().lerp(eye, 0.27))).toBe(true);
    expect(flight.sail.overlapsTag(eye, target.clone().lerp(eye, -0.5))).toBe(true);
    expect(flight.sail.overlapsTag(eye, target.clone().add(new Vector3(4, 0, 0)))).toBe(false);
    flight.hide();
    expect(sail.visible).toBe(false);
    expect(flight.sail.overlapsTag(eye, target)).toBe(false);
    flight.dispose();
    expect(root.children.length).toBe(0);
    expect(dispose).toHaveBeenCalledOnce();
  } finally {
    load.mockRestore();
    dispose.mockRestore();
  }
});

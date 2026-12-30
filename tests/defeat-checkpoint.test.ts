import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CombatSystem } from '@/systems/combat/combat';
import { InkDropSystem } from '@/systems/combat/ink-drop';
import { SaveSystem } from '@/systems/save/save-system';
import { deserializeWorld, type SceneRef } from '@/world/state';
import { KeyValueStore } from '@/world/store';
import { headless } from './support/headless';

const town = { kind: 'city', id: 'c-14_16' } as const;
const wild = { kind: 'wild' } as const;

function rehearsal(start: SceneRef = town) {
  const h = headless();
  const { ctx } = h;
  const enter = (ref: SceneRef) => Object.assign(ctx.scenes.active, { ref });
  enter(start);
  ctx.scenes.enterWild = () => {
    enter(wild);
    h.place(100, 10, 100);
  };
  Object.assign(ctx, {
    renderer: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() },
    wilderness: { seed: 1 },
  });
  let pressed = '';
  let disk = '';
  const save = new SaveSystem(
    ctx,
    new KeyValueStore({
      getItem: () => disk,
      setItem: (_, value) => {
        disk = value;
      },
      key: () => 'test',
      length: 1,
      removeItem: () => {},
    }),
  );
  const flag = new InkDropSystem(ctx);
  let combat = h.combat;
  ctx.state.inventory.ink = 50;
  ctx.state.growth.xp = 46;
  h.place(-2, 8, 4);
  ctx.input.consume = (key) => key === pressed;
  function tick(seconds: number, key = '') {
    pressed = key;
    h.run(
      seconds,
      (dt) => {
        combat.update(dt);
        flag.update(dt);
        pressed = '';
      },
      0.02,
    );
  }
  async function snapshot() {
    expect(await save.checkpoint()).toBe(true);
    return disk;
  }
  return {
    ...h,
    tick,
    enter,
    snapshot,
    die() {
      combat.damagePlayer(9999, undefined, { melee: true });
    },
    async reload(to?: SceneRef) {
      const state = deserializeWorld(await snapshot());
      const p = state.player!;
      Object.assign(ctx, { state });
      enter(to ?? p.scene);
      h.place(p.x, p.y, p.z);
      combat = new CombatSystem(ctx);
      Object.assign(ctx, { combat });
      combat.resumeDefeat();
    },
    dispose() {
      flag.dispose();
      save.dispose();
    },
  };
}

describe('a fallen traveller decides when to rise', () => {
  it('can wait indefinitely through a checkpoint without taking another loss or picking up the bag', async () => {
    const r = rehearsal();
    const { ctx } = r;
    r.die();
    for (let i = 0; i < 2; i++) {
      r.tick(62);
      await r.reload();
      r.tick(0.2);
      expect(ctx.combat.awaitingRise).toBe(true);
      expect(ctx.combat.alive).toBe(false);
      expect(ctx.combat.damagePlayer(90)).toBe(0);
      expect(ctx.state.inventory.ink).toBe(25);
      expect(ctx.state.drop?.ink).toBe(25);
      expect(ctx.state.growth.xp).toBe(23);
    }
    expect(r.count('player:died')).toBe(1);
    r.tick(0.1, 'rise');
    expect(ctx.combat.alive).toBe(true);
    expect(ctx.combat.retreat).toBe('available');
    r.tick(2.1);
    expect(ctx.state.inventory.ink).toBe(50);
    expect(ctx.state.drop).toBeNull();
    expect(ctx.combat.retreat).toBeUndefined();
    expect(ctx.apply({ kind: 'recover' }).ok).toBe(false);
    await r.reload();
    expect(ctx.state.player?.defeat).toBeUndefined();
    r.dispose();
  });
  it.each(['direct', 'after rising', 'after reloading', 'during pause'])(
    'leaves the same ink at the scene when withdrawing %s',
    async (how) => {
      const r = rehearsal();
      const { ctx } = r;
      r.die();
      if (how === 'during pause') {
        r.tick(0.3, 'withdraw');
        await r.reload();
        expect(ctx.combat.retreat).toBe('chosen');
        r.tick(0.8);
        expect(ctx.combat.alive).toBe(false);
        r.tick(0.2);
      } else {
        r.tick(2);
        if (how !== 'direct') r.tick(0.02, 'rise');
        if (how === 'after reloading') {
          r.tick(1.7);
          await r.reload();
        }
        r.tick(0.02, 'withdraw');
      }
      expect(ctx.combat.alive).toBe(true);
      expect(ctx.scenes.active.ref).toEqual(wild);
      expect(ctx.state.inventory.ink).toBe(25);
      expect(ctx.state.growth.xp).toBe(23);
      expect(ctx.state.drop).toMatchObject({ ink: 25, scene: town });
      await r.reload();
      expect(ctx.state.player?.defeat).toBeUndefined();
      r.place(-2, 8, 4);
      r.tick(0.08);
      expect(ctx.state.inventory.ink).toBe(25);
      r.enter(town);
      r.tick(0.08);
      expect(ctx.state.drop).toBeNull();
      expect(ctx.state.inventory.ink).toBe(50);
      expect(r.count('player:died')).toBe(1);
      r.dispose();
    },
  );
  it('restores the chosen rise and only the unused grace, without adding health', async () => {
    const r = rehearsal();
    r.die();
    r.tick(0.1);
    r.tick(0.3, 'rise');
    await r.reload();
    expect(r.ctx.combat.awaitingRise).toBe(false);
    r.tick(0.68);
    expect(r.ctx.combat.alive).toBe(false);
    r.tick(1.6);
    Object.assign(r.ctx.combat, { hp: 71 });
    await r.reload();
    expect(r.ctx.combat.hp).toBe(71);
    r.tick(0.38);
    expect(r.ctx.combat.damagePlayer(5)).toBe(0);
    await r.reload();
    r.tick(0.3);
    expect(r.ctx.combat.retreat).toBeUndefined();
    expect(r.ctx.combat.damagePlayer(5)).toBeGreaterThan(0);
    expect(r.ctx.state.inventory.ink).toBe(50);
    r.dispose();
  });
  it('offers no village exit in the wilderness, and quietly clears a zero drop', async () => {
    const r = rehearsal(wild);
    r.ctx.state.inventory.ink = 0;
    r.die();
    r.tick(2);
    await r.reload();
    r.tick(0.08, 'withdraw');
    expect(r.ctx.combat.awaitingRise).toBe(true);
    expect(r.ctx.combat.retreat).toBeUndefined();
    r.tick(0.08, 'rise');
    expect(r.ctx.state.drop).toBeNull();
    expect(
      r.log
        .filter((e) => e.type === 'toast')
        .map((e) => (e.payload as { text: string }).text)
        .join(''),
    ).not.toContain('捡回');
    r.dispose();
  });
  it('does not resurrect a prompt in a different scene, an instance or an online session', async () => {
    for (const override of [{}, { net: {} }, { dungeons: { active: true } }, { arena: { inside: true } }]) {
      const r = rehearsal();
      r.die();
      Object.assign(r.ctx, override);
      await r.reload(Object.keys(override).length ? town : wild);
      expect(r.ctx.combat.alive).toBe(true);
      expect(r.ctx.combat.retreat).toBeUndefined();
      r.dispose();
    }
  });
  it('discards malformed or pre-v22 pending choices while preserving the paid cost', async () => {
    const r = rehearsal();
    r.die();
    const data = JSON.parse(await r.snapshot());
    for (const change of [
      { version: 21 },
      { drop: undefined },
      { drop: { ...data.drop, scene: wild } },
      { drop: { ...data.drop, scene: null } },
      ...[
        { choice: 'standing', grace: 8, hp: 80 },
        { choice: 'standing', grace: 1, hp: -1 },
        { choice: 'wait', pause: -4 },
        { choice: 'rise', pause: 60 },
        { choice: 'unknown', pause: 0 },
      ].map((defeat) => ({ player: { ...data.player, defeat } })),
    ]) {
      const state = deserializeWorld(JSON.stringify({ ...data, ...change }));
      expect(state.player?.defeat).toBeUndefined();
      expect(state.inventory.ink).toBe(25);
      expect(state.growth.xp).toBe(23);
    }
    r.dispose();
  });
});

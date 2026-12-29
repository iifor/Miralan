import { expect, it, describe } from 'vitest';
import { Group, Mesh } from 'three';
import type { Action } from '@/content/bindings';
import { SIGHTS } from '@/content/realm-sights';
import { Observation, brokenRay, railSide, GLASS_Z, REFLECTED_LAYER } from '@/systems/dungeon/observation';
import { Plan, lampSite } from '@/systems/dungeon/routes';
import { Chamber } from '@/systems/dungeon/chamber';
import { generateGarden } from '@/systems/dungeon/generate';
import { EchoWell } from '@/systems/echo-well';
import { headless } from './support/headless';

const input = (...keys: Action[]) => ({
  pressed: (key: Action) => keys.includes(key),
  held: (key: Action) => keys.includes(key),
  takeLook: () => ({ yaw: 0, pitch: 0 }),
});

describe('optional moments in a realm', () => {
  it('keeps the pier clear of bridges and its footprints on the boards across layouts', () => {
    for (let seed = 0; seed < 128; seed++) {
      const plan = new Plan(2, seed);
      const tile = plan.lamps[2]!;
      const { x, y, z } = tile;
      const side = railSide(tile);
      expect(plan.at(x + side, z + GLASS_Z)).toBeUndefined();
      expect(plan.at(x + side, z - 10)).toBeUndefined();
      for (let i = 0; i < 19; i++) expect(plan.at(x + side, z + 1.17 - 0.506 * i)?.y).toBe(y);
    }
  });

  for (const kind of [0, 1, 2])
    for (const seed of [84230, 84231]) {
      it(
        'uses the same physical lamps, camera and input in ' + kind + '/' + seed,
        () => {
          const pack = seed % 2 ? generateGarden(kind, seed) : undefined;
          const room = new Chamber(kind, seed, pack?.data.noise);
          try {
            room.buildFloor();
            for (const _ of room.buildSections(pack?.data)) {
              /* drain */
            }
            const pos = room.body.pos,
              tile = room.plan.lamps[2]!,
              lamp = lampSite(tile);
            const state = room.observation;
            const side = Math.sign(tile.x);
            function tick(times: number, ...keys: Action[]) {
              for (let i = 0; i < times; i++) room.step(input(...keys), 0.05);
            }
            const look = (pitch: number, yaw = 0) =>
              room.step(
                {
                  ...input(),
                  takeLook: () => ({
                    yaw: yaw - room.camera.rotation.y,
                    pitch: pitch - room.camera.rotation.x,
                  }),
                },
                0.05,
              );
            pos.set(lamp.x, tile.y + 0.01, tile.z + 1.98);
            tick(1);
            expect(room.hint).toContain('唤醒');
            tick(2, 'talk');
            expect(state.active).toBe(false);
            expect(state.charge).toBe(0);
            expect(room.progress).toBe(0);
            tick(1, 'interact');
            expect(room.progress).toBe(1);
            room.guided = false;
            look(0);
            tick(70);
            expect(room.hint).toBe('');
            if (kind === 0) {
              pos.x = tile.x;
              look(0.924);
              tick(11, 'talk');
              expect(state.charge).toBeGreaterThan(0.26);
              tick(1, 'forward', 'talk');
              expect(state.charge).toBe(0);
              tick(10, 'talk');
              tick(1, 'jump', 'talk');
              expect(state.charge).toBe(0);
              tick(21);
              tick(28, 'talk');
              tick(1);
              expect(state.charge).toBe(0);
              look(0.924, Math.PI);
              tick(34, 'talk');
              expect(state.active).toBe(false);
              look(0.924, Math.PI * 2);
              tick(34, 'talk');
            } else if (kind === 1) {
              expect(state.tile.x).toBe(lamp.x);
              tick(1, 'talk');
              expect(state.active).toBe(false);
              tick(7, side > 0 ? 'left' : 'right');
              expect(state.aligned).toBe(true);
              expect(Math.abs(state.shadow - brokenRay(lamp))).toBeLessThan(0.2);
              expect(room.hint).toContain('刻痕');
              tick(1, 'talk');
            } else {
              const pier = room.scene.getObjectByName('moon-pier')!;
              const phantom = pier.children.filter((k) => k.layers.isEnabled(REFLECTED_LAYER));
              expect(phantom).toHaveLength(1);
              phantom[0]!.traverse((k) => expect(k.layers.isEnabled(0)).toBe(false));
              tick(7, side > 0 ? 'left' : 'right');
              tick(20, 'forward');
              tick(6, side > 0 ? 'right' : 'left');
              tick(23, 'forward');
              expect(room.body.onGround).toBe(true);
              expect(pos.z - tile.z).toBeLessThan(-7);
              tick(1, 'talk');
              expect(state.active).toBe(false);
              look(-0.56);
              tick(1);
              expect(room.hint).toContain('灯影');
              tick(1, 'talk');
              tick(21);
              expect(phantom[0]!.visible).toBe(false);
            }
            expect(state.active).toBe(true);
            expect(room.hint).toBe(SIGHTS[kind]!.line);
            expect(room.open).toBe(false);
            expect(room.echoes.every((e) => !e.found)).toBe(true);
            expect(room.progress).toBe(1);
            const age = state.age;
            tick(2, 'talk');
            expect(state.age).toBeGreaterThan(age);
            room.reset();
            expect(state).toMatchObject({ active: false, lightAge: 0, charge: 0, age: 0, aligned: false });
            expect(room.progress).toBe(0);
            expect(room.hint).not.toContain(SIGHTS[kind]!.line);
          } finally {
            room.dispose();
          }
        },
        30000,
      );
    }

  it('cannot guess a hidden scene by pressing T from the entrance or in the air', () => {
    for (const kind of [0, 1, 2]) {
      const tile = new Plan(kind, 7).lamps[2]!;
      const state = new Observation(kind, tile);
      const p = { x: 0, y: 0, z: 9 };
      const flags = {
        p,
        yaw: 0,
        pitch: -0.5,
        moving: false,
        grounded: true,
        lit: true,
        guided: true,
        held: true,
        press: true,
      };
      expect(state.step(0.1, flags)).toBe(false);
      expect(state.hint).toBe('');
      Object.assign(p, { x: tile.x + railSide(tile), y: tile.y, z: tile.z - 8 });
      expect(state.step(0.1, { ...flags, grounded: false })).toBe(false);
      expect(state.step(0.1, { ...flags, lit: false })).toBe(false);
      expect(state.hint).toBe('');
    }
  });

  it('changes the reflected image as the player changes village, and turns the dial with the calendar', () => {
    const { ctx } = headless(),
      parent = new Group(),
      memory = new EchoWell(parent, ctx);
    const surface = parent.getObjectByName('journey:water-memory')!;
    expect(surface.visible).toBe(false);
    memory.show(0, 10, false);
    expect(surface.children).toHaveLength(2);
    expect(surface.visible).toBe(true);
    memory.show(1, 10, true);
    const hand = surface.children.at(-1)!;
    const before = hand.rotation.y;
    ctx.state.calendarOffset += 47;
    memory.show(1, 10, true);
    expect(hand.rotation.y).not.toBe(before);
    memory.show(2, 10, true);
    expect(surface.children).toHaveLength(1);
    expect(hand.parent).toBeNull();
    memory.show(undefined, 10, false);
    expect(surface.visible).toBe(false);
    surface.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    memory.dispose();
  });
});

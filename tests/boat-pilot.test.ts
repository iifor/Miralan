import { readFile } from 'node:fs/promises';
import { Euler, Group, PerspectiveCamera, Scene, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { characterModelPath, defaultLook } from '@/content/characters';
import { PLAYER_MODEL_ROSTER } from '@/content/player-model-roster';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { ResidentFigure } from '@/systems/figures/kaykit-villager';
import { NativeModelActors } from '@/systems/figures/native-model-actors';
import { residentMotions } from '@/systems/figures/resident-models';
import { oarGrip } from '@/systems/figures/rowing';
import { PlayerFigures } from '@/systems/figures/player-figure';
import { InfectionSystem } from '@/systems/combat/infection';
import { PlayerSystem } from '@/systems/player/player';
import { PlayerFollowView } from '@/systems/player/spectator';
import type { ToolBelt } from '@/systems/tools/tool';
import { headless } from './support/headless';

it.each([true, false])(
  'uses one body for the seat, the helm and disembarking (traveller %s)',
  (observing) => {
    const { ctx } = headless();
    ctx.state.observing = observing;
    Object.assign(ctx, {
      wilderness: { heightAt: () => 0, entrancesNear: () => [] },
      renderer: { camera: new PerspectiveCamera(), scene: new Scene() },
    });
    Object.assign(ctx.input, { takeLook: () => ({ yaw: 0, pitch: 0 }) });
    const player = new PlayerSystem(ctx, false, true);
    Object.assign(ctx, { player });
    const view = new PlayerFollowView(ctx, player, {
      inHand: () => ({ item: null, aiming: false }),
    } as ToolBelt);
    const ink = new InfectionSystem(ctx, () => player.currentLook, true);
    const draw = vi.spyOn(PlayerFigures.prototype, 'draw').mockReturnValue(undefined);
    const tick = () => {
      draw.mockClear();
      player.update(1 / 60);
      ink.update(1 / 60);
      view.update(1 / 60);
      expect(draw).toHaveBeenCalledTimes(1);
      return draw.mock.calls[0]![1];
    };
    try {
      player.teleport(new Vector3(0, 2, 5));
      tick();
      for (const standing of [false, true]) {
        player.pilotBoat = () => ({ yaw: 0.54, roll: 0.12, standing });
        player.rowing = standing ? undefined : { left: 0.7, right: -0.7 };
        player.yaw = -0.3;
        expect(tick()).toMatchObject({ yaw: 0.54, rest: { sitting: standing ? 0 : 1, groundRoll: 0.12 } });
      }
      player.teleport(new Vector3(0, 2, 5));
      expect(tick().rest).toBeUndefined();
    } finally {
      draw.mockRestore();
      ink.dispose();
      view.dispose();
      player.dispose();
    }
  },
);

it.each(PLAYER_MODEL_ROSTER.human)(
  '$name follows the actual oar handles at the edge of the chart',
  async (hero) => {
    const bytes = await readFile(new URL('../public/' + characterModelPath(hero.look), import.meta.url));
    const gltf = await sharedGltfLoader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      '',
    );
    const actors = new NativeModelActors(new Group());
    const body = new ResidentFigure(gltf, 0, residentMotions(hero.key));
    actors.bindPortrait(hero.key, gltf, body);
    const at = new Vector3(-263400, -0.48, 1322492);
    const yaw = 1.32;
    const pose = {
      x: at.x,
      y: at.y,
      z: at.z,
      yaw,
      pitch: 0.1,
      walk: 0,
      stride: 0,
      air: false,
      glide: false,
      hurt: 0,
      dying: -1,
      t: 0,
    };
    const rotation = new Euler(0, yaw, 0.025, 'YXZ');
    const rest = { sitting: 1, lying: 0, groundPitch: 0, groundRoll: rotation.z };
    const bone = (name: string) => body.model.getObjectByName(name)!;
    const draw = (rowing?: { left: number; right: number }) => {
      actors.begin();
      actors.draw(
        { ...defaultLook(hero.look), profession: 'swordsman' },
        { ...pose, rest: rowing ? rest : undefined, rowing },
      );
      actors.end();
    };
    try {
      const hand = (side: string) => bone('Fist_' + side);
      const socket = (side: string) => {
        const palm = bone('IndexFinger1_' + side).position.y;
        return hand(side).localToWorld(
          new Vector3(side === 'L' ? 0.024 : -0.024, 0.945, -0.331).multiplyScalar(palm),
        );
      };
      let worst = 0;
      draw();
      expect(bone('miralan-gear-R').visible).toBe(true);
      for (let i = 0; i < 60; i++) {
        pose.t += 1 / 30;
        const left = i < 8 ? 0 : (i - 8) / 3;
        const right = i < 32 ? left : -left;
        rest.groundRoll = rotation.z = 0.038 * Math.sin(i * 0.51);
        draw({ left, right });
        expect(bone('miralan-gear-R').visible).toBe(false);
        for (const [side, sign] of [
          ['L', -1],
          ['R', 1],
        ] as const) {
          const target = oarGrip(new Vector3(), sign, side === 'L' ? left : right)
            .applyEuler(rotation)
            .add(at);
          const gap = socket(side).distanceTo(target);
          worst = Math.max(worst, gap);
        }
      }
      expect(worst).toBeLessThan(0.015);
      draw();
      expect(bone('miralan-gear-R').visible).toBe(true);
    } finally {
      actors.dispose();
    }
  },
);

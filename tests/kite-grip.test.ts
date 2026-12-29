import { readFile } from 'node:fs/promises';
import { Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { characterModelPath, defaultLook } from '@/content/characters';
import { PLAYER_MODEL_ROSTER, HERO_CLASSES } from '@/content/player-model-roster';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { ResidentFigure } from '@/systems/figures/kaykit-villager';
import { NativeModelActors } from '@/systems/figures/native-model-actors';
import { residentMotions } from '@/systems/figures/resident-models';
import { animalModelUrl, InkAnimal } from '@/systems/combat/ink-animal';
import { unwind } from '@/systems/wind-kite';
import { Reel } from '@/world/wind-line';

it.each(PLAYER_MODEL_ROSTER.human)(
  '$name keeps the line and reel in different hands, also far from the origin',
  async (hero) => {
    const bytes = await readFile(new URL('../public/' + characterModelPath(hero.look), import.meta.url));
    const gltf = await sharedGltfLoader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      '',
    );
    const actors = new NativeModelActors(new Group());
    const body = new ResidentFigure(gltf, 0, residentMotions(hero.key));
    actors.bindPortrait(hero.key, gltf, body);
    const palm = (side: string) =>
      body.model.getObjectByName('Fist_' + side)!.getWorldPosition(new Vector3());
    const at = new Vector3(17184, 3.4, 1322492);
    const yaw = 0.72;
    const toward = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const kite = { yaw, reel: new Reel(), palm: new Vector3(), spool: new Vector3(), posed: false };
    const pose = {
      x: at.x,
      y: at.y,
      z: at.z,
      yaw,
      pitch: 0.14,
      walk: 0,
      stride: 0,
      air: false,
      glide: false,
      hurt: 0,
      dying: -1,
      t: 1,
    };
    try {
      for (const profession of HERO_CLASSES) {
        const draw = (k?: typeof kite) => {
          actors.begin();
          actors.draw({ ...defaultLook(hero.look), profession }, { ...pose, kite: k });
          actors.end();
        };
        draw();
        draw();
        const initialR = palm('R'),
          initialL = palm('L');
        for (const [drawn, height] of [
          [0, 0],
          [1, 0.24],
          [1, 0.96],
        ] as const) {
          kite.reel.draw = drawn;
          kite.reel.height = height;
          if (height > 0.85) kite.reel.flying = 'high';
          else kite.reel.flying = undefined;
          draw(kite);
          expect(kite.posed).toBe(true);
          expect(kite.palm.distanceTo(palm('R'))).toBeLessThan(0.12);
          expect(kite.spool.distanceTo(palm('L'))).toBeLessThan(0.12);
          expect(kite.palm.distanceTo(kite.spool)).toBeGreaterThan(0.17);
          expect(kite.palm.clone().sub(at).dot(toward)).toBeGreaterThan(0.13);
          expect(kite.palm.y).toBeGreaterThan(kite.spool.y);
        }
        draw();
        expect(palm('R').distanceTo(initialR)).toBeLessThan(0.005);
        expect(palm('L').distanceTo(initialL)).toBeLessThan(0.005);
      }
    } finally {
      actors.dispose();
    }
  },
);

it('unwinds at the silk, never through the wooden hub, when the guiding hand rises', () => {
  const eye = new Vector3(-0.24, -0.5, 0.11);
  const hub = new Vector3(),
    q = new Quaternion(),
    exit = new Vector3();
  for (const distance of [0.16, 0.35, 0.6]) {
    for (const turn of [0, 0.8, 1.6, Math.PI]) {
      for (const lift of [0, 0.21, 0.4]) {
        const palm = eye.clone().add(new Vector3(distance, lift, 0));
        unwind(eye, palm, turn, hub, q, exit);
        const axis = new Vector3(0, 1, 0).applyQuaternion(q);
        const radius = exit.clone().sub(hub);
        const line = palm.clone().sub(exit).normalize();
        expect(eye.distanceTo(hub)).toBeCloseTo(0.088, 5);
        expect(radius.length()).toBeCloseTo(0.054, 5);
        expect(radius.dot(axis)).toBeCloseTo(0, 5);
        expect(radius.dot(line)).toBeCloseTo(0, 5);
        expect(line.dot(axis)).toBeCloseTo(0, 5);
      }
    }
  }
});

it.each(PLAYER_MODEL_ROSTER.ink)(
  '$name holds a thread on the moving muzzle, even across a world seam',
  async ({ key }) => {
    const file = animalModelUrl(key);
    const bytes = await readFile(
      new URL('../public/' + file.slice(file.indexOf('models/')), import.meta.url),
    );
    const asset = await sharedGltfLoader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      '',
    );
    const material = new MeshBasicMaterial();
    const animal = new InkAnimal(key, asset, material);
    const out = new Vector3(),
      local = new Vector3();
    const samples: Vector3[] = [];
    try {
      for (const yaw of [0, -1.3, 1.9]) {
        for (const t of [0, 0.25, 0.5, 1]) {
          const position = new Vector3(17184, 3.4, 1322492);
          animal.pose(
            {
              x: position.x,
              y: position.y,
              z: position.z,
              yaw,
              t,
              walk: 0,
              stride: 0,
              air: false,
              attack: -1,
              hurt: 0,
              dying: -1,
              colors: [],
              nativeOnly: true,
            },
            1.65,
          );
          expect(animal.takeLine(out)).toBe(true);
          // The ink spirit leans into a turn and catches up over a few ticks.
          // Measure against the rendered snout, not the next target heading.
          local
            .copy(out)
            .sub(position)
            .applyAxisAngle(new Vector3(0, 1, 0), Math.PI - animal.root.rotation.y);
          expect(Math.abs(local.x)).toBeLessThan(0.25);
          expect(local.z).toBeLessThan(-0.32);
          expect(local.y).toBeGreaterThan(0.45);
          expect(local.y).toBeLessThan(1.9);
          if (yaw === 0) samples.push(local.clone());
        }
      }
      expect(samples.some((p) => p.distanceTo(samples[0]!) > 0.001)).toBe(true);
    } finally {
      animal.dispose();
      material.dispose();
    }
  },
);

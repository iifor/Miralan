import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { characterModelPath, defaultLook } from '@/content/characters';
import { HERO_CLASSES, PLAYER_MODEL_ROSTER } from '@/content/player-model-roster';
import { sharedGltfLoader } from '@/engine/render/gltf-loader';
import { NativeModelActors } from '@/systems/figures/native-model-actors';
import type { PlayerPose } from '@/systems/figures/player-pose';
import * as residents from '@/systems/figures/resident-models';
import { HeroGear } from '@/systems/figures/hero-gear';

const idle: PlayerPose = {
  x: 0, y: 0, z: 0, yaw: Math.PI, pitch: 0, walk: 0, stride: 0, air: false, glide: false, hurt: 0, dying: -1, t: 0,
};

it.each(PLAYER_MODEL_ROSTER.human)('$name holds the current class ornaments in the correct palms', async hero => {
  const bytes = await readFile(new URL('../public/' + characterModelPath(hero.look), import.meta.url));
  const source = await sharedGltfLoader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '',
  );
  const group = new T.Group();
  const actors = new NativeModelActors(group);
  const loaded = vi.spyOn(residents, 'loadResident').mockResolvedValue(source);
  vi.stubGlobal('window', {});
  try {
    const base = defaultLook(hero.look);
    actors.draw(base, idle);
    await Promise.resolve();
    for (const profession of HERO_CLASSES) {
      const look = { ...base, profession };
      const draw = (patch: Partial<PlayerPose>) => {
        actors.begin();
        actors.draw(look, { ...idle, ...patch });
        actors.end();
        group.updateMatrixWorld(true);
      };
      draw({});
      const hands = profession === 'assassin' ? ['R', 'L'] : [profession === 'archer' ? 'L' : 'R'];
      const meshes = hands.map(hand => group.getObjectByName('miralan-gear-' + hand) as T.Mesh);
      expect(group.getObjectsByProperty('type', 'Mesh').filter(m => m.name.startsWith('miralan-gear-'))).toHaveLength(hands.length);
      const v = new T.Vector3(), w = new T.Vector3();
      const frame = new T.Quaternion();
      for (const [index, mesh] of meshes.entries()) {
        const suffix = hands[index]!;
        expect(mesh.parent?.name).toBe('Fist_' + suffix);
        expect(mesh.visible).toBe(true);
        expect(mesh.material).toBeInstanceOf(T.ShaderMaterial);
        let triangles=0;
        mesh.traverse(child=>{
          if (child instanceof T.Mesh) triangles += child.geometry.index!.count/3;
        });
        expect(triangles).toBeLessThan(2000);
        const rails=mesh.geometry.getAttribute('aPane');
        expect(rails.count).toBe(mesh.geometry.getAttribute('position').count);
        expect((mesh.material as T.ShaderMaterial).defines.HERO_GEAR).toBeDefined();
        const normals = mesh.geometry.getAttribute('normal');
        for (let i = 0; i < normals.count; i++) {
          if (Math.abs(v.fromBufferAttribute(normals, i).length() - 1) > 0.001) throw Error('invalid normal');
        }
        const middle = group.getObjectByName('MiddleFinger1_' + suffix)!;
        const checkGrip = () => {
          expect(mesh.visible).toBe(true);
          expect(mesh.getWorldPosition(v).distanceTo(middle.getWorldPosition(w))).toBeLessThan(0.033);
          expect(mesh.quaternion.length()).toBeCloseTo(1);
          // Distance to a knuckle alone cannot tell a held blade from
          // one passing straight through the wearer's palm.
          const shaft=v.set(0,1,0).applyQuaternion(mesh.quaternion);
          const channel=w.set(suffix==='R'?-1:1,.186,.193).normalize();
          expect(shaft.dot(channel)).toBeGreaterThan(.9999);
        };
        checkGrip();
        const prev = mesh.getWorldQuaternion(new T.Quaternion());
        const q = new T.Quaternion();
        const pos = mesh.geometry.getAttribute('position');
        let lowest = Infinity, maxTurn = 0;
        for (const mode of ['light', 'follow', 'heavy', 'walk', 'sprint'] as const) {
          const variant = mode === 'heavy' || mode === 'follow' ? mode : undefined;
          for (let frame = 0; frame <= 60; frame++) {
            const t = frame / 60;
            if (mode === 'walk' || mode === 'sprint') draw({ t, stride: mode === 'walk' ? 1 : 1.6, walk: t * Math.PI * 2 });
            else draw({ t, action: { kind: 'attack', variant, t } });
            checkGrip();
            mesh.getWorldQuaternion(q);
            if (frame > 0) maxTurn = Math.max(maxTurn, q.angleTo(prev));
            prev.copy(q);
            for (let i = 0; i < pos.count; i++)
              lowest = Math.min(lowest, v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y);
          }
        }
        // Near vertical camera angles used to fold the arm through the
        // head and drive the staff or sword beneath the standing plane.
        for (const pitch of [-1.49, -.84, .84, 1.49]) {
          const step = new T.Quaternion();
          for (let i=0;i<=60;i++) {
            const t=i/60;
            draw({ t, pitch, action:{kind:'attack',t} });
            checkGrip();
            mesh.getWorldQuaternion(frame);
            if (i) maxTurn=Math.max(maxTurn,frame.angleTo(step));
            step.copy(frame);
            for(let j=0;j<pos.count;j++) lowest = Math.min(lowest,v.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld).y);
          }
        }
        if(profession==='swordsman'){
          draw({t:5});
          const drop=mesh.getObjectByName('Blade_Tassel')!;
          const a=drop.getWorldPosition(v);
          const tip=drop.localToWorld(w.set(0,-.118,0));
          expect(a.y-tip.y).toBeGreaterThan(.077);
        }
        expect(lowest).toBeGreaterThan(0);
        expect(maxTurn).toBeLessThan(0.36);
        if (profession === 'archer') {
          const middleR = group.getObjectByName('MiddleFinger1_R')!;
          draw({ prep: { variant: 'heavy', fraction: 1 } });
          expect(mesh.children).toHaveLength(2);
          for (const strand of mesh.children as T.Mesh[]) {
            expect(strand.material).toBe(mesh.material);
            expect(strand.getWorldPosition(v).distanceTo(middleR.getWorldPosition(w))).toBeLessThan(0.033);
            expect(strand.position.x).toBeLessThan(-0.3);
          }
          draw({ action: { kind: 'attack', variant: 'heavy', t: 0.49 } });
          expect(mesh.children[0]!.position.x).toBeCloseTo(-0.17);
        }
      }
      for (const patch of [{ held: 'staff' as const }, { swim: true }, { glide: true }, { dying: 0 },
        { flight: { blend: 0.2, pitch: 0, bank: 0 } }, { rest: { sitting: 1, lying: 0, groundPitch: 0, groundRoll: 0 } }]) {
        draw(patch);
        expect(meshes.every(mesh => !mesh.visible)).toBe(true);
      }
    }
  } finally {
    actors.dispose();
    loaded.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('shares immutable geometry across game and studio while restoring hand animation on reset', () => {
  const model = () => {
    const hand = new T.Group(), finger = new T.Bone();
    hand.name = 'Fist_R';
    finger.name = 'IndexFinger1_R';
    finger.position.y = 0.2;
    hand.add(finger);
    return hand;
  };
  const a = model(), b = model();
  const game = new HeroGear(a), studio = new HeroGear(b, true);
  const look = { ...defaultLook('yanzhou'), profession: 'swordsman' as const };
  game.update(look, idle);
  studio.update(look, idle);
  const first = a.getObjectByName('miralan-gear-R') as T.Mesh;
  const second = b.getObjectByName('miralan-gear-R') as T.Mesh;
  expect(first.geometry).toBe(second.geometry);
  expect(second.material).toBeInstanceOf(T.MeshStandardMaterial);
  expect(second.geometry.getAttribute('color').count).toBe(second.geometry.getAttribute('position').count);
  const dispose = vi.fn();
  first.geometry.addEventListener('dispose', dispose);
  game.dispose();
  expect(first.parent).toBeNull();
  expect(dispose).not.toHaveBeenCalled();
  expect(b.children[0]!.quaternion.z).not.toBe(0);
  studio.reset();
  expect(b.children[0]!.quaternion.z).toBe(0);
  studio.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});

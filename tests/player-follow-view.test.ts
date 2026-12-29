import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { InkTransition, localInk } from '@/systems/figures/ink-transition';
import { PlayerFollowView } from '@/systems/player/spectator';
import { playerAimPoint } from '@/systems/player/aim-point';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import type { PlayerSystem } from '@/systems/player/player';
import type { ToolBelt } from '@/systems/tools/tool';
import { headless } from './support/headless';
import { Input } from '@/engine/input/input';

it('shows pending turns between fixed ticks without consuming or doubling input', () => {
  const { ctx, place } = headless();
  place(0, 0, 0);
  const input = new Input({} as HTMLCanvasElement, new AbortController().signal, false);
  const eye = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  eye.position.copy(ctx.player.eye);
  Object.assign(ctx, { input, renderer: { scene: new Scene(), camera: eye, renderFrame: vi.fn() } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'dry', body: { vel: new Vector3() },
  });
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, { inHand: () => ({}) } as ToolBelt);
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
  try {
    view.update(1 / 60);
    view.render();
    const original = view.camera.quaternion.clone();
    input.turnDegrees(10, 0);
    view.interpolate(0.2);
    view.render();
    expect(original.angleTo(view.camera.quaternion)).toBeCloseTo(Math.PI / 18, 5);
    input.turnDegrees(5, 0);
    view.interpolate(0.7);
    view.render();
    const preview = view.camera.quaternion.clone();
    expect(original.angleTo(preview)).toBeCloseTo(Math.PI / 12, 5);
    expect(ctx.player.forward.toArray()).toEqual([0, 0, -1]);
    expect(eye.rotation.y).toBe(0);
    const turn = input.takeLook();
    expect(turn.yaw).toBeCloseTo(-Math.PI / 12);
    expect(input.peekLook()).toBeUndefined();
    eye.rotation.set(0, turn.yaw, 0, 'YXZ');
    ctx.player.forward.applyQuaternion(eye.quaternion);
    view.interpolate(0);
    view.render();
    expect(preview.angleTo(view.camera.quaternion)).toBeCloseTo(0, 5);
  } finally {
    clock.mockRestore();
    view.dispose();
  }
});

it('eases the follow distance with movement, leaves the lens alone and settles at rest', () => {
  const { ctx } = headless();
  const eye = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  Object.assign(ctx, { renderer: { scene: new Scene(), camera: eye, renderFrame: vi.fn() } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'dry', body: { vel: new Vector3() },
  });
  const belt = { inHand: () => ({ item: null }) } as ToolBelt;
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, belt);
  const now = vi.spyOn(performance, 'now');
  let time = 1000;
  function advance(speed: number) {
    ctx.player.position.z -= speed / 60;
    eye.position.copy(ctx.player.eye);
    now.mockReturnValue(time += 1000 / 60);
    view.update(1 / 60);
    view.render();
    return view.camera.position.distanceTo(eye.position);
  }
  try {
    const rest = advance(0);
    const first = advance(8);
    for (let i = 0; i < 75; i++) advance(8);
    expect(advance(8)).toBeGreaterThan(rest + 0.28);
    expect(first).toBeLessThan(rest + 0.1);
    for (let i = 0; i < 90; i++) advance(0);
    expect(advance(0)).toBeCloseTo(rest, 2);
    expect(view.camera.fov).toBe(65);
  } finally {
    now.mockRestore();
    view.dispose();
  }
});

it('eases parallax in both directions at a trunk edge but follows the first aimed frame exactly', () => {
  const { ctx, combat, place } = headless();
  place(0, 4, 0);
  const eye = new PerspectiveCamera(72, 16 / 9, 0.1, 100);
  eye.position.copy(ctx.player.eye);
  Object.assign(ctx, { renderer: { scene: new Scene(), camera: eye, renderFrame: vi.fn() } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'dry', body: { vel: new Vector3() },
  });
  let aiming = false;
  const belt = { inHand: () => ({ item: null, aiming }) } as ToolBelt;
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, belt);
  const range = vi.spyOn(combat, 'aimDistance');
  const clock = vi.spyOn(performance, 'now');
  let time = 1000;
  const frame = (distance: number) => {
    range.mockReturnValue(distance);
    clock.mockReturnValue(time += 1000 / 30);
    ctx.state.clock += 1 / 30;
    view.update(1 / 30);
    view.render();
    return view.camera.quaternion.clone();
  };
  try {
    const near = frame(19);
    const leaving = near.angleTo(frame(45));
    expect(leaving).toBeGreaterThan(0);
    expect(leaving).toBeLessThan(Math.PI / 720);
    expect(playerAimPoint(ctx).distanceTo(ctx.player.eye)).toBeCloseTo(45);
    for (let i = 0; i < 30; i++) frame(45);
    const far = frame(45);
    expect(near.angleTo(far)).toBeGreaterThan(3 * leaving);
    expect(far.angleTo(frame(19))).toBeLessThan(Math.PI / 720);
    aiming = true;
    frame(4);
    view.camera.updateMatrixWorld();
    const hit = playerAimPoint(ctx).clone().project(view.camera);
    expect(Math.hypot(hit.x, hit.y)).toBeLessThan(1e-6);
  } finally {
    range.mockRestore();
    clock.mockRestore();
    view.dispose();
  }
});

it('keeps an underwater shelf out of the free-look pan and retains the real shot point', () => {
  const { ctx, place, combat } = headless();
  place(0, WATER_LEVEL, 0, new Vector3(0, -0.1, -1));
  const eye = new PerspectiveCamera(72, 16 / 9, 0.1, 100);
  eye.position.copy(ctx.player.eye);
  eye.lookAt(ctx.player.eye.clone().add(ctx.player.forward));
  Object.assign(ctx, { renderer: { scene: new Scene(), camera: eye, renderFrame: vi.fn() } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'wading', body: { vel: new Vector3() },
  });
  let aiming = false;
  const belt = { inHand: () => ({ item: null, aiming }) } as ToolBelt;
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, belt);
  const range = vi.spyOn(combat, 'aimDistance');
  const surface = ctx.player.eye.clone().addScaledVector(
    ctx.player.forward, (WATER_LEVEL - ctx.player.eye.y) / ctx.player.forward.y,
  );
  try {
    for (const distance of [24.25, 43.25, 24.25]) {
      ctx.state.clock += 1 / 60;
      range.mockReturnValue(distance);
      view.update(1 / 60);
      view.render();
      view.camera.updateMatrixWorld();
      const projected = surface.clone().project(view.camera);
      expect(Math.hypot(projected.x, projected.y)).toBeLessThan(1e-6);
      expect(playerAimPoint(ctx).distanceTo(ctx.player.eye)).toBeCloseTo(distance, 6);
    }
    // When the swimmer's eyes are barely above the water, keep looking
    // ahead through the shoulder-to-centre transition, not down at the feet.
    place(0, WATER_LEVEL - 1.35, 0, new Vector3(0, -0.1, -1));
    eye.position.copy(ctx.player.eye);
    ctx.state.clock += 1 / 60;
    view.update(1 / 60);
    view.render();
    view.camera.updateMatrixWorld();
    const ahead = ctx.player.eye.clone().addScaledVector(ctx.player.forward, 12).project(view.camera);
    expect(Math.hypot(ahead.x, ahead.y)).toBeLessThan(1e-6);
    aiming = true;
    view.update(1 / 60);
    view.render();
    view.camera.updateMatrixWorld();
    const hit = playerAimPoint(ctx).clone().project(view.camera);
    expect(Math.hypot(hit.x, hit.y)).toBeLessThan(1e-6);
  } finally {
    range.mockRestore();
    view.dispose();
  }
});

it('centres the follow camera while swimming and returns to the correct shoulder on shore', () => {
  const { ctx } = headless();
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  camera.position.copy(ctx.player.eye);
  const renderFrame = vi.fn((_position: Vector3, view: PerspectiveCamera) => view.position.x);
  Object.assign(ctx, { renderer: { scene: new Scene(), camera, renderFrame } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'swimming', body: { vel: new Vector3() },
  });
  const belt = { inHand: () => ({ item: null }) } as ToolBelt;
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, belt);
  try {
    for (let i = 0; i < 60; i++) view.update(1 / 60);
    view.render();
    expect(renderFrame.mock.results.at(-1)!.value).toBeCloseTo(0, 3);
    Object.assign(ctx.player, { waterMode: 'wading' });
    // The first 30 Hz frame back on the bank should not move sideways by
    // a hand span. The camera also needs to move on intermediate renders.
    for (let i = 0; i < 2; i++) view.update(1 / 60);
    const shoulderAt = (alpha: number) => {
      view.interpolate(alpha);
      view.render();
      return view.camera.position.x;
    };
    const start = shoulderAt(0), mid = shoulderAt(0.5), end = shoulderAt(1);
    expect(start).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(end);
    expect(end).toBeGreaterThan(-0.03);
    Object.assign(ctx.player, { waterMode: 'dry' });
    for (let i = 0; i < 60; i++) view.update(1 / 60);
    view.render();
    expect(renderFrame.mock.results.at(-1)!.value).toBeLessThan(-0.45);
  } finally { view.dispose(); }
});

it('keeps the horizon steady between eye samples on the first step out of water', () => {
  const { ctx, place, combat } = headless();
  const eye = new PerspectiveCamera(72, 16 / 9, 0.1, 100);
  place(0, WATER_LEVEL - 1.4, 0);
  eye.position.copy(ctx.player.eye);
  Object.assign(ctx, { renderer: { scene: new Scene(), camera: eye, renderFrame: vi.fn() } });
  Object.assign(ctx.player, {
    currentLook: { character: 'rpg/Ranger' }, waterMode: 'swimming', body: { vel: new Vector3() },
  });
  const range = vi.spyOn(combat, 'aimDistance').mockReturnValue(3.5);
  const belt = { inHand: () => ({ item: null, aiming: false }) } as ToolBelt;
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, belt);
  try {
    for (let i = 0; i < 30; i++) view.update(1 / 60);
    const start = eye.position.clone();
    Object.assign(ctx.player, { waterMode: 'wading' });
    place(0, WATER_LEVEL - 1.3, -0.06);
    eye.position.copy(ctx.player.eye);
    view.update(1 / 60);
    const hit = playerAimPoint(ctx).clone();
    eye.position.copy(start);
    view.interpolate(0);
    view.render();
    view.camera.updateMatrixWorld();
    const projected = start.addScaledVector(ctx.player.forward, 3.5).project(view.camera);
    expect(Math.hypot(projected.x, projected.y)).toBeLessThan(1e-6);
    expect(playerAimPoint(ctx)).toEqual(hit);
  } finally {
    range.mockRestore();
    view.dispose();
  }
});

it('changes shoulders with the model while keeping the same point centred', () => {
  const { ctx, place, physics } = headless();
  place(0, 0, 0);
  physics.addBox('target', { x: -1, y: 0, z: -6 }, { x: 1, y: 4, z: -5 });
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  camera.position.copy(ctx.player.eye);
  const sides: number[] = [];
  const renderFrame = (_position: Vector3, view: PerspectiveCamera) => {
    view.updateMatrixWorld();
    sides.push(Math.sign(view.position.x));
    const focus = new Vector3(0, camera.position.y, -5).project(view);
    expect(focus.x).toBeCloseTo(0, 6);
    expect(focus.y).toBeCloseTo(0, 6);
  };
  Object.assign(ctx, { renderer: { scene: new Scene(), camera, renderFrame } });
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, {} as ToolBelt);
  try {
    for (const character of ['boatman', 'rpg/Ranger', 'rpg/Ranger', 'knight']) {
      Object.assign(ctx.player, { currentLook: { character } });
      view.render();
    }
    expect(sides).toEqual([1, -1, -1, 1]);
  } finally { view.dispose(); }
});

it('centres the nearer enemy at the exact hit point without applying damage while aiming', () => {
  const { ctx, combat, physics, place } = headless();
  place(0, 0, 0);
  const damage = vi.fn(() => false);
  combat.addTargets({ raycast: (_eye, _dir, max) => max >= 3 ? { dist: 3, damage } : null,
    inSphere: () => [], inArc: () => [] });
  physics.addBox('wall', { x: -2, y: 0, z: -9 }, { x: 2, y: 4, z: -8 });
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  camera.position.copy(ctx.player.eye);
  const renderFrame = vi.fn((_position: Vector3, view: PerspectiveCamera) => {
    view.updateMatrixWorld();
    return view;
  });
  Object.assign(ctx, { renderer: { scene: new Scene(), camera, renderFrame } });
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, {} as ToolBelt);
  try {
    for (const wallFirst of [false, true]) {
      if (wallFirst) physics.addBox('cover', {x:-1,y:0,z:-2}, {x:1,y:3,z:-1});
      ctx.state.clock++;
      damage.mockClear();
      view.render();
      expect(damage).not.toHaveBeenCalled();
      const shot = combat.shoot(ctx.player.eye, ctx.player.forward, 15, 10);
      expect(shot.hitTarget).toBe(!wallFirst);
      const screen = shot.point.project(renderFrame.mock.results.at(-1)!.value);
      expect(screen.x).toBeCloseTo(0, 6);
      expect(screen.y).toBeCloseTo(0, 6);
    }
  } finally { view.dispose(); }
});

it('keeps the aim on the target while the shoulder camera pulls in at a wall', () => {
  const { ctx, place, physics } = headless();
  place(0, 0, 0);
  const eye = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  eye.position.copy(ctx.player.eye);
  physics.addBox('target', { x: -1, y: 0, z: -5 }, { x: 1, y: 3, z: -4 });
  const renderFrame = vi.fn((_position: Vector3, camera: PerspectiveCamera) => {
    camera.updateMatrixWorld();
    const target = new Vector3(0, eye.position.y, -4).project(camera);
    expect(target.x).toBeCloseTo(0);
    expect(target.y).toBeCloseTo(0);
    return camera.position.z;
  });
  Object.assign(ctx, { renderer: { scene: new Scene(), camera: eye, renderFrame } });
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, {} as ToolBelt);
  try {
    view.render();
    expect(renderFrame.mock.results[0]!.value).toBeGreaterThan(3);
    physics.addBox('wall', { x: -2, y: 0, z: 0.8 }, { x: 2, y: 4, z: 1 });
    view.render();
    expect(renderFrame.mock.results[1]!.value).toBeLessThan(0.8);
    expect(eye.position.toArray()).toEqual(ctx.player.eye.toArray());
  } finally {
    view.dispose();
  }
});

it('hides only local bodies inside the camera and restores them after jumping past cover', () => {
  const { ctx, physics, place } = headless();
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100);
  const scene = new Scene();
  const alternate = new Scene();
  const other = new Scene();
  scene.add(alternate, other);
  const ink = new InkTransition(false);
  ink.localBody = alternate;
  localInk.set(ctx, ink);
  const frames: boolean[][] = [];
  const renderFrame = () => frames.push([scene.getObjectByName('local-player-body')!.visible, alternate.visible, other.visible]);
  Object.assign(ctx, { renderer: { scene, camera, renderFrame } });
  const view = new PlayerFollowView(ctx, ctx.player as PlayerSystem, {} as ToolBelt);
  const now = vi.spyOn(performance, 'now');
  let time = 1000;
  const frame = (y: number) => {
    place(0, y, 0);
    camera.position.copy(ctx.player.eye);
    now.mockReturnValue(time += 1000 / 60);
    view.render();
    expect(alternate.visible).toBe(true);
    expect(scene.getObjectByName('local-player-body')!.visible).toBe(false);
  };
  try {
    physics.addBox('cover', { x: -2, y: 0, z: 0.44 }, { x: 2, y: 2.5, z: 1 });
    for (let jump = 0; jump < 3; jump++) {
      frame(0);
      expect(frames.at(-1)).toEqual([false, false, true]);
      for (let i = 0; i < 12; i++) frame(2.3);
      expect(frames.at(-1)).toEqual([true, true, true]);
    }
  } finally {
    now.mockRestore();
    view.dispose();
  }
});

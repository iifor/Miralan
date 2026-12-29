import { Box3, Mesh, Object3D, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { gateway } from '@/systems/dungeon/gateways';
import { WellVane, turnWell } from '@/systems/dungeon/well-chime';

it('keeps a cold, ringing and released vane attached between the underside of the beam and the stone rim', () => {
  const gate = gateway(true, -1, 'teal'),
    r = new Mesh(gate.seal);
  r.position.y = gate.y;
  const bell = new Mesh(gate.frame);
  const fixed = new Box3().setFromObject(bell, true);
  expect(fixed.max.y).toBeGreaterThan(2.15);
  expect(fixed.max.y).toBeLessThan(2.27);
  expect(fixed.min.y).toBeLessThan(1.8);
  const vane = new WellVane(),
    box = new Box3();
  let min = 2,
    max = 0;
  for (let frame = 0; frame < 240; frame++) {
    const clock = frame < 230 ? frame / 24 : frame / 24 + 2e4;
    if (frame === 120) vane.ring(clock);
    vane.update(r, clock, [9.8, -2.5], frame > 40 && frame < 186 ? 2.41 : undefined);
    box.setFromObject(r, true);
    min = Math.min(min, box.min.y);
    max = Math.max(max, box.max.y);
    expect(r.matrixWorld.elements.every(Number.isFinite)).toBe(true);
  }
  expect(min).toBeGreaterThan(1.04);
  expect(max).toBeGreaterThan(fixed.min.y);
  expect(max).toBeLessThan(2.15);
  r.geometry.dispose();
  bell.geometry.dispose();
});

it('turns the head towards the answer, only while it is still being followed', () => {
  const r = new Object3D(),
    vane = new WellVane();
  const facing = () => new Vector3(1, 0, 0).applyQuaternion(r.quaternion);
  for (let i = 0; i <= 360; i++) {
    vane.update(r, i / 60, [-3, 0], i >= 60 && i < 240 ? Math.PI / 2 : undefined);
    if (i === 0) expect(facing().x).toBeGreaterThan(0.94);
    if (i === 210) expect(facing().z).toBeLessThan(-0.97);
  }
  expect(facing().x).toBeGreaterThan(0.94);
});

it('keeps deep seals clear of the roof and legible from opposite approaches', () => {
  const gate = gateway(true, 2, 'purple');
  const frame = new Mesh(gate.frame);
  const seal = new Mesh(gate.seal);
  frame.add(seal);
  const bounds = new Box3();
  let yaw = Math.PI / 4;
  for (let i = 0; i <= 72; i++) {
    const a = (Math.PI * i) / 36;
    yaw = turnWell(yaw, 2 * Math.sin(a), 2 * Math.cos(a), i ? 1 / 8 : Infinity, i / 8);
    expect(Math.abs(Math.cos(a - yaw))).toBeGreaterThan(0.92);
    expect(Math.abs(turnWell(yaw, -2 * Math.sin(a), -2 * Math.cos(a), 0.01, i / 8) - yaw)).toBeLessThan(0.03);
    frame.rotation.y = yaw;
    frame.position.y = 0.033 * Math.sin(a * 2);
    seal.position.y = gate.y + 0.017 * Math.cos(a * 2);
    seal.rotation.z = a;
    bounds.setFromObject(frame, true);
    expect(bounds.min.y).toBeGreaterThan(1.04);
    expect(bounds.max.y).toBeLessThan(2.15);
    expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThan(0.52);
  }
  frame.geometry.dispose();
  seal.geometry.dispose();
});

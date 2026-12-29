import { Group, MeshBasicMaterial } from 'three';
import { it, expect, vi } from 'vitest';
import { createWilderness } from '@/world/wilderness/generator';
import { inkWellsNear, wellGuards } from '@/world/wilderness/ink-wells';
import { WildInkWells } from '@/systems/wilderness/ink-wells';
import { InteractionSystem } from '@/systems/interaction/interaction';
import { headless } from './support/headless';

it('keeps standing on the bank distinct from choosing a new identity in the spring', () => {
  const h = headless(),
    { ctx } = h;
  const land = createWilderness(4242);
  const spring = inkWellsNear(land, 0, 0, 1500).find((w) => wellGuards(land, w, 0).length)!;
  const interactions = new InteractionSystem(ctx);
  const apply = vi.fn(() => ({ ok: true }));
  let press = false;
  Object.assign(ctx.input, { pressed: (action: string) => press && action === 'interact' });
  Object.assign(ctx, { interactions, wilderness: land, cities: { progress: () => 0 }, apply });
  const material = new MeshBasicMaterial();
  const wells = new WildInkWells(ctx, material, new Group());
  const off = wells.add(spring);
  const at = (metres: number) => h.place(spring.x + metres, spring.y, spring.z);
  const start = () => {
    press = true;
    h.held.add('interact');
    interactions.update(0.05);
    press = false;
  };
  const tick = (frames: number) => {
    for (let i = 0; i < frames; i++) interactions.update(0.05);
  };
  try {
    ctx.state.observing = true;
    at(0);
    start();
    expect(interactions.focused?.label()).toContain('长按 E');
    tick(4);
    h.held.delete('interact');
    tick(40);
    expect(apply).not.toHaveBeenCalled();
    start();
    tick(18);
    at(3);
    tick(40);
    expect(apply).not.toHaveBeenCalled();
    expect(interactions.holdProgress).toBe(0);
    at(0);
    start();
    tick(15);
    ctx.state.heldWells.add(spring.id);
    tick(35);
    expect(apply).not.toHaveBeenCalled();
    ctx.state.heldWells.delete(spring.id);
    start();
    tick(29);
    expect(apply).not.toHaveBeenCalled();
    tick(2);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith({ kind: 'enterInkWell', well: spring.id });
    ctx.state.observing = false;
    at(3);
    start();
    expect(apply).toHaveBeenLastCalledWith({ kind: 'cleanse', well: spring.id });
  } finally {
    off();
    interactions.dispose();
    wells.dispose();
    material.dispose();
  }
});

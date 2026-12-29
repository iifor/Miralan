import { afterEach, expect, it, vi } from 'vitest';
import { notesKey, onlineNotesKey } from '@/game/personal-notes';
import { FieldNotes } from '@/shell/journal/field';
import { MemoryKeyValue } from '@/world/store';
import { createWorldState } from '@/world/state';
import { headless } from './support/headless';

const arrived = () => {
  const state = createWorldState('host', 73);
  state.player = { scene: { kind: 'wild' }, x: 3, y: 1, z: 4, yaw: 1 };
  return state;
};
const oldKey = 'host:73';
afterEach(() => vi.unstubAllGlobals());

it('keeps solo records intact, including when an identically named server exists', async () => {
  const state = arrived();
  const kv = new MemoryKeyValue();
  kv.setItem('miralan:last', 'host');
  kv.setItem('miralan:journal:' + oldKey, '{}');
  expect(notesKey({ state })).toBe(oldKey);
  expect(await onlineNotesKey(state, 300, kv)).not.toBe(oldKey);
});

it('keeps a notebook per returning traveller even when they opened the same world on the same browser', async () => {
  const kv = new MemoryKeyValue(),
    state = arrived();
  async function read(birth: number) {
    const { ctx } = headless();
    Object.assign(ctx, { state, personalNotes: await onlineNotesKey(state, birth, kv) });
    return new FieldNotes(ctx, kv, () => {});
  }
  const a = await read(4793);
  a.select('roam');
  a.dispose();
  const b = await read(9437);
  expect(b.book.focus).not.toBe('roam');
  b.select('tide');
  b.dispose();
  expect((await read(4793)).book.focus).toBe('roam');
  expect((await read(9437)).book.focus).toBe('tide');
  expect((await read(9437)).key).not.toBe(a.key);
});

it('lets one returning player keep the old unscoped records without copying them to new arrivals or AI', async () => {
  const kv = new MemoryKeyValue(),
    state = arrived();
  kv.setItem('miralan:realms', JSON.stringify({ [oldKey]: { 0: { relics: 1, mask: 2, cleared: false } } }));
  const ai = await onlineNotesKey(state, 101, kv, false);
  expect(ai).not.toBe(oldKey);
  const fresh = { ...state, player: null };
  const newcomer = await onlineNotesKey(fresh, 159, kv);
  expect(newcomer).not.toBe(oldKey);
  expect(await onlineNotesKey(state, 159, kv)).toBe(newcomer);
  const [a, b] = await Promise.all([onlineNotesKey(state, 177, kv), onlineNotesKey(state, 204, kv)]);
  expect(a).toBe(oldKey);
  expect(b).not.toBe(oldKey);
  expect(await onlineNotesKey(state, 177, kv)).toBe(oldKey);
  expect(await onlineNotesKey(state, 204, kv)).toBe(b);
});

it('does not fail to start if the browser cannot claim a legacy notebook', async () => {
  const kv = new MemoryKeyValue(),
    state = arrived();
  kv.setItem('miralan:ferry:' + oldKey, '{}');
  vi.spyOn(kv, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  expect(await onlineNotesKey(state, 234, kv)).toBe(await onlineNotesKey(state, 234));
});

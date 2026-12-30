import { afterEach, expect, it, vi } from 'vitest';
import { SaveSystem } from '@/systems/save/save-system';
import { KeyValueStore, LocalWorldStore, MemoryKeyValue } from '@/world/store';
import { headless } from './support/headless';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function setup() {
  vi.useFakeTimers();
  const request = vi.fn((_callback: () => void) => 0);
  const cancel = vi.fn();
  vi.stubGlobal('requestIdleCallback', request);
  vi.stubGlobal('cancelIdleCallback', cancel);
  const h = headless();
  const store = new KeyValueStore(new MemoryKeyValue());
  const write = vi.spyOn(store, 'save');
  const save = new SaveSystem(h.ctx, store);
  save.markDirty();
  vi.advanceTimersByTime(2000);
  save.update(0);
  save.update(0);
  return { save, request, cancel, write, h, store };
}

it('coalesces autosaves and takes the latest position at idle time', async () => {
  const { save, request, write, h, store } = setup();
  expect(request).toHaveBeenCalledOnce();
  expect(write).not.toHaveBeenCalled();
  h.place(42, 0, 7);
  request.mock.calls[0]![0]();
  expect((await store.load(h.ctx.state.id))?.player).toMatchObject({ x: 42, z: 7 });
  expect(write).toHaveBeenCalledOnce();
  save.dispose();
});

it('flushes immediately on exit and cancels stale callbacks on disposal', async () => {
  const { save, cancel, write } = setup();
  await save.flush();
  expect(cancel).toHaveBeenCalledWith(0);
  expect(write).toHaveBeenCalledOnce();
  save.markDirty();
  vi.advanceTimersByTime(2000);
  save.update(0);
  save.dispose();
  expect(cancel).toHaveBeenCalledTimes(2);
  expect(write).toHaveBeenCalledOnce();
});

it('takes a final position after an in-flight save and reports storage failure', async () => {
  const { save, write, h, store } = setup();
  let finish!: () => void;
  write.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const earlier = save.flush();
  h.place(37, 0, 16);
  const final = save.checkpoint();
  expect(write).toHaveBeenCalledTimes(1);
  finish();
  await earlier;
  expect(await final).toBe(true);
  expect((await store.load(h.ctx.state.id))?.player).toMatchObject({ x: 37, z: 16 });
  write.mockRejectedValueOnce(new Error('quota'));
  expect(await save.checkpoint()).toBe(false);
  save.dispose();
});

it('does not confirm an ignored save to a world replaced in another tab', async () => {
  const h = headless();
  const store = new LocalWorldStore(new MemoryKeyValue());
  const save = new SaveSystem(h.ctx, store);
  expect(await save.checkpoint()).toBe(false);
  expect(await store.load(h.ctx.state.id)).toBeNull();
  save.dispose();
});

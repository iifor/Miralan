import { afterEach, expect, it, vi } from 'vitest';
import { MemoryKeyValue } from '@/world/store';

// Each fresh import stands in for an open tab with its own in-memory tables.
function tab() {
  vi.resetModules();
  return import('@/shell/hints');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('joins impressions from alternating windows without reviving a captured village', async () => {
  const store = new MemoryKeyValue();
  vi.stubGlobal('localStorage', store);
  const a = await tab();
  const b = await tab();
  const x = 'river:4:guest-a',
    y = 'river:4:guest-b';
  const warm = (t: typeof a) => {
    t.loadRealmProgress(x);
    t.loadInkCaptures(x);
    t.loadInkOnboardingDone(x);
    t.loadTravellerSights(x);
  };
  warm(a);
  warm(b);
  a.saveRealmProgress(x, 0, false, 1, 1);
  b.saveRealmProgress(y, 2, false, 2);
  b.saveRealmProgress(x, 0, true, 1, 2);
  a.saveRealmProgress(x, 0, false, 1, 4);
  expect(b.loadRealmProgress(x)[0]).toEqual({ cleared: true, relics: 3, mask: 7 });
  expect(a.loadRealmProgress(y)[2]).toEqual({ cleared: false, relics: 2 });
  expect(a.knownRelics(a.loadRealmProgress(y)[2])).toBe(0);
  a.saveInkOnboardingDone(x);
  b.saveInkOnboardingDone(y);
  a.recordInkCapture(x, 'v1');
  b.recordInkCapture(x, 'v2');
  a.removeInkCapture(x, 'v1');
  b.recordInkCapture(y, 'v3');
  b.recordInkCapture(x, 'v2');
  a.saveTravellerSights(x, { altar: true, ink: false });
  b.saveTravellerSights(x, { altar: false, ink: true });
  expect(a.loadTravellerSights(x)).toEqual({ altar: true, ink: true });
  a.clearTravellerSights(x);
  b.saveTravellerSights(y, { altar: true, ink: false });
  expect(a.lesson('walk', 2)).toBe(true);
  expect(b.lesson('walk', 2)).toBe(true);
  expect(a.lesson('walk', 2)).toBe(false);
  const restart = await tab();
  expect(restart.loadInkCaptures(x)).toEqual(['v2']);
  expect(restart.loadInkCaptures(y)).toEqual(['v3']);
  expect(restart.loadInkOnboardingDone(x) && restart.loadInkOnboardingDone(y)).toBe(true);
  expect(restart.loadTravellerSights(x)).toEqual({ altar: false, ink: false });
  expect(restart.loadTravellerSights(y)).toEqual({ altar: true, ink: false });
  expect(restart.lesson('walk', 2)).toBe(false);
});

it('evicts an inactive journey before throwing out the one just updated', async () => {
  const store = new MemoryKeyValue();
  vi.stubGlobal('localStorage', store);
  const a = await tab();
  for (let i = 0; i < 20; i++) a.recordInkCapture('world' + i, 'v1');
  a.recordInkCapture('world0', 'v2');
  a.recordInkCapture('world20', 'v3');
  const restart = await tab();
  expect(restart.loadInkCaptures('world0')).toEqual(['v1', 'v2']);
  expect(restart.loadInkCaptures('world1')).toEqual([]);
  expect(restart.loadInkCaptures('world20')).toEqual(['v3']);
  expect(Object.keys(JSON.parse(store.getItem('miralan:ink-captures')!))).toHaveLength(20);
});

it.each(['getItem', 'setItem'] as const)('keeps this session playable if %s fails', async (method) => {
  const store = new MemoryKeyValue();
  vi.stubGlobal('localStorage', store);
  vi.spyOn(store, method).mockImplementation(() => {
    throw new Error('denied');
  });
  const a = await tab();
  a.recordInkCapture('home', 'v1');
  a.saveRealmProgress('home', 1, true, 1, 2);
  a.saveTravellerSights('home', { altar: true, ink: false });
  expect(a.loadInkCaptures('home')).toEqual(['v1']);
  expect(a.loadRealmProgress('home')[1]).toEqual({ cleared: true, relics: 1, mask: 2 });
  expect(a.loadTravellerSights('home').altar).toBe(true);
  expect(store.length).toBe(0);
});

it('recovers malformed tables and respects an explicit deletion from another window', async () => {
  const store = new MemoryKeyValue();
  vi.stubGlobal('localStorage', store);
  store.setItem('miralan:realms', '{');
  store.setItem('miralan:ink-captures', '[]');
  const a = await tab();
  a.saveRealmProgress('x', 1, true, 0);
  a.recordInkCapture('x', 'v1');
  const b = await tab();
  expect(b.loadRealmProgress('x')[1]?.cleared).toBe(true);
  expect(b.loadInkCaptures('x')).toEqual(['v1']);
  store.removeItem('miralan:realms');
  expect(a.loadRealmProgress('x')).toEqual({});
});

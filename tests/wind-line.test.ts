import { describe, it, expect } from 'vitest';
import {
  Reel,
  WINDS,
  BRAID,
  knownRibbon,
  keepWind,
  readAir,
  readWinds,
  weave,
  type WindNote,
} from '@/world/wind-line';
import { readJournal } from '@/world/journey';
import { kitePlate, kiteSail } from '@/content/wind-kite';

const first: WindNote = {
  face: 2,
  high: false,
  season: 1,
  place: '铜湾镇',
  night: false,
  sky: 0,
  direction: 4,
};
const reel = (r: Reel, seconds: number, wind: number, hz = 60, down = true) => {
  for (let i = 0; i < seconds * hz; i++) r.step(1 / hz, down, wind);
  if (down) r.step(1 / hz, false, wind);
  return r;
};

describe('borrowing the local wind', () => {
  it.each([24, 30, 60, 120])(
    'keeps the gentle window open, releases short or high, and settles without a frame-rate dependency at %i Hz',
    (hz) => {
      const line = new Reel();
      expect(reel(line, 0.24, 3, hz).flying).toBeUndefined();
      expect(line.shortPull).toBe(true);
      expect(line.draw).toBe(0);
      expect(reel(line, 1.2, 3, hz).flying).toBe('low');
      expect(reel(line, 4, 3, hz, false).height).toBeCloseTo(0.43, 3);
      const high = reel(new Reel(), 4, 2, hz);
      expect(high.flying).toBe('high');
      expect(reel(high, 4, 2, hz, false).height).toBeCloseTo(1, 3);
      expect(reel(new Reel(), 15, 0, hz).flying).toBe('high');
    },
  );
  it('uses the wind that actually blows through the weather simulation', () => {
    const weather = { wind: [-3, -3] as const, fog: 0.25, cloud: 0.54, precip: 0.5, snow: 0.75 };
    expect(readAir(weather)).toMatchObject({ direction: 7, sky: 4, yaw: Math.PI / 4 });
    expect(readAir({ ...weather, wind: [2, 0] })).toMatchObject({ direction: 2, yaw: -Math.PI / 2 });
    expect(reel(new Reel(), 1.8, 1).flying).toBe('low');
    expect(reel(new Reel(), 1.8, 9).flying).toBe('high');
  });
  it('keeps the first slip per height, never wears another one without a choice, and braids in the order visited', () => {
    const book = readJournal({ focus: 'stone', stoneAim: 'new' });
    expect(keepWind(book, first)).toBe(true);
    expect(book.ribbon).toBe(4);
    expect(keepWind(book, { ...first, place: '别处' })).toBe(false);
    expect(keepWind(book, { ...first, high: true })).toBe(true);
    expect(book.winds[0]?.place).toBe('铜湾镇');
    expect(knownRibbon(book, BRAID)).toBe(false);
    for (const face of [3, 1, 0]) keepWind(book, { ...first, face });
    expect(knownRibbon(book, BRAID)).toBe(true);
    expect(weave(book)).toEqual([2, 3, 1, 0]);
    expect(book.ribbon).toBe(4);
    expect(readJournal({ ...book, ribbon: BRAID })).toMatchObject({
      ribbon: BRAID,
      focus: 'stone',
      stoneAim: 'new',
    });
    const reset = readJournal({ ...book, ribbon: undefined });
    expect(reset.ribbon).toBeUndefined();
    expect(reset.winds).toEqual(book.winds);
  });
  it('rejects malformed, unearned or duplicate records and unknown embroidery', () => {
    expect(
      readWinds(
        [
          null,
          false,
          first,
          first,
          { ...first, sky: 5 },
          { ...first, high: 1 },
          { ...first, face: -1 },
          { ...first, season: 4 },
          { ...first, direction: 8 },
          { ...first, place: ' ' },
        ],
        BRAID,
      ),
    ).toEqual({ winds: [first], ribbon: undefined });
    expect(readWinds(Array(900).fill(first), '4').winds).toHaveLength(1);
    expect(readWinds([first], 2).ribbon).toBeUndefined();
    expect(readWinds([], 4).ribbon).toBeUndefined();
    expect(readWinds([first], 4).ribbon).toBe(4);
  });
  it('draws the four real silk patterns on both a sail and its printed plate', () => {
    const templates = WINDS.map((_, i) => kiteSail(i));
    expect(new Set(templates).size).toBe(4);
    expect(kitePlate(1, [1, 2, 0, 3])).not.toBe(kitePlate(1, [1, 0, 2, 3]));
    expect(kitePlate(1, [1, 2, 0, 3])).not.toMatch(/undefined|NaN/);
    templates.forEach((svg, i) => {
      expect(svg).not.toMatch(/undefined|NaN|<image|script|foreignObject/);
      expect(kitePlate(i)).toContain(svg.slice(svg.indexOf('<g'), -6));
    });
  });
});

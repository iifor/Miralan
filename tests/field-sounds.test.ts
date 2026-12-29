import { afterEach, expect, it, vi } from 'vitest';
import { EventBus, type GameEvents } from '@/game/events';
import { Synth } from '@/engine/audio/synth';
import { fieldSounds } from '@/systems/audio/field-sounds';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('uses the SFX bus, damps repeated input and releases every listener', () => {
  const events = new EventBus<GameEvents>();
  const noise = vi.fn(),
    tone = vi.fn();
  const at = { x: 13, y: 5, z: 16 };
  const clock = vi.spyOn(performance, 'now').mockReturnValue(10);
  const off = fieldSounds({ events }, { noise, tone });
  for (let i = 0; i < 10; i++) {
    events.emit('well:listen', { at, chime: true });
    events.emit('journal:paper', { touch: 'turn' });
  }
  const hit = tone.mock.calls.filter(([o]) => o.pos.y > at.y + 1);
  expect(hit.length).toBeGreaterThan(1);
  expect(new Set(hit.map(([o]) => o.delay ?? 0)).size).toBe(1);
  expect(noise.mock.calls.filter(([o]) => !o.pos)).toHaveLength(2);
  clock.mockReturnValue(430);
  events.emit('well:listen', { at, chime: false });
  expect(tone.mock.calls.length).toBe(hit.length + 2);
  events.emit('kite:line', { phase: 'draw', tension: 0.4 });
  events.emit('water:touch', { at });
  for (const variant of [0, 1, 2]) {
    const before = noise.mock.calls.length;
    events.emit('realm:sight', { variant });
    expect(noise.mock.calls.length).toBeGreaterThan(before);
    expect(noise.mock.calls.slice(before).every(([o]) => !o.pos)).toBe(true);
  }
  for (const [o] of [...noise.mock.calls, ...tone.mock.calls]) {
    expect(o.bus ?? 'sfx').toBe('sfx');
    expect(o.dur).toBeLessThan(2);
    expect(o.gain).toBeGreaterThan(0);
  }
  const before = noise.mock.calls.length;
  off.forEach((dispose) => dispose());
  events.emit('realm:sight', { variant: 0 });
  events.emit('water:touch', { at });
  events.emit('kite:line', { phase: 'lift', tension: 1 });
  expect(noise.mock.calls).toHaveLength(before);
});

it('sets the mixer to the saved mute state before the first interaction', () => {
  const gains: { value: number }[] = [];
  class Audio {
    currentTime = 0;
    sampleRate = 64;
    createGain() {
      const gain = { value: 1, setTargetAtTime: vi.fn() };
      gains.push(gain);
      return { gain, connect() {} };
    }
    createDynamicsCompressor() {
      return { threshold: {}, knee: {}, ratio: {}, connect() {} };
    }
    createBiquadFilter() {
      return { frequency: {}, Q: {}, connect() {} };
    }
    createConvolver() {
      return { connect() {} };
    }
    createBuffer(_channels: number, len: number) {
      return { getChannelData: () => new Float32Array(len) };
    }
  }
  vi.stubGlobal('window', { AudioContext: Audio });
  const synth = new Synth();
  synth.setVolumes({ master: 0, sfx: 0, music: 0 });
  synth.init();
  // Three buses and master have to be silent even before automation ramps can start.
  expect(gains.filter((node) => node.value === 0).length).toBeGreaterThanOrEqual(4);
});

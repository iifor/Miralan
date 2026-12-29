import type { GameContext } from '@/game/types';
import type { Synth } from '@/engine/audio/synth';
import type { Point3 } from '@/game/events';

/** Short material sounds. Nothing loops or uses the music bus. The book pauses
 * the solo simulation, so guard against key repeat using real time. */
export function fieldSounds(ctx: Pick<GameContext, 'events'>, s: Pick<Synth, 'noise' | 'tone'>) {
  const on = ctx.events.on.bind(ctx.events);
  let leaf = -Infinity,
    bell = -Infinity;
  const ripple = (pos: Point3 | undefined, delay: number) => {
    s.noise({ pos, delay, freq: 730, freqEnd: 1680, type: 'bandpass', gain: 0.11, dur: 0.34, q: 0.65 });
    s.tone({ pos, delay, freq: 485, freqEnd: 1360, gain: 0.071, type: 'sine', dur: 0.094 });
    s.noise({
      pos,
      delay: delay + 0.086,
      freq: 1920,
      freqEnd: 480,
      type: 'bandpass',
      gain: 0.046,
      dur: 0.49,
      q: 1.15,
    });
  };
  return [
    // The listener remains in world coordinates while a realm has its own
    // camera. Play these nearby, without feeding local points into world audio.
    on('realm:sight', ({ variant }) => {
      if (variant === 0) {
        s.noise({ type: 'lowpass', freq: 358, freqEnd: 96, q: 0.81, gain: 0.26, attack: 0.025, dur: 0.86 });
        for (const [freq, gain, dur] of [
          [96, 0.109, 1.65],
          [102, 0.051, 1.27],
          [239, 0.033, 0.68],
        ] as const)
          s.tone({ type: 'sine', freq, gain, dur, attack: 0.042 });
      } else if (variant === 1) {
        s.noise({
          type: 'bandpass',
          freq: 1740,
          freqEnd: 3420,
          gain: 0.122,
          q: 0.9,
          dur: 0.37,
          attack: 0.066,
        });
        s.noise({ type: 'highpass', freq: 2350, freqEnd: 780, gain: 0.064, delay: 0.3, dur: 0.11 });
      } else if (variant === 2) {
        s.noise({ type: 'bandpass', freq: 840, freqEnd: 1710, gain: 0.08, attack: 0.09, dur: 0.37, q: 0.74 });
        ripple(undefined, 0.21);
        s.noise({
          type: 'bandpass',
          freq: 2720,
          freqEnd: 1140,
          gain: 0.044,
          delay: 0.56,
          dur: 0.48,
          q: 1.33,
        });
      }
    }),
    on('water:touch', ({ at }) => ripple(at, 0)),
    on('well:listen', ({ at, chime }) => {
      const now = performance.now();
      if (now - bell < 240) return;
      bell = now;
      ripple({ ...at, y: at.y + 0.42 }, chime ? 0.21 : 0);
      if (!chime) return;
      // One hammer impact. The closely spaced flexural modes beat and die away at different speeds.
      const pos = { ...at, y: at.y + 1.82 };
      s.noise({ pos, freq: 3180, freqEnd: 1040, gain: 0.069, dur: 0.07, type: 'bandpass', attack: 0.002 });
      for (const [freq, gain, dur] of [
        [1098, 0.058, 1.42],
        [1103, 0.034, 1.24],
        [2081, 0.022, 0.51],
        [3017, 0.011, 0.29],
      ] as const)
        s.tone({ pos, freq, gain, dur, attack: 0.002, type: 'sine' });
    }),
    on('journal:paper', ({ touch }) => {
      const now = performance.now();
      if (touch === 'turn' || touch === 'slide') {
        if (now - leaf < 72) return;
        leaf = now;
      }
      if (touch === 'seal' || touch === 'fold') {
        const press = touch === 'seal';
        s.noise({
          freq: 1020,
          freqEnd: 248,
          type: 'lowpass',
          q: 0.7,
          gain: press ? 0.24 : 0.18,
          dur: press ? 0.21 : 0.14,
        });
        s.noise({ freq: 2850, freqEnd: 1180, type: 'bandpass', gain: 0.045, dur: 0.09, delay: 0.028 });
        return;
      }
      const turn = touch === 'turn',
        knot = touch === 'knot';
      s.noise({
        type: 'bandpass',
        freq: turn ? 1020 : 1620,
        freqEnd: knot ? 2560 : 3760,
        q: 0.86,
        gain: turn ? 0.084 : 0.057,
        attack: turn ? 0.043 : 0.009,
        dur: turn ? 0.27 : 0.11,
      });
      if (turn || knot)
        s.noise({
          type: 'bandpass',
          freq: 2380,
          freqEnd: 610,
          q: 1.1,
          gain: 0.067,
          attack: 0.011,
          dur: 0.196,
          delay: turn ? 0.105 : 0.053,
        });
    }),
    on('kite:line', ({ phase, tension }) => {
      if (phase === 'draw') {
        s.noise({
          type: 'bandpass',
          freq: 1450 + tension * 660,
          freqEnd: 670,
          q: 1.1,
          gain: 0.061,
          dur: 0.067,
        });
        s.noise({ type: 'lowpass', freq: 540, freqEnd: 310, q: 0.95, gain: 0.122, dur: 0.06, delay: 0.012 });
        return;
      }
      const lift = phase === 'lift';
      s.noise({
        type: 'bandpass',
        freq: lift ? 498 : 2840,
        freqEnd: lift ? 2680 : 770,
        q: 0.72,
        gain: 0.075 + 0.059 * tension,
        attack: lift ? 0.096 : 0.014,
        dur: lift ? 0.72 : 0.29,
      });
      s.noise({
        type: 'bandpass',
        freq: 2910,
        freqEnd: 1400,
        gain: 0.074,
        dur: 0.125,
        delay: lift ? 0.12 : 0.065,
      });
    }),
  ];
}

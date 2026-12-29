import { afterEach, expect, it, vi } from 'vitest';
import { Loop } from '@/game/loop';
import { Input } from '@/engine/input/input';
import { holdView, takeGraphicsFallback } from '@/shell/graphics-recovery';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  vi.useFakeTimers();
  vi.stubGlobal('document', {});
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 17));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  const input = new Input({} as HTMLCanvasElement, new AbortController().signal, false);
  const draw = vi.fn(),
    step = vi.fn();
  const loop = new Loop([{ id: 'world', update: step }], () => input.update(), draw, vi.fn());
  loop.start();
  input.setHeld('forward', true);
  return { loop, input, step, draw };
}

it('stops single-player movement until the restored frame is accepted, even on a second loss', () => {
  const { loop, input, step, draw } = setup();
  const view = holdView(loop, input, false);
  expect(input.held('forward')).toBe(false);
  vi.advanceTimersByTime(1000);
  expect(step).not.toHaveBeenCalled();
  expect(draw).not.toHaveBeenCalled();
  view.draw();
  vi.advanceTimersByTime(100);
  expect(draw).toHaveBeenCalled();
  expect(step).not.toHaveBeenCalled();
  view.lost();
  view.draw();
  view.release();
  vi.advanceTimersByTime(100);
  expect(loop.isPaused).toBe(false);
  expect(input.suspended).toBe(false);
  expect(step).toHaveBeenCalled();
  expect(input.held('forward')).toBe(false);
  loop.stop();
});

it('respects an open book or pause menu', () => {
  const { loop, input } = setup();
  loop.setPaused(true);
  input.suspended = true;
  const view = holdView(loop, input, false);
  view.draw();
  view.release();
  expect(loop.isPaused).toBe(true);
  expect(input.suspended).toBe(true);
  loop.stop();
});

it('continues online updates without drawing or accepting input, even if damage closes the book', () => {
  const { loop, input, step, draw } = setup();
  input.suspended = true;
  const view = holdView(loop, input, true);
  input.suspended = false;
  vi.advanceTimersByTime(300);
  expect(input.suspended).toBe(true);
  expect(step).toHaveBeenCalled();
  expect(draw).not.toHaveBeenCalled();
  view.draw();
  view.release();
  expect(input.suspended).toBe(false);
  loop.stop();
});

it('limits buffers on one reload while keeping the direct server address', () => {
  const state: { address: string; limitBuffers?: boolean } = { address: 'host', limitBuffers: true };
  const history = {
    state,
    replaceState(s: typeof state) {
      this.state = s;
    },
  };
  vi.stubGlobal('history', history);
  expect(takeGraphicsFallback()).toBe(true);
  expect(takeGraphicsFallback()).toBe(false);
  expect(history.state).toEqual({ address: 'host' });
});

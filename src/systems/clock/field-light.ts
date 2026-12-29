import { dayHours } from '@/engine/render/daylight';
import { TUNING } from '@/content/tuning';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import type { GameContext } from '@/game/types';

export function isNight(clock: number) {
  const c = calendarAt(clock);
  return Math.abs(c.hour - 12) >= dayHours(c.declination) / 2;
}

/** Arrive half an hour into the next light, including the seasonal shift in dawn.
 * Only the local calendar advances. AI, cooldowns, growth and raids use play time. */
export function waitForLight(ctx: Pick<GameContext, 'state' | 'net'>): boolean {
  if (ctx.net) return false;
  const start = calendarClock(ctx.state);
  const night = isNight(start);
  for (let quarter = 1; quarter <= 96; quarter++) {
    const delta = (quarter * TUNING.day.length) / 96;
    if (isNight(start + delta) === night) continue;
    ctx.state.calendarOffset += delta + TUNING.day.length / 48;
    return true;
  }
  return false;
}

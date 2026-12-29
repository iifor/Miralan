// A wind slip belongs to the person who let out the line, never to a side.
// The order of the first four distinct winds becomes the order of the braid.
import type { Weather } from './climate/weather';

export const WINDS = [
  {
    name: '稻浪',
    ink: '#256659',
    silk: '#d79433',
    light: '#ffd570',
    verse: ['线头在手背上扫来扫去，像一穗熟谷。', '放得再高些，田埂也成了一根根线。'],
  },
  {
    name: '雪莲',
    ink: '#3f546e',
    silk: '#81a5c7',
    light: '#eef5e9',
    verse: ['一瓣一瓣，纸鳍在风里慢慢张开。', '山背托住了鱼。它停在那儿，好一阵没动。'],
  },
  {
    name: '珊瑚',
    ink: '#25626b',
    silk: '#d64d40',
    light: '#ffb06c',
    verse: ['鱼尾一摇，带出一串细小的浪尖。', '隔着那么宽的天，鱼的影子只有一片鳞大。'],
  },
  {
    name: '赭石',
    ink: '#7c3d2a',
    silk: '#328d8a',
    light: '#ffc467',
    verse: ['摸一摸手指，沾了点赭红。原来是线上的颜色。', '金边一闪，又一闪。像干河床上露出的水。'],
  },
] as const;
export const BRAID = WINDS.length * 2;
export const COMPASS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'] as const;
export const SKIES = ['晴', '云', '雾', '雨', '雪'] as const;
export interface WindNote {
  face: number;
  high: boolean;
  place: string;
  season: number;
  night: boolean;
  direction: number;
  sky: number;
}
export interface WindBook {
  winds: WindNote[];
  ribbon?: number;
}

export function windId(note: Pick<WindNote, 'face' | 'high'>) {
  return note.face * 2 + Number(note.high);
}

export function weave(book: WindBook) {
  return [...new Set(book.winds.map((entry) => entry.face))];
}

export function knownRibbon(book: WindBook, id: number) {
  return id === BRAID ? weave(book).length === WINDS.length : book.winds.some((w) => windId(w) === id);
}

export function ribbonName(id: number) {
  return id === BRAID ? '合色绦' : WINDS[Math.floor(id / 2)]!.name + (id % 2 ? '长绦' : '短穗');
}

export function keepWind(book: WindBook, note: WindNote) {
  const id = windId(note);
  if (knownRibbon(book, id)) return false;
  book.winds.push(note);
  if (book.winds.length === 1) book.ribbon = id;
  return true;
}

export function readWinds(winds: unknown, ribbon: unknown): WindBook {
  const book: WindBook = { winds: [] };
  if (!Array.isArray(winds)) return book;
  const valid = (n: unknown, max: number): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < max;
  for (const raw of winds.slice(0, 16)) {
    if (!raw || typeof raw !== 'object') continue;
    const { face, high, place, season, night, direction, sky } = raw;
    if (
      valid(face, WINDS.length) &&
      typeof high === 'boolean' &&
      typeof place === 'string' &&
      place.trim() &&
      valid(season, 4) &&
      typeof night === 'boolean' &&
      valid(direction, COMPASS.length) &&
      valid(sky, SKIES.length)
    ) {
      keepWind(book, { face, high, place: place.trim().slice(0, 48), season, night, direction, sky });
    }
  }
  // An intentionally unadorned fish must stay unadorned on reload.
  book.ribbon = typeof ribbon === 'number' && knownRibbon(book, ribbon) ? ribbon : undefined;
  return book;
}

export function readAir(w: Pick<Weather, 'wind' | 'cloud' | 'fog' | 'snow' | 'precip'>) {
  const [x, z] = w.wind;
  const direction = (Math.round((Math.atan2(x, -z) * 4) / Math.PI) + 8) % 8;
  const sky = w.precip > 0.12 ? (w.snow >= 0.5 ? 4 : 3) : w.fog > 0.35 ? 2 : w.cloud > 0.58 ? 1 : 0;
  return { direction, sky, speed: Math.hypot(x, z), yaw: Math.atan2(-x, -z) };
}

export const SHORT = 0.24;
export const LONG = 0.78;

/** Pull the line taut and let go. A light breeze takes longer to fill the
 * wings. There is no timeout at either end and a loose line can be tried again. */
export class Reel {
  draw = 0;
  shortPull = false;
  flying?: 'low' | 'high';
  elapsed = 0;
  height = 0;
  private speed = 0;
  step(dt: number, held: boolean, wind: number) {
    dt = Math.min(0.1, Math.max(0, dt));
    this.elapsed += dt;
    const rate = 0.29 + 0.023 * Math.min(10, wind);
    if (held && !this.flying) {
      this.shortPull = false;
      this.draw = Math.min(1, this.draw + dt * rate);
    } else if (!this.flying && this.draw > 0) {
      if (this.draw >= SHORT) this.flying = this.draw >= LONG ? 'high' : 'low';
      else {
        this.draw = 0;
        this.shortPull = true;
      }
    }
    const target = this.flying === 'high' ? 1 : this.flying === 'low' ? 0.43 : 0.25 * this.draw;
    // Damped response of the bridle. Split long presentation ticks so the
    // sail never jumps or diverges on slower devices.
    while (dt > 0) {
      const step = Math.min(dt, 1 / 120);
      this.speed += ((target - this.height) * 19 - 5.5 * this.speed) * step;
      this.height += step * this.speed;
      dt -= step;
    }
  }
}

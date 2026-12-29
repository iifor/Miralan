import { calendarAt, calendarClock } from '@/world/climate/calendar';
import type { Journal, SpringReading, SpringRecord } from '@/world/journey';
import { chartAt } from '@/world/planet/surface';
import { inWellPool, type InkWell } from '@/world/wilderness/ink-wells';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';
import {
  resolveSpring,
  sentries,
  springCell,
  springReading,
  springsAround,
  springTarget,
} from '@/world/wilderness/spring-trail';
import { villageCooldown } from '@/world/counterattack';
import type { FieldNotes } from './field';

export const descriptions: Record<SpringReading, string> = {
  clear: '水已澄清',
  seeping: '泉墨在涌',
  dry: '只剩干石',
  held: '岸边有人守着',
};
const sight = 5.3;

/** A local notebook may remember a well, never its location, loot or ownership.
 * During an outing a changed well stays put. Only the reader can pick another. */
export class SpringWalk {
  private search?: Generator<void, void>;
  private route?: Journal['stream'];
  private area?: InkWell[];
  private from?: { x: number; z: number };
  target?: InkWell;
  preview?: string;
  constructor(private f: FieldNotes) {}
  get searching() {
    return !!this.search;
  }
  get reading() {
    return this.target && springReading(this.f.ctx, this.target);
  }
  get entered() {
    const { player: p } = this.f.ctx,
      w = this.target;
    return !!w && inWellPool(w, p.position.x, p.position.y, p.position.z);
  }
  get canRead() {
    return !!this.target && this.atBank(this.target);
  }
  atBank(w: InkWell) {
    const p = this.f.ctx.player.position;
    return (
      !this.f.city &&
      this.f.standing() &&
      Math.hypot(p.x - w.x, p.z - w.z) <= sight &&
      Math.abs(p.y - w.y) < 2.8 &&
      !inWellPool(w, p.x, p.y, p.z)
    );
  }
  reachable(id: string) {
    const { wilderness, player } = this.f.ctx;
    return !!springCell(wilderness, id, player.position);
  }
  get local() {
    const id = this.route?.city;
    if (!id || !this.area) return;
    const { ctx } = this.f;
    const e = ctx.cities.entranceOf(id);
    if (!e || e.cityId !== id) return;
    const alive = this.area.filter((w) => springReading(ctx, w) === 'seeping').length;
    const name = ctx.cities.nameOf(e) ?? '村口';
    const guarded = ctx.cities.progress(id) === 1;
    return { name, alive, guarded, minutes: villageCooldown(alive) / 60 };
  }
  get count() {
    const w = this.target,
      r = this.reading;
    return w && r ? sentries(this.f.ctx, w, r) : 0;
  }
  get record() {
    return this.f.book.springs.find((row) => row.well === this.target?.id);
  }
  alreadyRead(well: InkWell) {
    return this.f.book.springs.some(
      (row) => row.well === well.id && row.reading === springReading(this.f.ctx, well),
    );
  }
  begin(kind: 'village' | 'wild' | 'next' | 'return', well?: string) {
    const f = this.f,
      old = f.book.stream;
    const city = kind === 'village' ? f.city?.layout.id : kind === 'next' ? old?.city : undefined;
    if (kind === 'village' && !city) return false;
    if (kind === 'return' && (!well || !f.book.springs.some((n) => n.well === well) || !this.reachable(well)))
      return false;
    const avoid = kind === 'next' ? old?.well : undefined;
    this.clear();
    f.book.stream = {
      as: f.who,
      ...(city ? { city } : {}),
      ...(kind === 'return' ? { well } : {}),
      ...(avoid ? { avoid } : {}),
    };
    f.select('spring');
    return true;
  }
  clear() {
    this.search?.return();
    this.search = undefined;
    this.from = undefined;
    this.target = undefined;
    this.area = undefined;
    this.route = undefined;
  }
  private *find(route: NonNullable<Journal['stream']>): Generator<void, void> {
    const { ctx, book } = this.f;
    const p = { x: ctx.player.position.x, z: ctx.player.position.z };
    const e = route.city ? ctx.cities.entranceOf(route.city) : undefined;
    if (
      route.city &&
      (!e || e.cityId !== route.city || (ctx.wilderness.planet && chartAt(p.x, p.z) !== chartAt(e.x, e.z)))
    )
      return;
    const at = e ?? p;
    this.from = at;
    if (route.well && !e) {
      this.target = yield* resolveSpring(ctx.wilderness, route.well, p);
      return;
    }
    this.area = yield* springsAround(ctx, at, !!e);
    if (route.well) {
      this.target = this.area.find((w) => w.id === route.well);
      return;
    }
    const skip = book.springs.map((n) => n.well);
    const candidates = route.avoid ? this.area.filter((w) => w.id !== route.avoid) : this.area;
    this.target = springTarget(ctx, candidates, p, route.as, skip);
    if (this.target) {
      route.well = this.target.id;
      delete route.avoid;
    }
  }
  update() {
    const f = this.f,
      b = f.book;
    if (f.focus !== 'spring') return;
    if (!b.stream) b.stream = { as: f.who };
    const route = b.stream;
    const p = f.ctx.player.position;
    if (
      route.as !== f.who ||
      (this.from && f.ctx.wilderness.planet && chartAt(this.from.x, this.from.z) !== chartAt(p.x, p.z))
    ) {
      this.clear();
      f.select('auto');
      return;
    }
    if (this.route !== route) {
      this.clear();
      this.route = route;
      this.search = this.find(route);
    }
    if (!this.search) return;
    const until = performance.now() + 0.7;
    do {
      if (this.search.next().done) {
        this.search = undefined;
        f.save();
        return;
      }
    } while (performance.now() < until);
  }
  read(well: InkWell) {
    const f = this.f,
      { ctx, book } = f;
    const reading = springReading(ctx, well);
    const previous = book.springs.find((n) => n.well === well.id);
    const first = previous?.first ?? previous?.reading;
    const note: SpringRecord = {
      well: well.id,
      seed: well.seed,
      reading,
      season: calendarAt(calendarClock(ctx.state, !!ctx.net)).season,
      night: f.night,
      place: wildernessPlaceAt(ctx.wilderness, well.x, well.z).name,
      ...(first && first !== reading ? { first } : {}),
    };
    book.springs = book.springs.filter((old) => old.well !== well.id);
    book.springs.push(note);
    if (book.springs.length > 5) book.springs.shift();
    if (this.target?.id !== well.id) this.preview = well.id;
    f.fresh = 'spring';
    f.save();
  }
  recordHere() {
    if (!this.target || !this.canRead) return;
    this.read(this.target);
    this.f.say(descriptions[this.reading!] + '。　L 看泉记');
  }
}

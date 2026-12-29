import { Vector3 } from 'three';
import { kiteGrips, type FlyingLine } from '@/systems/figures/kite-grip';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import { createWeather, type WeatherAt } from '@/world/climate/weather';
import { CONTINENTS } from '@/world/planet/geography';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';
import {
  BRAID,
  WINDS,
  COMPASS,
  LONG,
  SHORT,
  Reel,
  keepWind,
  knownRibbon,
  readAir,
  windId,
} from '@/world/wind-line';
import type { FieldNotes } from './field';

export interface WindFlight {
  grip: FlyingLine;
  reel: Reel;
  launch: Vector3;
  air: ReturnType<typeof readAir>;
  yaw: number;
  oldYaw: number;
  oldPitch: number;
  face: number;
  // The flight chooses position, height and print. It cannot change a quest.
  saved?: boolean;
}

const angle = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians));
const UP = 0.14;

/** Independent from the pinned walk. The optional view turn happens once,
 * while closing the booklet. Looking around immediately hands control back. */
export class WindWalk {
  private weather?: WeatherAt;
  flight?: WindFlight;
  reading = false;
  last?: number;
  constructor(private notes: FieldNotes) {}

  get face() {
    const {
      player: { position: p },
      wilderness,
    } = this.notes.ctx;
    const name = wilderness.planet?.region(p.x, p.z)?.name;
    return name ? CONTINENTS.findIndex((c) => c.name === name) : -1;
  }
  air() {
    const {
      state,
      net,
      wilderness,
      player: { position: p },
    } = this.notes.ctx;
    this.weather ??= createWeather(wilderness);
    return readAir(this.weather(calendarClock(state, !!net), p.x, p.z));
  }

  private space(yaw: number) {
    const { player, scenes } = this.notes.ctx,
      { eye } = player;
    const physics = scenes.active.physics;
    // Test both the low and high arc and the two spreading fins, not just
    // the sky above the player. It should not pass through a wall or a tree.
    const dir = new Vector3();
    for (const lift of [0.13, 0.39, 0.64]) {
      for (const spread of [-0.21, 0, 0.21]) {
        const turn = yaw + spread;
        dir.set(-Math.sin(turn), lift, -Math.cos(turn)).normalize();
        if (physics.raycast(eye, dir, lift < 0.2 ? 5 : 8.3)) return false;
      }
    }
    return true;
  }

  start() {
    const { player, scenes } = this.notes.ctx;
    const face = this.face;
    if (face < 0) return '到了岸上，才能给这阵风留个地名。';
    if (!this.notes.standing() || player.waterMode === 'swimming') return '先在岸上站稳，腾出手来。';
    const air = this.air();
    const yaw = [0, 0.25, -0.25, 0.5, -0.5, 0.76, -0.76].map((d) => air.yaw + d).find((a) => this.space(a));
    if (yaw === undefined) return '线会挂住。往开阔处挪几步，再从游鱼小记里放鸢。';
    if (scenes.active.ref.kind !== 'city' && scenes.active.ref.kind !== 'wild') return '先回到旷野。';
    const reel = new Reel();
    const grip = { face, air, reel, yaw, palm: new Vector3(), spool: new Vector3(), posed: false };
    this.flight = {
      face,
      air,
      yaw,
      oldYaw: player.yaw,
      oldPitch: player.pitch,
      launch: player.position.clone(),
      reel,
      grip,
    };
    kiteGrips.set(this.notes.ctx, grip);
    player.yaw = yaw;
    player.pitch = UP;
    this.notes.watching = undefined;
    this.notes.revision++;
    return '';
  }

  private mark(cast: WindFlight) {
    const { book, ctx, night } = this.notes;
    const {
      player: { position: p },
      state,
      wilderness,
      scenes,
    } = ctx;
    const { direction, sky } = cast.air;
    const place = scenes.ferry
      ? scenes.ferry.name + '外'
      : (this.notes.city?.layout.name ?? wildernessPlaceAt(wilderness, p.x, p.z).name);
    const note = {
      face: cast.face,
      high: cast.reel.flying === 'high',
      direction,
      sky,
      place,
      night,
      season: calendarAt(calendarClock(state, !!ctx.net)).season,
    };
    const knotted = this.braid;
    cast.saved = keepWind(book, note);
    this.last = !knotted && this.braid ? BRAID : windId(note);
    if (cast.saved) this.notes.save();
    this.notes.revision++;
  }

  get prompt() {
    const f = this.flight;
    if (!f) return '';
    const reel = f.reel;
    if (reel.flying) {
      const trim = WINDS[f.face]!.name + (reel.flying === 'high' ? '长绦' : '短穗');
      return trim + (f.saved ? ' · 已收进手记' : ' · 又飞起来了') + '　T 收线';
    }
    if (reel.shortPull) return '线还垂着 · 再按久一点';
    if (reel.draw >= LONG) return '松开 T 高飞 · 取长绦';
    if (reel.draw >= SHORT) return '松开 T 低飞 · 继续牵线可高飞';
    return '按住 T 牵线 · 松手放鸢';
  }
  get heading() {
    const f = this.flight;
    if (!f) return '';
    const turn = angle(f.yaw - this.notes.ctx.player.yaw);
    return (
      '风吹向' +
      COMPASS[f.air.direction] +
      (Math.abs(turn) > 1 ? (turn > 0 ? ' · 往左看' : ' · 往右看') : ' · L 收鸢')
    );
  }
  wear(id: number) {
    const b = this.notes.book;
    if (!knownRibbon(b, id)) return false;
    b.ribbon = b.ribbon === id ? undefined : id;
    this.notes.save();
    return true;
  }
  get braid() {
    return knownRibbon(this.notes.book, BRAID);
  }

  turnTo(id: number) {
    if (!knownRibbon(this.notes.book, id)) return false;
    this.last = id;
    return true;
  }

  stop(restore = true) {
    const f = this.flight;
    if (!f) return;
    if (restore && f.reel.draw > 0)
      this.notes.ctx.events.emit('kite:line', { phase: 'gather', tension: f.reel.draw });
    this.flight = undefined;
    kiteGrips.delete(this.notes.ctx);
    const { player } = this.notes.ctx;
    if (restore && Math.abs(angle(player.yaw - f.yaw)) < 0.06 && Math.abs(player.pitch - UP) < 0.06) {
      player.yaw = f.oldYaw;
      player.pitch = f.oldPitch;
    }
    this.notes.prompt = '';
    this.notes.revision++;
  }

  update(dt: number) {
    const f = this.flight;
    if (!f) return;
    const { input, player } = this.notes.ctx;
    if (
      !this.notes.standing() ||
      f.launch.distanceToSquared(player.position) > 3 ** 2 ||
      input.pressed('interact') ||
      input.pressed('secondary') ||
      player.waterMode === 'swimming'
    ) {
      this.stop(false);
      return;
    }
    const held = input.held('talk');
    const press = input.consume('talk');
    if (press && f.reel.flying) {
      this.stop();
      return 'open';
    }
    const had = f.reel.flying,
      was = f.reel.draw;
    f.reel.step(dt, held, f.air.speed);
    const tension = f.reel.draw;
    if (!had && f.reel.flying) {
      this.notes.ctx.events.emit('kite:line', { phase: 'lift', tension });
      this.mark(f);
    } else if (tension > was && Math.floor(tension * 9) > Math.floor(was * 9)) {
      this.notes.ctx.events.emit('kite:line', { phase: 'draw', tension });
    }
  }
}

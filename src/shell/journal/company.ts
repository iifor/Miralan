import type { Vector3 } from 'three';
import { laneStory, giftNames, thanks } from '@/content/lane-stories';
import { canMake, COMPANION_LIMIT, type Road, type Companion, type Souvenir } from '@/world/company';
import { sameWitness, type Witness } from '@/world/journey';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import { leaveCompany, ShoulderWalk, takingControl } from '@/systems/player/companion';
import type { FieldNotes } from './field';

export type WalkOffer = { at: Vector3; kind: Road; angle: number; step: () => boolean };
type Invitation = { person: Witness; route: WalkOffer; tap: () => void; hp: number; held: number };

export class Company {
  private invitation?: Invitation;
  private walk?: ShoulderWalk;
  private finished = false;
  private fresh = false;
  private closing = 0;
  private last?: Companion;
  private lastGreet?: Companion;
  reading?: number;
  making?: Souvenir;
  prompt = '';
  constructor(private notes: FieldNotes) {}

  get active() {
    return !!this.walk;
  }
  get people() {
    return this.notes.book.friends ?? [];
  }
  get index() {
    return this.reading ?? this.notes.book.visiting ?? this.people.length - 1;
  }
  get current() {
    return this.people[this.index];
  }
  get visiting() {
    return this.notes.focus === 'friend' ? this.people[this.notes.book.visiting ?? -1] : undefined;
  }
  find(w: Witness) {
    return this.people.find((person) => sameWitness(w, person));
  }
  begin(person: Witness, route: WalkOffer, tap: () => void) {
    this.invitation = { person, route, tap, held: 0, hp: this.notes.ctx.combat.hp };
  }
  stop() {
    if (!this.invitation) return;
    const f = this.notes;
    if (this.walk) f.revision++;
    this.walk = undefined;
    this.invitation = undefined;
    leaveCompany(f.ctx);
    if (f.prompt === this.prompt) f.prompt = '';
    this.prompt = '';
    this.finished = false;
    this.fresh = false;
    this.closing = 0;
  }
  private remember(person: Witness, kind: Road) {
    const f = this.notes,
      existing = this.find(person);
    this.last = existing;
    if (existing) return;
    const { state, net } = f.ctx;
    const friends = (f.book.friends ??= []);
    if (friends.length >= COMPANION_LIMIT) {
      f.say('记人的这几页已经写满了。');
      return;
    }
    const { season } = calendarAt(calendarClock(state, !!net));
    const friend: Companion = { ...person, season, night: f.night, kind };
    friends.push(friend);
    this.last = friend;
    this.fresh = true;
    if (!f.fresh || f.fresh === 'friend') {
      this.reading = friends.length - 1;
      f.fresh = 'friend';
    }
    f.save();
  }

  /** Wait for key-up to distinguish a word in passing from a shared walk.
   * A cancelled hold must never accidentally accept a letter. */
  update(dt: number) {
    const pending = this.invitation;
    if (!pending) return false;
    const { person, route, tap } = pending,
      f = this.notes,
      { player, input, combat } = f.ctx;
    const finish = () => {
      this.stop();
      return false;
    };
    if (
      !f.standing() ||
      f.who === 'ink' ||
      combat.hp < pending.hp ||
      player.waterMode !== 'dry' ||
      f.city?.layout.id !== person.city ||
      route.at.distanceTo(player.position) > 6.2
    )
      return finish();
    if (!input.held('talk') || input.pressed('talk')) {
      const speak =
        !this.walk &&
        pending.held < 0.38 &&
        route.at.distanceTo(player.position) < 4.65 &&
        !!f.city.listener(4.65, person);
      this.stop();
      if (speak) tap();
      return speak;
    }
    if (!this.walk) {
      pending.held += dt;
      if (pending.held < 0.38) return true;
      if (takingControl(f.ctx)) return finish();
      this.walk = new ShoulderWalk(f.ctx, route.at, route.angle);
      f.revision++;
    }
    if (takingControl(f.ctx) || !route.step() || !this.walk.update(dt)) return finish();
    const { elapsed, metres } = this.walk;
    const line = laneStory(person.face, route.kind);
    const part = elapsed >= 5.45 && metres >= 7 ? 2 : elapsed >= 2.55 && metres >= 3 ? 1 : 0;
    if (part === 2 && !this.finished) {
      this.finished = true;
      this.remember(person, route.kind);
    }
    if (this.finished) this.closing += dt;
    const title = this.closing > 4.5 ? '与' + person.name + '同行' : person.name + '「' + line[part] + '」';
    this.prompt = title + '\n' + (this.fresh && f.fresh === 'friend' ? 'L · 看同路人　' : '') + '松开 T 道别';
    f.prompt = this.prompt;
    return true;
  }

  address(friend: Companion) {
    const c = this.notes.city;
    if (c?.layout.id === friend.city) {
      const at = c.doorstep(friend);
      if (at?.porch) {
        const { porch, angle } = at;
        return { ...at, porch, x: porch.x + Math.sin(angle) * 1.8, z: porch.z + Math.cos(angle) * 1.8 };
      }
    }
  }

  get impression() {
    const f = this.notes;
    const note = f.book.stones.find((s) => s.id === f.reading) ?? f.book.stones.at(-1);
    const site = note && f.site(note.id);
    return note && site ? { template: site.template, light: note.light } : undefined;
  }

  atDoor(friend: Companion) {
    const f = this.notes,
      home = this.address(friend);
    if (!home || !f.standing() || f.who === 'ink') return false;
    const { position: p, eye } = f.ctx.player;
    const q = home.porch;
    if (
      Math.hypot(p.x - home.x, p.z - home.z) > 2.95 ||
      Math.hypot(p.x - q.x, p.z - q.z) > 3.95 ||
      Math.abs(p.y - q.y) > 1.9
    )
      return false;
    const d = eye
      .clone()
      .set(q.x + Math.sin(home.angle) * 0.22, q.y + 1.55, q.z + Math.cos(home.angle) * 0.22)
      .sub(eye);
    const range = d.length();
    return range < 0.3 || !f.ctx.scenes.active.physics.raycast(eye, d.normalize(), range - 0.14);
  }

  pin() {
    const f = this.notes;
    if (!this.current || f.who === 'ink' || !f.ctx.cities.entranceOf(this.current.city)) return false;
    f.book.visiting = this.index;
    f.select('friend');
    return true;
  }
  leave(key: string) {
    const f = this.notes,
      w = this.current;
    if (!w || w.gift || !canMake(f.book, key) || !this.atDoor(w)) return false;
    if (key === 'stone') {
      const print = this.impression;
      if (!print) return false;
      w.print = print;
    }
    w.gift = key;
    if (key === 'fish') w.specimen = f.book.paper ?? f.book.fish.at(-1);
    const door = this.address(w)?.porch;
    if (door) {
      const { player } = f.ctx;
      player.facePoint?.(door);
      player.pitch = -0.12;
    }
    if (this.visiting === w) f.select('auto');
    else f.save();
    f.ctx.events.emit('journal:paper', { touch: 'knot' });
    f.say('把' + giftNames[key] + '系在了' + w.name + '家门前。');
    return true;
  }
  /** Dialogue that can only be spoken by the actual resident, never by a
   * neighbour doing a favour or a witness of the same name in another town. */
  answer(w: Witness) {
    const person = this.find(w);
    if (!person) return;
    if (person.gift && !person.thanked) {
      person.thanked = true;
      this.lastGreet = person;
      this.notes.save();
      return thanks[person.gift];
    }
    const pick = this.lastGreet === person;
    this.lastGreet = pick ? undefined : person;
    if (pick) return;
    if (this.last === person) return '还没走远呢。下回见了我，照旧跟我走一段？';
    if (person.gift) return '门前的' + giftNames[person.gift] + '还在呢。刮风的时候，远远就认得出自家门。';
    return '是你啊。咱们上回一道走过这儿，还记得吧？';
  }
}

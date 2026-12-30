import { notesKey } from '@/game/personal-notes';
import { Vector3 } from 'three';
import { readingAltar } from '@/systems/combat/ink-front';
import { sceneKey, type GameContext } from '@/game/types';
import type { KeyValue } from '@/world/store';
import { CityScene } from '@/systems/city/city-scene';
import { WildScene } from '@/systems/wilderness/wild-scene';
import { travelAltar } from '@/world/city/travel-altar';
import { groundAt, type CityLayout } from '@/world/city/layout';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import { isNight, waitForLight } from '@/systems/clock/field-light';
import { WATER_LEVEL } from '@/world/wilderness/water-level';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';
import { FISH_SPECIES, type FishKind } from '@/content/fish';
import { lookCloser } from '@/systems/player/water-study';
import { ruinById } from '@/world/wilderness/ruins';
import { isDeepWell } from '@/world/wilderness/realm-sites';
import { RUINS } from '@/content/templates';
import { rubbingFor } from '@/content/rubbings';
import { BRAID, knownRibbon, windId } from '@/world/wind-line';
import type { Point } from '@/world/objectives';
import { identityOf } from '@/world/wording';
import { chartAt } from '@/world/planet/surface';
import { hasGrandGate } from '@/world/planet/continent-gates';
import type { FrontAim } from '@/world/journey';
import type { Ruin } from '@/world/wilderness/ruins';
import {
  type Thread,
  type Witness,
  type Journal,
  type Letter,
  type Lamp,
  type Focus,
  type Sight,
  readJournal,
  witnessTide,
  traceStone,
  sameWitness,
  hasLamp,
  canReturn,
  seekRuin,
  SIGHT_RADIUS,
  WELL_REACH,
  focusOf,
  knowsRealm,
  keepWatermark,
  villageReport,
} from '@/world/journey';
import { loadRealmProgress, loadTravellerSights } from '../hints';
import { SpringWalk } from './springs';
import { WindWalk } from './wind';
import { Company, type WalkOffer } from './company';
import { streetGreeting } from '@/content/lane-stories';
import type { Road } from '@/world/company';

export function gatePoint(l: CityLayout, i: number) {
  const g = l.gates[i] ?? l.gates[0]!;
  return { x: l.ox + (g.ix + 0.5) * l.cell, z: l.oz + (g.iz + 0.5) * l.cell };
}
export const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z);
export const WELL_LABEL = '井边';
export const gateLabel = (l: CityLayout, i: number) =>
  ['西门', '北门', '东门', '南门'][l.gates[i]?.dir ?? 0]!;
export const letterSite = (l: CityLayout, at: 'well' | number) =>
  at === 'well' ? WELL_LABEL : gateLabel(l, at);
const KEY = 'miralan:journal:';
type Fish = NonNullable<ReturnType<WildScene['shoal']>>;
export type Enclosure = 'fish' | 'stone' | 'knot';
type Action = { label: string; do: () => void; accepting?: boolean; walk?: () => void };

export class FieldNotes {
  readonly key: string;
  readonly book: Journal;
  readonly spring = new SpringWalk(this);
  readonly wind = new WindWalk(this);
  readonly company = new Company(this);
  // The next opening follows the discovery once. It never retargets the walk.
  fresh?: Thread;
  lastEcho?: number;
  unreadSight?: number;
  reading?: string;
  readingReport?: string;
  private heldMoment?: { city: string; until: number };
  get justRestored() {
    const at = this.heldMoment;
    return !!at && this.city?.layout.id === at.city && this.ctx.state.clock < at.until;
  }
  prompt = '';
  watching?: Fish;
  private readonly toFish = new Vector3();
  private readonly seeFish = (x: number, z: number) => {
    const { eye, forward } = this.ctx.player;
    this.toFish.set(x, WATER_LEVEL + 0.08, z).sub(eye);
    const d = this.toFish.length();
    return (
      d > 0.01 &&
      forward.dot(this.toFish.divideScalar(d)) > 0.64 &&
      !this.ctx.scenes.active.physics.raycast(eye, this.toFish, d - 0.38, (b) => !!b.data.seeThrough)
    );
  };
  private lastSchool?: Fish['school'];
  portrait?: FishKind;
  private study?: { school: Fish['school']; held: number };
  get studying() {
    return !!this.study && this.study.held >= 0.24;
  }
  private stopStudy() {
    if (!this.study) return;
    this.study = undefined;
    this.prompt = '';
    lookCloser(this.ctx);
  }
  private casting?: WildScene;
  get aiming() {
    return !!this.casting;
  }
  get knowsLotus() {
    return !!(this.book.fish.length || this.book.errand?.reply);
  }
  get inWild() {
    return this.ctx.scenes.active instanceof WildScene;
  }
  get lanternOut() {
    const scene = this.ctx.scenes.active;
    return scene instanceof WildScene && !!scene.lotus?.out;
  }
  foldLotus() {
    const s = this.ctx.scenes.active;
    if (!this.knowsLotus || !(s instanceof WildScene))
      return '出村到水边，再翻开这页。站稳或停船，低头选水面。';
    // In solo play the book pauses a boat in mid-glide. Allow folding
    // aboard, then wait for the hull to settle before offering the cast.
    if (!this.ctx.player.pilotBoat && !this.steady()) return '靠岸站稳，或把船停在水面上。';
    this.casting = s;
    this.still = 0;
    this.watching = undefined;
    this.lastSchool = undefined;
    this.revision++;
  }
  putAway() {
    this.stopStudy();
    if (!this.casting) return;
    this.casting.lotus.cancelPreview();
    this.casting = undefined;
    this.prompt = '';
    this.revision++;
  }
  private steady() {
    const { player: p, scenes } = this.ctx;
    if (p.pilotBoat) return scenes.active instanceof WildScene && scenes.active.steadyAtHelm;
    return p.speed <= 0.45 && this.standing() && p.waterMode !== 'swimming';
  }
  private aim() {
    const s = this.casting!;
    const { input, scenes, player } = this.ctx;
    if (scenes.active !== s || player.waterMode === 'swimming') return this.putAway();
    if (!this.steady()) {
      s.lotus.cancelPreview();
      this.prompt = player.pilotBoat ? '等船停稳再放灯　L 收好' : '停稳再放灯　L 收好';
      return;
    }
    const release = input.consume('talk');
    const clear = s.lotus.aim(release);
    if (clear && release) return this.putAway();
    this.prompt = clear ? 'T · 在水纹处放灯　L 收好' : '望向近处水面 · 低头选落点　L 收好';
  }
  seekFish() {
    if (this.book.fish.length === FISH_SPECIES.length) return false;
    this.book.fishAim = 'new';
    this.ctx.dungeons?.trail.cancel();
    this.focusOn('fish');
    return true;
  }
  private readonly sites = new Map<string, Ruin | null>();
  private passed?: string;
  private addressee?: Witness;
  private offer?: Witness & { until: number; reply?: true };
  private readonly conversations = new Map<number, number>();
  get stone() {
    const s = this.ctx.scenes.active;
    if (!(s instanceof WildScene) || !this.standing()) return;
    const slab = s.rubbing(),
      p = this.ctx.player.position;
    if (
      slab &&
      distance(p, slab) <= 3.8 &&
      Math.abs(slab.y - p.y) <= 2 &&
      this.ctx.state.discovered.includes(slab.ruin.id)
    )
      return slab.ruin;
  }
  get waiting() {
    const site = this.stone;
    return (
      !!site && this.book.stones.some((r) => r.id === site.id && r.light === (this.night ? 'moon' : 'sun'))
    );
  }
  get lingering() {
    const r = this.stone;
    return r && this.passed !== r.id ? r : undefined;
  }
  rest() {
    if (!this.waiting || !waitForLight(this.ctx)) return false;
    this.revision++;
    this.say(this.night ? '天色暗了，换张拓纸试试。' : '日头照到石上了，再拓一次吧。');
    return true;
  }
  get canWaitAtWell() {
    const c = this.city;
    return !!(
      c &&
      (c.completed || c.peaceful) &&
      this.who !== 'ink' &&
      !this.ctx.net &&
      this.night &&
      this.well
    );
  }
  waitForMorning() {
    if (!this.canWaitAtWell || !waitForLight(this.ctx)) return false;
    this.revision++;
    this.say('天亮了。街上渐渐有了脚步声。');
    return true;
  }
  onward() {
    if (!this.canDrift) return false;
    this.passed = this.stone?.id;
    this.book.stoneAim = 'new';
    this.select('stone');
    return true;
  }
  revisit(id: string) {
    if (!this.book.stones.some((s) => s.id === id) || !this.site(id)) return false;
    this.stopSurvey();
    this.passed = this.stone?.id;
    this.book.stoneAim = id;
    this.select('stone');
    return true;
  }
  site(id: string) {
    if (!this.sites.has(id)) {
      if (this.sites.size >= 40) this.sites.clear();
      this.sites.set(id, ruinById(this.ctx.wilderness, id));
    }
    return this.sites.get(id);
  }
  private still = 0;
  private sampleIn = 0;
  private scan?: Generator<void, Ruin | null>;
  private origin?: Point;
  ruin?: Ruin | null;
  private failed = false;
  private readonly release: (() => void)[] = [];
  revision = 0;
  get surveying() {
    return !!this.scan;
  }
  get who() {
    return identityOf(this.ctx.state);
  }
  get focus() {
    return focusOf(this.book, this.who);
  }
  get lostInk() {
    const { state, combat } = this.ctx;
    const d = state.drop;
    return d?.ink && !state.observing && combat.alive && !combat.retreat ? d : undefined;
  }
  private get flagKey() {
    const d = this.lostInk;
    return d && [sceneKey(d.scene), d.x, d.y, d.z, d.ink].join('/');
  }
  get returning() {
    return !!this.book.redFlag && this.book.redFlag === this.flagKey;
  }
  followFlag() {
    const flag = this.flagKey;
    if (!flag) return false;
    this.book.redFlag = this.returning ? undefined : flag;
    this.save();
    return true;
  }
  get night() {
    return isNight(calendarClock(this.ctx.state, !!this.ctx.net));
  }
  get city() {
    const s = this.ctx.scenes.active;
    return s instanceof CityScene ? s : undefined;
  }
  get well() {
    const c = this.city;
    if (!c || !this.standing()) return;
    const l = c.layout,
      p = this.ctx.player.position;
    return distance(l.square, p) <= WELL_REACH && Math.abs(p.y - groundAt(l, l.square.x, l.square.z)) < 2.2
      ? l
      : undefined;
  }
  get gate() {
    const l = this.errandTown;
    if (!l || !this.standing()) return;
    const p = this.ctx.player.position;
    const gate = l.gates.findIndex((_, i) => {
      const q = gatePoint(l, i);
      return distance(p, q) < 7 && Math.abs(p.y - groundAt(l, q.x, q.z)) < 2.8;
    });
    if (gate >= 0) return gate;
  }
  get errandTown() {
    const id = this.book.errand?.city;
    if (!id) return;
    const l = this.city?.layout;
    if (l) return l.id === id ? l : undefined;
    if (this.ctx.scenes.active instanceof WildScene) return this.ctx.cities.byId(id);
  }
  get fullRealm() {
    return knowsRealm(this.ctx.state, 0) || knowsRealm(this.ctx.state, 1) || knowsRealm(this.ctx.state, 2);
  }
  get marks() {
    return this.book.marks.filter(
      (m) => knowsRealm(this.ctx.state, m.realm) && this.ctx.state.cities.has(m.city),
    );
  }
  etch(realm: number) {
    const l = this.well;
    if (!l) return false;
    const { state, net } = this.ctx;
    const { season } = calendarAt(calendarClock(state, !!net));
    if (
      !keepWatermark(this.book, state, {
        city: l.id,
        village: l.name,
        season,
        night: this.night,
        who: this.who,
        realm,
      })
    )
      return false;
    this.lastEcho = realm;
    this.save();
    this.say('在' + l.name + '的井沿留下一道水痕。');
    return true;
  }
  listen(realm?: number) {
    const l = this.well,
      d = this.ctx.dungeons;
    if (
      !l ||
      !d ||
      d.active ||
      (realm !== undefined && !this.book.realms.includes(realm) && !this.memories[realm])
    )
      return false;
    const { x, z } = l.square;
    // ask() owns the choice at this particular well. Repeated listens via
    // the notebook and the physical E / F interaction share the same cycle.
    this.focusOn('echo');
    d.trail.ask(new Vector3(x, groundAt(l, x, z), z), isDeepWell(l.seed) ? 'F' : 'E', false, realm);
    return true;
  }
  get memories() {
    const saved = loadRealmProgress(this.key);
    for (const i of [0, 1, 2])
      if (this.ctx.state.growth.milestones.includes('realm:' + i + ':relics'))
        saved[i] = { cleared: true, relics: 3, mask: 7 };
    return saved;
  }
  get canDrift() {
    return hasLamp(this.book, 'drift', this.fullRealm);
  }
  get canAnchor() {
    return hasLamp(this.book, 'home', this.fullRealm);
  }

  constructor(
    readonly ctx: GameContext,
    private kv: KeyValue | null,
    private open: (page: Thread) => void,
  ) {
    this.key = notesKey(ctx);
    let raw: unknown;
    try {
      raw = JSON.parse(kv?.getItem(KEY + this.key) ?? 'null');
    } catch {
      /* Recover from an invalid personal notebook. */
    }
    const b = (this.book = readJournal(raw));
    readingAltar.set(
      ctx,
      (city) =>
        !!this.wind.flight ||
        (this.focus === 'tide' && !b.rubbings.some((r) => r.source === 'sun')) ||
        (this.focus === 'front' && b.crossing?.aim === 'visit' && b.crossing.city === city),
    );
    if (ctx.dungeons && b.focus === 'roam') ctx.dungeons.guided = false;
    const old = loadTravellerSights(this.key);
    const altar = old.altar && witnessTide(b, 'sun', '');
    const ink = old.ink && witnessTide(b, 'pool', '');
    if (altar || ink) this.save();
    this.release.push(
      ctx.events.on('well:listen', () => {
        if (!b.redFlag) return;
        b.redFlag = undefined;
        this.save();
      }),
    );
    this.release.push(
      ctx.events.on('realm:heard', ({ variant }) => {
        this.lastEcho = variant;
        if (b.realms.includes(variant)) return;
        b.realms.push(variant);
        this.fresh = 'echo';
        this.save();
      }),
    );
    this.release.push(
      ctx.events.on('realm:sight', ({ variant }) => {
        if (!b.realms.includes(variant) || b.sights?.includes(variant)) return;
        this.fresh = 'echo';
        this.unreadSight = this.lastEcho = variant;
        (b.sights ??= []).push(variant);
        this.save();
      }),
    );
    this.release.push(
      ctx.events.on('realm:memory', ({ variant }) => {
        this.lastEcho = variant;
        this.fresh = 'echo';
      }),
    );
    const interrupt = () => {
      this.offer = undefined;
      this.putAway();
      this.wind.stop(false);
    };
    this.release.push(
      ctx.events.on('player:hurt', interrupt),
      ctx.events.on('player:attack', interrupt),
      ctx.events.on('interaction:activated', ({ key }) => {
        if (key === 'interact') this.putAway();
      }),
      ctx.events.on('ink:attack', ({ remote }) => {
        if (!remote) interrupt();
      }),
    );
    this.release.push(
      ctx.events.on('gate:arrived', () => {
        // A different grand gate is still a successful crossing. Never send
        // the player across hundreds of kilometres to the old approach.
        if (b.crossing?.aim === 'gate') {
          b.crossing = undefined;
          this.save();
        }
      }),
    );
    this.release.push(
      ctx.events.on('scene:entered', ({ ref }) => {
        interrupt();
        const city = ref.kind === 'city' ? ref.id : undefined;
        if (this.heldMoment?.city !== city) this.heldMoment = undefined;
        let changed = false;
        for (const report of b.entries)
          if (report.city !== city && !report.departed) {
            report.departed = true;
            changed = true;
          }
        if (changed) this.save();
      }),
    );
    this.release.push(
      ctx.events.on('city:completed', ({ city, name, owner, outcome, vigil }) => {
        const last = b.entries.at(-1);
        if (last?.city === city && last.owner === owner && !last.departed) return;
        b.entries.push({ city, village: name, owner, outcome, ...(vigil && { vigil }), ...this.date() });
        this.heldMoment = outcome === 'victory' ? { city, until: ctx.state.clock + 35 } : undefined;
        if (b.entries.length > 6) b.entries.shift();
        if (b.crossing?.city === city && b.crossing.aim === 'contest' && b.crossing.as === owner)
          b.crossing = undefined;
        if (this.who !== 'traveller' && (this.focus === 'front' || this.focus === 'auto'))
          this.fresh = 'front';
        // Keep the report when the town changes hands again.
        this.save();
      }),
    );
    this.release.push(
      ctx.events.on('patch:applied', ({ patch, remote }) => {
        if (!remote && (patch.kind === 'recover' || patch.kind === 'death') && this.book.redFlag) {
          this.book.redFlag = undefined;
          this.save();
        }
        if (
          !remote &&
          (patch.kind === 'cleanse' || (patch.kind === 'wellGuardFell' && patch.byPlayer)) &&
          !ctx.state.heldWells.has(patch.well)
        ) {
          const scene = ctx.scenes.active;
          const well = scene instanceof WildScene && scene.nearbySpring();
          if (well && well.id === patch.well) this.spring.read(well);
        }
        if (!remote && patch.kind === 'discover' && patch.ruin === this.ruin?.id) {
          this.stopSurvey();
          if (this.book.stoneAim === 'new') {
            this.book.stoneAim = undefined;
            this.save();
          }
          this.revision++;
        }
      }),
    );
  }

  /** Check the durable copy, not just this tab's memory. A full storage
   * quota can leave only the legacy traveller record readable on reload. */
  sightsArchived(): boolean {
    try {
      const { altar, ink } = loadTravellerSights(this.key);
      if (!altar && !ink) return true;
      const text = localStorage.getItem(KEY + this.key);
      if (!text) return false;
      const { rubbings } = readJournal(JSON.parse(text));
      return (
        (!altar || rubbings.some((r) => r.source === 'sun')) &&
        (!ink || rubbings.some((r) => r.source !== 'sun'))
      );
    } catch {
      return false;
    }
  }

  save() {
    this.revision++;
    try {
      this.kv?.setItem(KEY + this.key, JSON.stringify(this.book));
    } catch {
      if (!this.failed) this.say('手记暂时只能留在本次旅程里，浏览器存储空间不足。');
      this.failed = true;
    }
  }
  say(text: string, seconds = 5) {
    this.ctx.events.emit('toast', { text, seconds });
  }
  private voice(text: string, seconds = 6) {
    this.ctx.events.emit('toast', { text, seconds, dialogue: true });
  }
  select(focus: Focus) {
    this.book.fishAim = undefined;
    this.ctx.dungeons?.trail.cancel();
    this.focusOn(focus);
  }
  private focusOn(focus: Focus) {
    this.offer = undefined;
    this.putAway();
    if (focus !== 'fish') this.book.fishAim = undefined;
    this.book.redFlag = undefined;
    this.heldMoment = undefined;
    if (this.ctx.dungeons && (focus === 'roam' || focus === 'auto' || focus === 'echo'))
      this.ctx.dungeons.guided = focus !== 'roam';
    if (focus !== 'stone') {
      this.stopSurvey();
      this.passed = undefined;
      this.book.stoneAim = undefined;
    }
    this.book.focus = focus;
    if (focus !== 'friend') this.book.visiting = undefined;
    if (focus !== 'front') this.book.crossing = undefined;
    if (focus !== 'spring') {
      this.spring.clear();
      this.book.stream = undefined;
    }
    this.save();
  }
  private date() {
    return { season: calendarAt(calendarClock(this.ctx.state, !!this.ctx.net)).season, night: this.night };
  }
  goTo(city: string, aim: FrontAim) {
    const who = this.who;
    if (who === 'traveller') return false;
    const { cities, wilderness, player } = this.ctx;
    const e = cities.entranceOf(city),
      p = player.position;
    if (!e || e.cityId !== city || (wilderness.planet && chartAt(e.x, e.z) !== chartAt(p.x, p.z)))
      return false;
    const friend = (cities.progress(city) === 1) === (who === 'villager');
    if (aim === 'gate' && (!wilderness.planet || !friend || !hasGrandGate(wilderness, e.cityId, e.chunks)))
      return false;
    if (aim === 'contest' && friend) return false;
    if (aim === 'visit' && !this.book.entries.some((row) => row.city === city)) return false;
    const layout = cities.byId(city);
    if (layout && !travelAltar(layout)) return false;
    this.book.crossing = { city, aim, as: who };
    this.select('front');
    return true;
  }

  private checkJourney() {
    const { crossing } = this.book;
    if (!crossing) return;
    const { player, cities, wilderness } = this.ctx;
    const town = cities.entranceOf(crossing.city);
    if (
      town?.cityId === crossing.city &&
      crossing.as === this.who &&
      (crossing.aim !== 'visit' || this.book.entries.some((row) => row.city === crossing.city))
    ) {
      const p = player.position;
      if (!wilderness.planet || chartAt(p.x, p.z) === chartAt(town.x, town.z)) return;
    }
    // The old gate is behind us now. Keep the player's choice of chapter.
    this.book.crossing = undefined;
    this.save();
  }

  private reread(c: CityScene): Action | undefined {
    const { crossing, entries } = this.book;
    if (crossing?.aim !== 'visit' || crossing.city !== c.layout.id || this.who !== crossing.as) return;
    const report = [...entries].reverse().find((row) => row.city === crossing.city);
    const altar = travelAltar(c.layout);
    if (
      !report ||
      !altar ||
      !this.standing() ||
      distance(this.ctx.player.position, altar) > 4.5 ||
      Math.abs(this.ctx.player.position.y - altar.y) > 2.4
    )
      return;
    return {
      label: 'T · 对照' + c.layout.name + '的旧记',
      do: () => {
        report.after = {
          owner: c.peaceful || c.completed ? 'villager' : 'ink',
          ...this.date(),
          ...(report.departed ? { revisited: true as const } : {}),
        };
        this.readingReport = report.city;
        this.book.crossing = undefined;
        this.save();
        this.open('front');
      },
    };
  }
  private stopSurvey() {
    this.scan?.return(null);
    this.scan = undefined;
    this.origin = undefined;
    this.ruin = undefined;
  }
  private survey() {
    if (this.focus !== 'stone' || !this.canDrift) return;
    if (this.book.stoneAim && this.book.stoneAim !== 'new') return;
    const p = this.ctx.player.position;
    if (!this.origin || (!this.ruin && distance(p, this.origin) > 256) || distance(p, this.origin) > 4000) {
      this.stopSurvey();
      this.origin = { x: p.x, z: p.z };
      this.scan = seekRuin(this.ctx.wilderness, this.origin, this.ctx.state.discovered);
    }
    if (!this.scan) return;
    const until = performance.now() + 0.8;
    do {
      const next = this.scan.next();
      if (next.done) {
        this.ruin = next.value;
        this.scan = undefined;
        this.revision++;
        break;
      }
    } while (performance.now() < until);
  }
  standing() {
    const p = this.ctx.player;
    return (
      this.ctx.combat.alive &&
      !p.flying &&
      !p.gliding &&
      !p.dashing &&
      !p.pilotBoat &&
      p.grounded &&
      !p.resting &&
      !p.gettingUp &&
      !this.ctx.arena?.inside &&
      !this.ctx.dungeons?.active
    );
  }
  private inscription(source: Sight, place: string, site: Point & { y: number }): Action | undefined {
    const p = this.ctx.player.position;
    if (!this.standing() || this.book.rubbings.some((r) => (r.source === 'sun') === (source === 'sun')))
      return;
    const d = distance(p, site);
    if (d > SIGHT_RADIUS || Math.abs(p.y - site.y) > 3.4) return;
    const label = source === 'sun' ? '白鱼纹' : '墨色鱼纹';
    if (d > 5.3) return;
    return { label: 'T · 拓下' + label, do: () => this.observe(source, place) };
  }
  private observe(source: Sight, place: string) {
    if (!witnessTide(this.book, source, place)) return;
    this.fresh = 'tide';
    this.save();
    const first =
      source === 'sun'
        ? '祭坛上刻着一尾白鱼，鱼眼旁有道水痕。'
        : source === 'spring'
          ? '泉边的石鱼张着口，眼里积满了墨。'
          : '池底刻着一尾深色的鱼，眼旁缺了一小块。';
    this.say(
      this.book.rubbings.length === 2
        ? '两道鱼纹正好相向。村井边也有这样的刻痕。　L 翻手记'
        : first + '　L 看拓片',
      6,
    );
  }
  private atVillage(c: CityScene): Action | undefined {
    const { layout: l } = c,
      b = this.book;
    const p = this.ctx.player.position;
    const altar = travelAltar(l);
    const report = this.reread(c);
    if (report) return report;
    const atPool = this.who === 'ink' && altar && !c.completed && !c.peaceful && distance(p, altar) <= 4.5;
    if (altar && (!this.well || distance(p, altar) < distance(p, l.square))) {
      const story = atPool && villageReport(b, l.id);
      if (
        story &&
        story.owner === 'ink' &&
        story.outcome === 'victory' &&
        !story.listened &&
        (this.focus === 'auto' || this.focus === 'front') &&
        !b.crossing
      ) {
        return {
          label: story.vigil ? 'T · 碰一碰池边的金漆' : 'T · 听一听刚接上的墨脉',
          do: () => {
            story.listened = true;
            this.ctx.events.emit('water:touch', { at: altar });
            this.heldMoment = undefined;
            this.save();
            this.say(
              story.vigil
                ? '一、二……指尖碰到第八点，墨莲才晃了晃。停一会儿，八点金漆又依次亮了。'
                : story.night
                  ? '池底还响着方才的脚步声。最后一声落下去，井下的水接着往前跑。'
                  : '水里映出一圈屋檐。风一来，刚才交手的地方就散开了。',
              7,
            );
          },
        };
      }
      const note = this.inscription(c.completed || c.peaceful ? 'sun' : 'pool', l.name, altar);
      if (note) return note;
      if (atPool) return this.meet({ id: 'pool', face: 0, name: '池底的回声', city: l.id, village: l.name });
    }
    if (this.well) {
      if (!b.well) {
        b.well = l.name;
        this.save();
      }
      if (b.errand?.reply && this.focus === 'light') {
        if (this.letterPassage) return { label: 'T · 从水路带回信', do: () => this.open('light') };
        if (this.byLetter || this.recipient) {
          const notice = this.byLetter ? this.homeLetterPrompt : '看看能否往井里寄信';
          return { label: 'T · ' + notice, do: () => this.open('light') };
        }
      }
      // A previously chosen place to hang a lamp is still remembered, but
      // the thread picked most recently determines what T opens at this well.
      if (this.focus === 'echo') return { label: 'T · 翻看井中回声', do: () => this.open('echo') };
      const job = b.errand?.city === l.id && !b.errand.reply && this.focus !== 'tide';
      return {
        label:
          'T · ' +
          (job
            ? b.errand?.at === undefined
              ? '看看挂灯处'
              : '井边捎话'
            : b.solved
              ? '看井灯'
              : '细看井沿的鱼纹'),
        do: () => this.open(job ? 'light' : 'tide'),
      };
    }
    const gate = this.atGate();
    if (gate) return gate;
    if (this.who === 'ink') {
      if (atPool) return this.meet({ id: 'pool', face: 0, name: '池底的回声', city: l.id, village: l.name });
      return;
    }
    const friend = this.company.visiting;
    if (friend && this.company.atDoor(friend) && !friend.gift)
      return {
        label: 'T · 在' + friend.name + '门前留件小物',
        do: () => {
          this.company.reading = b.visiting;
          this.open('friend');
        },
      };
    const preferred =
      this.offer && this.offer.until > this.ctx.state.clock
        ? this.offer
        : friend?.gift
          ? friend
          : this.focus === 'light' && b.errand?.at !== undefined && !b.errand.reply
            ? b.errand
            : undefined;
    const local = (preferred && preferred.city === l.id && c.listener(3.6, preferred)) || c.listener();
    if (!local) return;
    return this.meet(
      { id: local.id, name: local.name, face: local.face, city: l.id, village: l.name },
      local.greet,
      local.walk,
      local.topic,
    );
  }
  get byLetter() {
    const e = this.book.errand;
    if (!e || !e.reply || e.at === undefined) return false;
    return e.at === 'well' ? this.well?.id === e.city : this.gate === e.at;
  }
  get homeLetterPrompt() {
    const a = this.book.letter;
    return !a ? '灯穗上系着一封信' : a.opened ? '重读灯下的信' : a.to ? '在灯下拆回信' : '看看灯穗';
  }
  /** The panel needs a living, local listener. Never infer delivery from a
   * village name, a departed person or a remote marker. */
  get recipient(): Witness | undefined {
    const { errand: e, letter } = this.book,
      c = this.city;
    if (!c || !e?.reply || !letter || letter.to || c.layout.id === e.city || !this.standing()) return;
    const { id: city, name: village } = c.layout;
    const w = this.addressee;
    if (w) {
      if (w.city !== city) return;
      if (w.id === 'pool') {
        const pool = travelAltar(c.layout);
        if (
          this.who === 'ink' &&
          !c.completed &&
          !c.peaceful &&
          pool &&
          distance(this.ctx.player.position, pool) <= 4.5
        )
          return w;
      } else if (this.who !== 'ink') {
        const local = c.listener(3.6, w);
        if (local?.id === w.id && local.face === w.face) return w;
      }
      return;
    }
    if (this.well) return { city, village, id: 'well', name: '井中回声', face: 0 };
  }
  clearRecipient() {
    this.addressee = undefined;
  }
  /** Reuse only a crossing the player has already made possible. */
  get letterPassage() {
    const { errand: e, letter: a, lamp } = this.book,
      c = this.city;
    if (!e || !a?.to || a.opened || !c || !this.canAnchor || !canReturn(this.ctx.state, c.layout.id, e.city))
      return;
    if (lamp?.city === e.city) return 'recall';
    const mark = this.marks.find((m) => m.city === e.city);
    if (mark) return 'sail-' + mark.realm;
  }
  routeReply(viaWell: boolean) {
    const a = this.book.letter;
    if (!a?.to || a.opened || (viaWell && !this.letterPassage)) return false;
    a.viaWell = viaWell || undefined;
    this.select('light');
    return true;
  }
  picking?: { kind: Enclosure; index: number };
  enclosures(kind: Enclosure): Letter[] {
    const b = this.book;
    if (kind === 'fish')
      return [...b.fish]
        .reverse()
        .sort((a, c) => Number(c === b.paper) - Number(a === b.paper))
        .map((fish) => (b.glints?.some((g) => g.fish === fish) ? { fish, gold: true } : { fish }));
    if (kind === 'stone')
      return [...b.stones]
        .reverse()
        .filter((r) => r.light === 'both')
        .map((r) => ({ stone: r.id }));
    const knots = b.winds.map(windId).reverse();
    if (knownRibbon(b, BRAID)) knots.unshift(BRAID);
    return knots.sort((a, c) => Number(c === b.ribbon) - Number(a === b.ribbon)).map((tie) => ({ tie }));
  }
  turnEnclosure(delta: number) {
    if (!this.picking) return;
    const n = this.enclosures(this.picking.kind).length;
    if (n) this.picking.index = (this.picking.index + delta + n) % n;
  }
  carry(enclosure: 'plain' | Enclosure, index = 0) {
    if (!this.byLetter || this.book.letter) return false;
    const choice = enclosure === 'plain' ? {} : this.enclosures(enclosure)[index];
    if (!choice) return false;
    this.book.letter = choice;
    this.picking = undefined;
    this.mailFocus();
    this.say('信封上没写去处。下一座村子，交给谁都好。　L 看手记');
    return true;
  }
  /** Handling a letter is not a request to abandon a walk. Switching to
   * the road or well explicitly still uses routeReply, even in free roam. */
  private mailFocus() {
    if (this.book.focus === 'auto') this.select('light');
    else this.save();
  }
  deliver() {
    const who = this.recipient;
    const a = this.book.letter;
    if (!a || a.to || !who) return false;
    const { state, net } = this.ctx;
    a.to = { ...who, night: this.night, season: calendarAt(calendarClock(state, !!net)).season };
    this.addressee = undefined;
    this.mailFocus();
    return true;
  }
  unfold() {
    const a = this.book.letter;
    if (!a?.to || a.opened || !this.byLetter) return false;
    a.opened = a.paired = true;
    a.viaWell = undefined;
    if (this.book.focus === 'light') this.book.focus = 'auto';
    this.save();
    return true;
  }
  pair() {
    const a = this.book.letter;
    if (!a?.opened) return false;
    a.paired = !a.paired;
    this.save();
    return true;
  }
  private atGate(): Action | undefined {
    const e = this.book.errand;
    if (typeof e?.at === 'number' && this.byLetter)
      return { label: 'T · ' + this.homeLetterPrompt, do: () => this.open('light') };
    if (!e || e.at !== undefined) return;
    const gate = this.gate,
      l = this.errandTown;
    if (gate !== undefined && l)
      return { label: 'T · 看看' + gateLabel(l, gate) + '的挂灯处', do: () => this.open('light') };
  }
  private greeting(w: Witness, topic: Road) {
    const turn = this.conversations.get(w.face) ?? 0;
    if (this.conversations.size > 192) this.conversations.clear();
    this.conversations.set(w.face, turn + 1);
    return streetGreeting(w.face, topic, turn);
  }
  /** A familiar name may belong to another household or the next generation. */
  speaker(w: Witness) {
    const { errand, invitedBy, letter } = this.book;
    const known = letter?.to?.city === w.city ? letter.to : (errand ?? invitedBy);
    return known?.city === w.city && known.name === w.name && !sameWitness(known, w)
      ? '另一位' + w.name
      : w.name;
  }
  private meet(w: Witness, greet?: () => void, route?: WalkOffer, topic: Road = 'street'): Action {
    const name = this.speaker(w);
    const ink = w.id === 'pool';
    const offer = this.offer;
    const errand = this.book.errand;
    const replying = errand?.city === w.city && errand.at !== undefined && !errand.reply;
    const accept =
      offer &&
      offer.until > this.ctx.state.clock &&
      sameWitness(offer, w) &&
      (offer.reply ? replying : !errand);
    const action = (label: string, tap: () => void): Action => {
      const walk =
        !accept && route && this.ctx.player.waterMode === 'dry' && !this.ctx.combat.infected
          ? () => this.company.begin(w, route, tap)
          : undefined;
      return { label: 'T · ' + label + (walk ? '　长按同行' : ''), accepting: !!accept, do: tap, walk };
    };
    const friend = this.company.find(w);
    const waiting = friend?.gift && !friend.thanked;
    if (
      !accept &&
      waiting &&
      (!this.book.errand || this.book.errand.reply || this.book.errand.city !== w.city)
    ) {
      return action('听听' + name + '的回话', () => {
        greet?.();
        const s = this.company.answer(w);
        if (s) this.voice(name + '「' + s + '」');
      });
    }
    if (this.book.letter && !this.book.letter.to && this.book.errand?.city !== w.city) {
      return action(ink ? '让墨池看看信' : '问问' + w.name + '可愿收信', () => {
        greet?.();
        this.addressee = w;
        this.open('light');
      });
    }
    const original = this.book.invitedBy;
    const joint = !ink && !!original && !sameWitness(w, original);
    if (replying && accept) {
      const same = sameWitness(errand, w);
      const give = ink ? '向墨池捎话' : same ? '向' + name + '回话' : '请' + name + '转告';
      return action((errand.toward === 'well' ? '改' : '') + give + '　走开作罢', () => {
        this.offer = undefined;
        greet?.();
        this.talk(w, topic, joint);
      });
    }
    const label = accept
      ? (ink ? '捞起纸灯' : joint ? '邀' + name + '一起扎灯' : '接过纸灯') + '　走开作罢'
      : ink
        ? '听一听墨池'
        : '和' + name + '说话';
    const tap = () => {
      greet?.();
      if (replying) {
        // A greeting must never spend a reply, even when the player pinned
        // this very person. Give them a moment to walk on or ask someone else.
        this.offer = { ...w, until: this.ctx.state.clock + 6, reply: true };
        const opening = ink
          ? '水面静下来了，像在等你开口。'
          : name +
            '「' +
            (this.company.answer(w) ??
              (sameWitness(errand, w)
                ? errand.joint
                  ? '怎么，咱俩的灯挂好了？'
                  : '你回来了。灯还亮着吗？'
                : this.greeting(w, topic))) +
            '」';
        this.voice(opening, 6);
        return;
      }
      if (!this.book.errand && !accept) {
        this.offer = { ...w, until: this.ctx.state.clock + 6 };
        // A family story belongs to one speaker. Elsewhere the player may
        // choose to initiate a different tradition after a casual chat.
        if (!original && !ink) {
          this.book.invitedBy = w;
          this.save();
        }
        this.voice(
          ink
            ? '池底浮着一只纸灯，灯穗缠在一条小鱼的鳍上。小鱼往你手边游来。'
            : joint
              ? name + '「' + (this.company.answer(w) ?? this.greeting(w, topic)) + '」'
              : w.name + '「能帮我挂盏灯吗？门边有人等，井边……我娘从前总挂在井边。」',
          6,
        );
        return;
      }
      this.offer = undefined;
      this.talk(w, topic, joint);
    };
    return action(label, tap);
  }
  private talk(w: Witness, topic: Road, joint: boolean) {
    const b = this.book;
    const ink = w.id === 'pool';
    const line = (s: string) => this.voice(ink ? s : this.speaker(w) + '「' + s + '」', 6.15);
    if (!b.errand) {
      b.errand = joint ? { ...w, joint: true } : w;
      b.invitedBy = undefined;
      this.fresh = 'light';
      this.save();
      if (ink) line('灯穗牵着两缕细流。一缕奔向村口，一缕钻进村井。　L 看手记');
      else if (joint) line('好呀。你剪个圆，我剪个方。贴好了！挂到井边还是村门，你挑。　L 看手记');
      else this.voice('接过了' + w.name + '的纸灯。在这座村子的村门或井边按 T。　L 选条路');
      return;
    }
    const e = b.errand;
    const same = sameWitness(e, w);
    const mail = b.letter;
    if (
      !ink &&
      (!same || mail?.opened) &&
      (e.reply || e.city !== w.city) &&
      (!mail?.to || !sameWitness(mail.to, w) || mail.opened)
    ) {
      const answer = this.company.answer(w);
      if (answer) {
        line(answer);
        return;
      }
    }
    if (mail?.to && sameWitness(mail.to, w)) {
      line(
        ink
          ? '卷过信纸的那一缕水，又绕着指尖打了个转。'
          : mail.opened
            ? '那尾小纸鱼跟你回去了吧？我折它的时候，尾巴尖破了点儿。'
            : '信我收下啦。回去看看那盏灯，别忘了拆信。',
      );
      return;
    }
    if (e.city !== w.city) {
      if (ink)
        line(
          b.rubbings.length === 2
            ? '两股细流在村井下绕成了一个结。'
            : '一细一粗，两道水声。细的从有炊烟的地方来。',
        );
      else if (this.focus === 'tide' && !b.solved && b.rubbings.length === 2)
        line('我小时候也拿纸拓过鱼。隔着光看，两张纸就像一张。');
      else if (b.lamp?.city === w.city && this.canAnchor) line('这两天打上来的水，桶底老有个小亮点。');
      else line(this.greeting(w, topic));
      return;
    }
    if (e.at === undefined) {
      line(
        ink
          ? '灯穗还悬着。村门有风，村井有水。'
          : same
            ? '选一处你喜欢的吧。村门边有风，井边要静些。　L 看手记'
            : this.greeting(w, topic),
      );
      return;
    }
    if (!e.reply) {
      e.reply = same ? 'witness' : 'neighbour';
      this.fresh = 'light';
      e.toward = undefined;
      if (!same) e.answeredBy = w.name;
      if (b.focus === 'light') b.focus = 'auto';
      this.save();
      if (!same) {
        if (ink) line('墨池里漾开一圈波纹。你的话顺着水声，去了村里。');
        else if (e.id === 'pool') line('好，我替你到墨池边喊一声。去年发水，家家都往水上放过一盏灯。');
        else {
          const person = (e.name === w.name ? '另一位' : '') + e.name;
          line(
            '我替你给' +
              person +
              '捎个话。' +
              (e.at === 'well' ? '刚才打水，桶里也亮着一盏呢。' : '过门时我拨了一下灯穗，响了两声。'),
          );
        }
        return;
      }
    } else if (mail?.opened && same) {
      line(
        ink
          ? '水下浮起两尾纸鱼，一前一后，灯影跟着它们晃。'
          : e.joint
            ? '咱俩剪了两张纸，竟把' + mail.to!.village + '也牵来了。'
            : '我娘听见了。她说，' + mail.to!.village + '离这里这么远，纸上的折痕倒还跟新的一样。',
      );
      return;
    } else if (!same && !ink) {
      line(this.greeting(w, topic));
      return;
    }
    if (ink)
      line(
        e.at === 'well'
          ? '水下的另一盏灯也亮了。轻轻碰了一下灯底。'
          : '门外一声，门里一声。那道细流终于接上了。',
      );
    else if (e.joint && same)
      line(
        e.at === 'well'
          ? '桶一落下去，你的圆就裂成好几个。我的方啊，早就没了棱角。'
          : '风把你剪的圆吹到我那半边来了。我看，像一扇窗里升起了月亮。',
      );
    else if (e.id === 'pool') line('这灯是你捞起来的？去年发水，家家都往水上放过一只。');
    else if (e.at === 'well')
      line(
        same
          ? '我娘说，一盏给岸上的人，一盏给水底下的。小时候我真以为她点了两盏。'
          : '井里那一盏，水一动就跑。我小时候还下去捞过。',
      );
    else
      line(
        same
          ? '我娘眼睛不好，认不出人。家里人过门时就拨一下灯穗。你听。'
          : '刚才有人过门，伸手碰了下灯穗。那是报平安呢。',
      );
  }
  routeLetter(toward: 'gate' | 'well' | 'voice') {
    const e = this.book.errand;
    if (
      !e ||
      e.reply ||
      (toward === 'gate' && e.at !== undefined) ||
      (toward === 'voice' && e.at === undefined)
    )
      return false;
    e.toward = toward;
    this.select('light');
    return true;
  }
  hang(at: 'well' | number) {
    const e = this.book.errand,
      l = this.errandTown;
    if (!l || !e || e.city !== l.id || e.at !== undefined || !this.standing()) return false;
    if (at === 'well' ? !this.well : this.gate !== at) return false;
    e.at = at;
    if (typeof at === 'number') e.door = gateLabel(l, at);
    e.toward = undefined;
    this.save();
    this.say(l.name + '的' + letterSite(l, at) + '亮起一盏纸灯。回去捎句话吧。');
    return true;
  }
  answer() {
    const e = this.book.errand;
    if (!e || e.at === undefined || e.reply || e.city !== this.well?.id) return false;
    e.reply = 'water';
    e.toward = undefined;
    if (this.book.focus === 'light') this.book.focus = 'auto';
    this.save();
    this.say('你把话说给井水听。水下有盏灯，轻轻晃了两晃。');
    return true;
  }
  choose(mode: Lamp | 'both') {
    const well = this.well;
    if (!well || !this.book.solved) return false;
    if (mode === 'both') {
      if (!this.fullRealm || this.book.lamp) return false;
      this.book.lamp = { mode: 'home', city: well.id, village: well.name };
      this.onward();
      this.say('一簇灯火留在' + well.name + '，另一簇顺着暗河去了。');
      return true;
    }
    this.book.lamp = { mode, city: well.id, village: well.name };
    const focus = this.book.focus;
    const follow = focus === 'tide' || focus === 'auto';
    if (follow) this.select(mode === 'drift' ? 'stone' : 'auto');
    else this.save();
    this.say(
      mode === 'home'
        ? '灯系在' + well.name + '。在别处的村井边按 T 可以回来。'
        : follow
          ? '小灯沉下去，鱼群朝着一处旧址游开。'
          : '灯已经入水。想跟上它时，翻一翻手记里的石拓。',
    );
    return true;
  }
  fold(value: string) {
    const key = this.book.fish.find((k) => k === value);
    if (!key) return false;
    this.book.paper = this.book.paper === key ? undefined : key;
    this.portrait = this.book.paper;
    this.save();
    return true;
  }
  recall(realm?: number) {
    const find = () =>
      realm === undefined ? this.book.lamp?.city : this.marks.find((m) => m.realm === realm)?.city;
    const home = find();
    const from = this.well?.id;
    if (!home || !from || !this.canAnchor) return false;
    // The saved point is never trusted. Resolve an existing visited village again
    // during the travel veil. A change of allegiance can interrupt the crossing.
    const target = () => {
      if (
        this.well?.id !== from ||
        find() !== home ||
        !this.canAnchor ||
        !canReturn(this.ctx.state, from, home)
      )
        return null;
      const e = this.ctx.cities.entranceOf(home);
      if (!e) return null;
      const cities = this.ctx.cities;
      if (!cities.byId(home)) {
        cities.prefetch(e);
        if (cities.isPending(home)) return undefined;
      }
      const l = cities.byId(home) ?? cities.layout(e);
      const { x, z } = l.square;
      return {
        pos: new Vector3(x, groundAt(l, x, z), z),
        name: l.name + (realm === undefined ? ' · 井灯' : ' · 旧刻'),
      };
    };
    return this.ctx.scenes.travelNear(target, 'well');
  }

  private fishAction(f: Fish, dt: number) {
    this.watching = f;
    const moving = !this.steady() || f.alarm;
    if (moving || this.study?.school !== f.school) this.stopStudy();
    this.still = moving || this.lastSchool !== f.school ? 0 : Math.min(2, this.still + dt);
    this.lastSchool = f.school;
    const known = this.book.fish.includes(f.key);
    const glint = f.lit && !this.book.glints?.some((g) => g.fish === f.key);
    const stroke = glint ? '描下灯边的鱼' : known ? '再看' + f.name : '描下鱼影';
    const label = f.alarm
      ? '鱼群受惊了 · 退开十来步'
      : moving
        ? this.ctx.player.pilotBoat
          ? '停船看鱼'
          : this.ctx.player.waterMode === 'swimming'
            ? '到岸边看鱼'
            : '停步看鱼'
        : this.still < 2
          ? (this.studying ? '等它游近' : '按住 T 细看') + '　' + Math.floor(50 * this.still) + '%'
          : this.studying
            ? known && !glint
              ? '松开 T 结束细看'
              : '松开 T ' + stroke
            : 'T · ' + stroke + '　长按细看';
    return {
      label,
      do: () => {
        if (this.still < 2 || (this.studying && known && !glint)) return;
        this.portrait = f.key;
        if (!known || glint) {
          if (!known) {
            this.book.fish.push(f.key);
            if (this.book.fishAim === 'new') {
              this.book.fishAim = undefined;
              if (this.book.focus === 'fish') this.book.focus = 'auto';
            }
          }
          if (glint) {
            const place = wildernessPlaceAt(this.ctx.wilderness, f.x, f.z).name;
            (this.book.glints ??= []).push({ fish: f.key, place, ...this.date() });
            this.ctx.events.emit('journal:paper', { touch: 'seal' });
          }
          this.fresh = 'fish';
          this.save();
          this.say(glint ? f.name + '沾了一点灯火。　L 看金边鱼画' : f.name + '游进手记。　L 查看鱼谱');
        } else this.open('fish');
      },
    };
  }
  /** A short tap still sketches. A held T narrows the view until release,
   * following the school as a whole so darting fish don't drag the lens. */
  private studyFish(f: Fish, action: Action, dt: number) {
    const { input } = this.ctx;
    if (input.pressed('talk') && input.consume('talk')) {
      if (!f.alarm && this.steady()) this.study = { school: f.school, held: 0 };
    } else if (this.study) {
      if (!input.held('talk')) {
        action.do();
        this.stopStudy();
        this.sampleIn = 0;
      } else {
        this.study.held += dt;
        if (this.studying) {
          const school = f.school;
          const at = { x: school.x, z: school.z };
          for (const member of school.members) {
            at.x += member.x / school.members.length;
            at.z += member.z / school.members.length;
          }
          lookCloser(this.ctx, at);
        }
      }
    }
  }
  private outside(scene: WildScene, dt: number): Action | undefined {
    const gate = this.atGate();
    if (gate) return gate;
    const spring = scene.nearbySpring();
    if (spring && this.spring.atBank(spring)) {
      const note = scene.nearbyInkWell()?.id === spring.id && this.inscription('spring', '野外墨泉', spring);
      if (note)
        return {
          label: note.label,
          do: () => {
            this.spring.read(spring);
            note.do();
          },
        };
      const known = this.spring.alreadyRead(spring);
      return {
        label: known ? 'T · 翻看泉记' : 'T · 记下泉水的样子',
        do: () => {
          if (!known) this.spring.read(spring);
          this.spring.preview = spring.id;
          this.open('spring');
        },
      };
    }
    const r = this.stone;
    if (this.passed && scene.rubbing()?.ruin.id !== this.passed) this.passed = undefined;
    if (r) {
      const noted = this.book.stones.find((s) => s.id === r.id)?.light;
      const known = noted === 'both' || noted === (this.night ? 'moon' : 'sun');
      return {
        label: known ? 'T · 重看拓片' : 'T · 在' + RUINS[r.template]!.name + '拓印',
        do: () => {
          this.reading = r.id;
          if (traceStone(this.book, r.id, this.night)) {
            this.passed = undefined;
            if (this.book.stoneAim === 'new') this.book.stoneAim = r.id;
            this.fresh = 'stone';
            this.save();
            const light = this.book.stones.find((s) => s.id === r.id)!.light;
            const after = light === 'both' ? '' : this.night ? '等天亮再看。' : '入夜再来看看。';
            this.say(rubbingFor(r.template)[light].finding + after + '　L 看拓片', 6);
          } else this.open('stone');
        },
      };
    }
    // A nearer fish behind the pier must not hide the rest of the school.
    const fish =
      (this.book.fishAim && scene.shoal(21, true, this.book.fish, this.seeFish)) ||
      scene.shoal(21, true, undefined, this.seeFish);
    if (fish) return this.fishAction(fish, dt);
    this.lastSchool = undefined;
    this.still = 0;
    const lamp = this.ctx.scenes.ferry;
    if (lamp && this.standing() && this.ctx.player.position.distanceTo(lamp.pos) <= 4)
      return {
        label: 'T · 看灯边的鱼鸢',
        do: () => {
          this.wind.reading = true;
          this.open('fish');
        },
      };
  }

  update(dt: number) {
    const { input, combat, player, scenes, interactions } = this.ctx;
    if (
      input.suspended ||
      !combat.alive ||
      player.flying ||
      player.gliding ||
      this.ctx.dungeons?.active ||
      this.ctx.arena?.inside
    ) {
      this.offer = undefined;
      this.putAway();
      this.wind.stop(false);
      this.company.stop();
      this.prompt = '';
      this.lastSchool = undefined;
      this.watching = undefined;
      return;
    }
    this.survey();
    this.spring.update();
    if (this.casting) return this.aim();
    if (this.company.update(dt)) return;
    if (this.wind.flight) {
      if (this.wind.update(dt) === 'open') {
        this.wind.reading = true;
        this.open('fish');
      }
      this.prompt = this.wind.prompt;
      return;
    }
    this.sampleIn -= dt;
    if (this.sampleIn <= 0) this.checkJourney();
    const press = input.pressed('talk');
    if (this.sampleIn > 0 && !press && !this.study) return;
    const elapsed = Math.min(0.2, 0.12 - this.sampleIn);
    this.sampleIn = 0.12;
    this.watching = undefined;
    const scene = scenes.active;
    const action =
      scene instanceof CityScene && this.standing()
        ? this.atVillage(scene)
        : scene instanceof WildScene
          ? this.outside(scene, elapsed)
          : undefined;
    if (!action?.accepting) this.offer = undefined;
    if (interactions.focused?.talk?.label()) {
      this.offer = undefined;
      this.stopStudy();
      this.prompt = '';
      this.watching = undefined;
      this.lastSchool = undefined;
      return;
    }
    if (!this.watching) {
      this.lastSchool = undefined;
      this.stopStudy();
    }
    this.prompt = action?.label ?? '';
    if (action && this.watching) return this.studyFish(this.watching, action, dt);
    if (press && action && input.consume('talk')) (action.walk ?? action.do)();
  }
  dispose() {
    readingAltar.delete(this.ctx);
    this.putAway();
    this.company.stop();
    this.wind.stop(false);
    this.spring.clear();
    this.stopSurvey();
    for (const off of this.release) off();
  }
}

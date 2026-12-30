// The objective line: gathers the facts the rules need a few times a second and keeps the
// current text for the HUD. Lives in shell/ because it only reads the game; the rules
// themselves are in world/objectives.ts.
import { notesKey } from '@/game/personal-notes';
import { type GameContext, type System, sceneKey } from '@/game/types';
import { CityScene } from '@/systems/city/city-scene';
import type { SceneManager } from '@/systems/scenes/scene-manager';
import { peacefulVillage } from '@/world/state';
import { bearing, objective, unseenSide, villageControl, type ContinentProgress, type Point, type Situation } from '@/world/objectives';
import { XP } from '@/content/progression';
import { TUNING } from '@/content/tuning';
import { groundAt } from '@/world/city/layout';
import { WalkingGuide } from '@/world/nav/walking-guide';
import { intermediate } from '@/systems/guiding-fish';
import { npcBattles } from '@/systems/combat/npc-combat';
import { continentCounts, CONTINENT_GOAL, nextContinent, SIGHT_RADIUS } from '@/world/journey';
import { chosenObjective, StreetGuide, approach, nearestGate, beyondGate } from './journal/guide';
import type { FieldNotes } from './journal/field';
import { INFECTION_RADIUS, inInfectionArea,infectionCount } from '@/world/infection';
import { type Entrance, townDistance } from '@/world/wilderness/generator';
import {
  clearTravellerSights,
  lesson,
  loadInkCaptures,
  loadInkOnboardingDone,
  loadRealmProgress,
  loadTravellerSights,
  recordInkCapture,
  removeInkCapture,
  saveInkOnboardingDone,
  saveTravellerSights,
} from './hints';
import { isDeepWell } from '@/world/wilderness/realm-sites';
import { liberation } from '@/world/city/liberation';
import { travelAltar } from '@/world/city/travel-altar';
import { WildScene } from '@/systems/wilderness/wild-scene';
import { strongholdThreats } from '@/systems/combat/stronghold-threats';
import { freshTrace } from '@/systems/combat/ink-front';

/** How many times each lesson is added to the objective before the player is trusted with it. */
const LESSON_TIMES = 2;
function wonBattle(state:GameContext['state']) {
  return state.growth.fought || state.growth.xp > state.discovered.length * XP.ruinFound;
}
// Death can take every current growth stack away. The cumulative count
// remembers the lesson across a fall, including a fall before the first level.
export function triedInkCombat(state:Pick<GameContext['state'],'infectedAt'>) {
  return infectionCount(state.infectedAt)>0 || (state.infectedAt?.kills ?? 0)>0;
}

export class ObjectiveSystem implements System {
  readonly id = 'objectives';
  /** The line the HUD shows. */
  text = '';
  /** Seconds of play when the objective itself (not its distance) last changed. */
  changedAt = -Infinity;
  private t = 0;
  private last = '';
  /** The lesson to add to the current objective, decided once when it appears. */
  private teach = '';
  private lessonId?: string;
  private firstSteps?: Point;
  private lastScene = '';
  /** What this traveller has stood beside, remembered per world across reloads until they choose. */
  private sights?: { altar: boolean; ink: boolean };
  private sightsKey?: string;

  private readonly streets = new StreetGuide();
  private steps?: WalkingGuide;
  private revision = -1;
  private tracking = false;
  target?: Point;
  corner = false;
  guiding = false;
  get pinned() { return this.field && (this.field.returning || (this.field.focus !== 'auto' && this.field.focus !== 'roam')); }
  private escapeFrom?: CityScene;
  private firstInkVillage = false;
  private notedFirstBattle = false;
  private notedFirstInkKill = false;
  private readonly releases: (() => void)[] = [];

  constructor(
    private readonly ctx: GameContext,
    private readonly scenes: SceneManager,
    readonly field?: FieldNotes,
  ) {
    const worldKey = notesKey(ctx);
    this.firstInkVillage = loadInkOnboardingDone(worldKey) || loadInkCaptures(worldKey).length > 0;
    this.notedFirstBattle = wonBattle(ctx.state);
    this.notedFirstInkKill = triedInkCombat(ctx.state);
    this.releases.push(
      ctx.events.on('player:joinedFaction', ({ faction }) => {
        const scene = scenes.active;
        if (scene instanceof CityScene && villageControl(scene).owner !== faction) this.escapeFrom = scene;
        this.t = 0;
      }),
      ctx.events.on('city:completed', ({ city, owner, outcome }) => {
        const key = notesKey(this.ctx);
        if (owner === 'ink' && outcome === 'victory') {
          this.firstInkVillage = true;
          saveInkOnboardingDone(key);
          recordInkCapture(key, city);
        } else if (owner === 'villager') {
          removeInkCapture(key, city);
        }
        this.t = 0;
      }),
    );
  }

  dispose(): void {
    this.steps?.clear();
    for (const off of this.releases) off();
  }

  update(dt: number): void {
    if (this.escapeFrom && (this.scenes.active !== this.escapeFrom || !this.ctx.combat.alive)) {
      this.escapeFrom = undefined;
      this.t = 0;
    }
    this.t -= dt;
    if (this.t > 0 && this.revision === (this.field?.revision ?? 0) && this.tracking === !!this.ctx.dungeons?.tracking) return;
    this.revision = this.field?.revision ?? 0;
    this.tracking = !!this.ctx.dungeons?.tracking;
    this.t = 0.2;
    const facts = this.situation();
    const standard = objective(facts);
    const o = this.field ? chosenObjective(this.field, facts, standard) : standard;
    const trail = this.ctx.dungeons?.trail;
    if (trail) {
      trail.detour = !!this.field?.returning;
      trail.route = undefined;
    }
    this.target = undefined;
    this.corner = false;
    const calm = !!facts.traveller || (!facts.city?.threat?.count && !facts.city?.liberation && !facts.nearbyWell?.threat.count);
    this.guiding = !!this.pinned && calm && !facts.city?.escaping &&
      (this.field?.returning || !facts.drop?.ink || o.target !== facts.drop);
    const location = sceneKey(this.scenes.active.ref);
    if (o.text !== this.last || location !== this.lastScene) {
      this.last = o.text;
      this.lastScene = location;
      this.changedAt = this.ctx.state.clock;
    }
    // Progress counters can change several times during a single lesson.
    if (o.teach?.id !== this.lessonId) {
      this.lessonId = o.teach?.id;
      const walking=this.lessonId==='traveller-walk';
      this.teach = o.teach && lesson(`goal:${o.teach.id}`, walking?1:LESSON_TIMES) ? o.teach.text : '';
      const p=this.ctx.player.position;
      this.firstSteps=walking&&this.teach?{x:p.x,z:p.z}:undefined;
    }
    if(this.firstSteps){
      const p=this.ctx.player.position;
      if(Math.hypot(p.x-this.firstSteps.x,p.z-this.firstSteps.z)>15){
        this.teach='';
        this.firstSteps=undefined;
      }
    }
    const line = this.teach ? `${o.text}（${this.teach}）` : o.text;
    if (!o.target) {
      this.steps?.clear();
      this.text = line;
      return;
    }
    const { player } = this.ctx;
    const c = this.scenes.active;
    const exit = c instanceof CityScene && (o.onward || o.target === facts.city?.gate)
      ? beyondGate(c.layout, player.position, o.target) : undefined;
    const route = !exit && c instanceof CityScene && !player.flying && calm
      ? this.streets.route(c.layout, player.position, o.target) : undefined;
    this.target = exit ?? route?.target ?? o.target;
    const direct = bearing(player.position, player.yaw, this.target);
    if (calm && typeof c.physics?.query === 'function' && !player.flying && !player.gliding && !player.pilotBoat && player.grounded &&
      (c instanceof CityScene || ((o.compass || this.guiding) && player.waterMode==='dry'))) {
      this.steps ??= new WalkingGuide(npcBattles(this.ctx).paths);
      this.target = this.steps.steer(c.physics, player.position, this.target,
        c instanceof CityScene ? (x,z)=>groundAt(c.layout,x,z) : (x,z)=>c.physics.ground?.(x,z) ?? player.position.y,
        player.walkingRadius ?? TUNING.player.halfWidth, this.ctx.state.clock);
    } else this.steps?.clear();
    const b = bearing(player.position, player.yaw, this.target);
    const end = exit ?? o.target;
    this.corner = this.guiding && intermediate(player.position, this.target, end);
    const metres = (route?.metres ?? direct.metres) +
      (o.onward ? Math.round(Math.hypot(end.x-o.onward.x,end.z-o.onward.z)) : 0);
    if (o.compass && trail) {
      trail.route = {point:this.target, metres, via:o.text};
      this.text = '';
    } else this.text = metres < 4 ? line : `${line}　${b.arrow} ${metres} 米`;
  }

  private situation(): Situation {
    const { state, player, cities } = this.ctx;
    const p = player.position;
    const drop =
      state.drop && this.ctx.combat.alive && !this.ctx.combat.retreat &&
      sceneKey(state.drop.scene) === sceneKey(this.scenes.active.ref)
        ? { x: state.drop.x, z: state.drop.z, ink: state.drop.ink }
        : null;
    const scene = this.scenes.active;
    const sightsKey = notesKey(this.ctx);
    let traveller: { altar: boolean; ink: boolean } | undefined;
    if (state.observing) {
      traveller = this.look(scene, sightsKey);
    } else if (this.sights) {
      this.sights = undefined;
      this.sightsKey = undefined;
      if (!this.field || this.field.sightsArchived()) clearTravellerSights(sightsKey);
    }
    const wanted = traveller && unseenSide(traveller);
    const firstBattle = wonBattle(state);
    const firstVillage =
      state.inventory.glider ||
      state.growth.milestones.some((m) => m.startsWith('city:') && m.endsWith(':restored'));
    const firstInkKill = triedInkCombat(state);
    if (!state.observing && !state.infectedAt && firstBattle && !this.notedFirstBattle) {
      this.notedFirstBattle = true;
      if (!firstVillage)
        this.ctx.events.emit('toast', {
          text: scene instanceof CityScene && villageControl(scene).owner==='ink'
            ? '这座村子的祭坛还沉在池底。修好它，就能拿到纸飞机。'
            : '初试身手完成 · 修好一座村子的祭坛，可解锁纸飞机滑翔',
          seconds: 5,
        });
    }
    if (!state.observing && state.infectedAt && firstInkKill && !this.notedFirstInkKill) {
      this.notedFirstInkKill = true;
      if (!this.firstInkVillage)
        this.ctx.events.emit('toast', {
          text: scene instanceof CityScene && villageControl(scene).owner==='villager'
            ? '脚下有了一点动静。去祭坛看看，街上安静后可以静守接脉。'
            : '初试身手完成 · 去明澜村落，在坛边交手或等守卫散去',
          seconds: 5,
        });
    }
    let nearestMonster: Point | null = null;
    if (!state.observing && !state.infectedAt && !firstBattle && scene instanceof WildScene) {
      let best = 120 * 120;
      for (const m of scene.monsters.group.living()) {
        const d = (m.x - p.x) ** 2 + (m.z - p.z) ** 2;
        if (d < best) {
          best = d;
          nearestMonster = m;
        }
      }
    }
    const realms = loadRealmProgress(sightsKey);
    const clearedAnyRealm = Object.values(realms).some((r) => r.cleared);
    const firstDone = state.infectedAt ? this.firstInkVillage : firstVillage;
    const continent = !state.observing ? this.continentProgress(p.x, p.z, sightsKey) : undefined;
    const trackingRealm = this.ctx.dungeons?.tracking === true;
    const base = {
      faction: state.infectedAt ? 'ink' as const : 'villager' as const,
      traveller,
      continent,
      wellEchoHint: !state.observing && firstDone && !clearedAnyRealm && !trackingRealm,
      onboarding: state.observing
        ? undefined
        : {
            firstBattle,
            firstVillage,
            unspentPoints: state.growth.points > 0,
            nearestMonster,
            firstInkKill,
            firstInkVillage: this.firstInkVillage,
          },
      drop: traveller ? null : drop,
      visitedCity: state.cities.size > 0,
    };
    if (scene instanceof CityScene) {
      const l = scene.layout;
      const altar = travelAltar(l);
      const saved = state.cities.get(l.id)!;
      const control = villageControl(scene);
      const defending = control.owner === base.faction;
      if (defending) this.escapeFrom = undefined;
      const escaping = this.escapeFrom === scene;
      const assault = !defending && base.faction === 'ink';
      const trace = assault && freshTrace(this.ctx, l.id);
      const progress = altar && !defending && !assault ? liberation(l, saved) : undefined;
      const outside =
        !escaping && l.gates.length > 1
          ? this.nextVillage(p.x, p.z, traveller, wanted, base.visitedCity || !firstVillage, l.id)
          : null;
      let nearestGuard: Point | null = null;
      if (progress && !progress.captured) {
        let best = Infinity;
        for (const guard of scene.monsters.group.living(progress.unlocked ? 'altar' : 'stronghold')) {
          const d = (guard.x - p.x) ** 2 + (guard.z - p.z) ** 2;
          if (d < best) {
            nearestGuard = guard;
            best = d;
          }
        }
      }
      return {
        ...base,
        scene: 'city',
        nextCity: null,
        city: {
          altar,
          well: l.square,
          deepWell: isDeepWell(l.seed),
          atCentre: !!altar && assault && inInfectionArea(altar, p),
          contested: !!altar && assault && this.ctx.net?.contestedByPeer?.(altar),
          traceSeconds: trace ? Math.ceil(trace.remaining) : undefined,
          waiting: assault && this.ctx.interactions?.holdKey === 'talk',
          threat: altar && (defending || assault || progress?.captured)
            ? strongholdThreats(this.ctx, scene.physics, altar, !!state.infectedAt, assault ? INFECTION_RADIUS : undefined)
            : undefined,
          name: l.name,
          completed: scene.completed,
          peaceful: scene.peaceful,
          escaping,
          gate: nearestGate(l, p, outside?.entrance),
          nearestGuard,
          liberation: altar && progress ? { altar, ...progress } : undefined,
        },
      };
    }
    const next = this.nextVillage(p.x, p.z, traveller, wanted, base.visitedCity || (!state.observing && !firstVillage));
    // Place names arrive with the city layout. A lighter survey gives the real gates in the meantime.
    const name = next ? (cities.nameOf(next.entrance) ?? (traveller ? '' : '一座村庄')) : '';
    const well = state.infectedAt && scene instanceof WildScene ? scene.nearbyInkWell() : null;
    return {
      ...base,
      scene: 'wild',
      nextCity: next ? { ...approach(this.ctx, next.entrance), name, peaceful: next.peaceful } : null,
      nearbyWell: well ? { ...well, threat: strongholdThreats(this.ctx, scene.physics, well, true) } : undefined,
    };
  }

  private continentProgress(x: number, z: number, worldKey: string): ContinentProgress | undefined {
    const { state, wilderness } = this.ctx;
    const planet = wilderness.planet;
    if (!planet) return undefined;
    const current = planet.region(x, z);
    if (!current) return undefined;
    const counts = continentCounts(state,planet,loadInkCaptures(worldKey));
    return { name: current.name, owned: counts.get(current.name) ?? 0, goal: CONTINENT_GOAL, nextContinent: nextContinent(counts,current.name) };
  }

  private nextVillage(
    x: number,
    z: number,
    traveller: { altar: boolean; ink: boolean } | undefined,
    wanted: 'villager' | 'ink' | null | undefined,
    visitedCity: boolean,
    excludeId?: string,
  ): { entrance: Entrance; peaceful: boolean } | null {
    if (traveller && !wanted) return null;
    const { state, wilderness, cities } = this.ctx;
    let e: Entrance | undefined;
    let best = Infinity;
    let peaceful = false;
    // A traveller is shown further afield: the nearest village of the other side can be a long walk.
    for (const candidate of wilderness.entrancesNear(x, z, wanted ? 3 : 2)) {
      if (candidate.cityId === excludeId) continue;
      const d = townDistance(candidate, x, z);
      if (d >= best) continue;
      const completed = !!state.cities.get(candidate.cityId)?.completed;
      const safe = peacefulVillage(state, candidate.cityId);
      if (wanted) {
        if ((completed || safe) !== (wanted === 'villager')) continue;
      } else if (state.infectedAt ? !completed && !safe : completed || (visitedCity && safe)) continue;
      const layout = cities.byId(candidate.cityId);
      if (layout && !travelAltar(layout)) continue;
      e = candidate;
      peaceful = safe;
      best = d;
    }
    return e ? { entrance: e, peaceful } : null;
  }

  /** Notes what the traveller is standing beside, and returns everything seen so far. */
  private look(scene: SceneManager['active'], key: string): { altar: boolean; ink: boolean } {
    if (!this.sights || this.sightsKey !== key) {
      this.sights = loadTravellerSights(key);
      this.sightsKey = key;
    }
    const beforeAltar = this.sights.altar;
    const beforeInk = this.sights.ink;
    const p = this.ctx.player.position;
    if (this.field) {
      this.sights.altar ||= this.field.book.rubbings.some(r=>r.source==='sun');
      this.sights.ink ||= this.field.book.rubbings.some(r=>r.source!=='sun');
    } else if (scene instanceof CityScene) {
      const altar = travelAltar(scene.layout);
      if (altar && Math.hypot(altar.x - p.x, altar.z - p.z) <= SIGHT_RADIUS) {
        if (villageControl(scene).owner === 'ink') this.sights.ink = true;
        else this.sights.altar = true;
      }
    } else if (scene instanceof WildScene) {
      const well = scene.nearbyInkWell();
      if (well && Math.hypot(well.x - p.x, well.z - p.z) <= SIGHT_RADIUS) this.sights.ink = true;
    }
    if (this.sights.altar !== beforeAltar || this.sights.ink !== beforeInk)
      saveTravellerSights(key, this.sights);
    return this.sights;
  }

}

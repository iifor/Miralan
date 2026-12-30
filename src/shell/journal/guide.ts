import type { GameContext } from '@/game/types';
import { TUNING } from '@/content/tuning';
import { FISH_SPECIES } from '@/content/fish';
import { RUINS } from '@/content/templates';
import { WildScene } from '@/systems/wilderness/wild-scene';
import { objective, villageControl, type Objective, type Point, type Situation } from '@/world/objectives';
import { chartAt } from '@/world/planet/surface';
import { hasGrandGate, isGrandHubCity } from '@/world/planet/continent-gates';
import { type CityLayout } from '@/world/city/layout';
import { travelAltar } from '@/world/city/travel-altar';
import { townGates } from '@/world/city/gates';
import { bridgeEntry } from '@/world/city/bridge';
import { DX, DZ } from '@/world/city/site';
import { cityNav } from '@/world/nav/grids';
import { findPath, type NavGrid } from '@/world/nav/path';
import { type Entrance, RIVER_X, RIVER_LANE, townDistance, WATER_LEVEL } from '@/world/wilderness/generator';
import { distance, gatePoint, gateLabel, type FieldNotes } from './field';

/** Follow a bend in the road, but keep reporting remaining walking distance to the destination.
 * Only rebuild the search after entering a new raster cell. Combat targets stay direct. */
export class StreetGuide {
  private layout?: CityLayout;
  private grid?: NavGrid;
  private key = '';
  private path?: Point[] | null;
  route(l: CityLayout, p: Point, goal: Point) {
    if (this.layout !== l) {
      this.grid = { ...cityNav(l), staticSide: l.n };
      this.layout = l;
      this.key = '';
    }
    const cell = (q: Point) => Math.floor((q.x - l.ox) / l.cell) + ',' + Math.floor((q.z - l.oz) / l.cell);
    const k = cell(p) + '/' + cell(goal);
    if (k !== this.key) {
      this.key = k;
      this.path = findPath(this.grid!, p, goal, 1800);
    }
    const path = this.path;
    if (!path || path.length < 2 || distance(p, goal) < 5) return;
    const i = distance(p, path[0]!) < 2.4 ? 1 : 0;
    let metres = distance(p, path[i]!);
    for (let j = i + 1; j < path.length; j++) metres += distance(path[j - 1]!, path[j]!);
    return { target: path[i]!, metres: Math.round(metres), turn: i < path.length - 1 };
  }
}

export function nearestGate(l: CityLayout, p: Point, goal?: Point) {
  let cost = Infinity,
    gate = 0;
  for (let i = 0; i < l.gates.length; i++) {
    const q = gatePoint(l, i);
    const d = distance(q, p) + (goal ? distance(q, goal) : 0);
    if (d < cost) {
      cost = d;
      gate = i;
    }
  }
  return gatePoint(l, gate);
}

/** Gate cells end just inside the wall. After lining up with the opening,
 * keep pointing out through it, past both sides of the scene hysteresis.
 * Jobs that actually end at the gate (hanging a light) keep their own goal. */
export function beyondGate(l: CityLayout, p: Point, q: Point): Point | undefined {
  if (distance(p, q) > 6) return;
  const g = l.gates.find((_, i) => distance(q, gatePoint(l, i)) < 0.1);
  if (!g) return;
  const out = l.cell * 0.5 + 5;
  return { x: q.x - DX[g.dir]! * out, z: q.z - DZ[g.dir]! * out };
}

// An entrance can be far beyond the streaming radius. Resolve just the gates, once.
const gates = new WeakMap<Entrance, ReturnType<typeof townGates>>();
export function approach(ctx: GameContext, e: Entrance): Point {
  const l = ctx.cities.byId(e.cityId);
  if (l) {
    const p = ctx.player.position;
    const q = nearestGate(l, p);
    const index = l.gates.findIndex((_, i) => distance(q, gatePoint(l, i)) < 0.1);
    return index >= 0 ? (bridgeEntry(l, index, ctx.wilderness.heightAt, p) ?? q) : q;
  }
  let known = gates.get(e);
  if (!known) {
    known = townGates(e, ctx.wilderness);
    gates.set(e, known);
  }
  const p = ctx.player.position;
  return (
    known.reduce<Point | undefined>(
      (best, g) => (!best || distance(p, g) < distance(p, best) ? g : best),
      undefined,
    ) ?? e
  );
}

/** Exit gates belong to the current layout. Never steer toward a coordinate in
 * another map chart or through a wall just because the final goal is there. */
function leave(f: FieldNotes, text: string, dest: Point | null): Objective {
  const l = f.city?.layout;
  const p = f.ctx.player.position;
  if (dest && f.ctx.wilderness.planet && chartAt(p.x, p.z) !== chartAt(dest.x, dest.z))
    return { text: '线索在另一洲 · 可从大城的传送阵回去', target: null };
  if (l && dest) {
    const gate = nearestGate(l, p, dest);
    const index = l.gates.findIndex((_, i) => distance(gate, gatePoint(l, i)) < 0.1);
    return { text: '出' + gateLabel(l, index) + (text ? ' · ' + text : ''), target: gate, onward: dest };
  }
  return { text, target: dest };
}

function toward(f: FieldNotes, kind: 'well' | 'sun' | 'dark' | 'hub' | 'voice', action: string): Objective {
  const { player, cities, wilderness } = f.ctx,
    p = player.position;
  const c = f.city,
    l = c?.layout;
  const fits = (e: Entrance) => {
    if (kind === 'hub' && !hasGrandGate(wilderness, e.cityId, e.chunks)) return false;
    const bright = cities.progress(e.cityId) === 1;
    if (kind === 'sun' || kind === 'dark') {
      if ((kind === 'sun') !== bright) return false;
    } else if (kind !== 'well' || (f.who !== 'traveller' && e.cityId !== l?.id)) {
      if (bright === (f.who === 'ink')) return false;
    }
    const layout = cities.byId(e.cityId);
    return kind === 'well' || (kind === 'voice' && bright) || !layout || !!travelAltar(layout);
  };
  if (c && l && fits(c.entrance)) {
    if (kind === 'well') return { text: action, target: l.square };
    if (kind === 'voice' && f.who !== 'ink')
      return {
        text: f.night ? '天亮后，找位闲下来的村民说说话' : '靠近村民按 T 搭话',
        target: c.listener(25)?.at ?? l.square,
      };
    return { text: action, target: travelAltar(l) ?? l.square };
  }
  let best: Entrance | undefined,
    score = Infinity;
  for (const e of wilderness.entrancesNear(p.x, p.z, kind === 'hub' ? 4 : 3)) {
    if (e.cityId === l?.id) continue;
    const d = townDistance(e, p.x, p.z);
    if (d >= score || !fits(e)) continue;
    best = e;
    score = d;
  }
  if (!best)
    return {
      text: kind === 'hub' ? '沿路找一座有跨洲传送阵的大城' : action + ' · 附近未见，换个方向走走',
      target: null,
    };
  const name = cities.nameOf(best) ?? '前面的村子';
  const find = {
    sun: '看祭坛',
    dark: '探墨池',
    well: '找井',
    voice: f.who === 'ink' ? '听墨池' : '访人家',
    hub: '找传送阵',
  }[kind];
  return leave(f, '沿路去' + name + ' · ' + find, approach(f.ctx, best));
}

/** Give the player two different real targets. A main hub can be chosen
 * before any suggested milestone. Neither list discloses places to a traveller. */
export function frontChoices(f: FieldNotes) {
  if (f.who === 'traveller') return [];
  const { cities, player, wilderness } = f.ctx,
    p = player.position;
  const home = f.city?.layout;
  const candidates = wilderness
    .entrancesNear(p.x, p.z, 4)
    .filter((e) => !wilderness.planet || chartAt(e.x, e.z) === chartAt(p.x, p.z))
    .filter((e) => {
      const l = cities.byId(e.cityId);
      return !l || !!travelAltar(l);
    })
    .sort((a, b) => townDistance(a, p.x, p.z) - townDistance(b, p.x, p.z));
  const friend = (e: Entrance) => (cities.progress(e.cityId) === 1) === (f.who === 'villager');
  const contests = candidates.filter((e) => !friend(e));
  const pinned = f.book.crossing;
  const pinnedGate = pinned?.aim === 'gate' && pinned.as === f.who && cities.entranceOf(pinned.city);
  const hub = (e: Entrance) => friend(e) && hasGrandGate(wilderness, e.cityId, e.chunks);
  const gate =
    pinnedGate && hub(pinnedGate) && chartAt(pinnedGate.x, pinnedGate.z) === chartAt(p.x, p.z)
      ? pinnedGate
      : candidates.find(hub);
  const where = (e: Entrance, aim: 'contest' | 'gate') => {
    const dx = e.x - p.x,
      dz = e.z - p.z;
    const rose = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    const direction = rose[(Math.round((Math.atan2(dx, -dz) * 4) / Math.PI) + 8) % 8]!;
    const large = hasGrandGate(wilderness, e.cityId, e.chunks);
    const name = cities.nameOf(e) ?? direction + '边的' + (large ? '大城' : '村镇');
    const near = e.cityId === home?.id;
    const gap = Math.round(townDistance(e, p.x, p.z));
    const distance = near ? '此地' : direction + ' · ' + (gap < 1 ? '村界旁' : '约 ' + gap + ' 米');
    return { city: e.cityId, name, aim, large, distance };
  };
  // Keep a pinned target in view on the walk even if a nearer one appears.
  const aim = pinned?.aim === 'contest' && pinned.as === f.who && cities.entranceOf(pinned.city);
  const first =
    aim && !friend(aim) && (!wilderness.planet || chartAt(aim.x, aim.z) === chartAt(p.x, p.z))
      ? aim
      : contests[0];
  const alternatives = contests.filter((e) => e.cityId !== first?.cityId);
  const other =
    alternatives.find((e) => isGrandHubCity(e.chunks) !== isGrandHubCity(first!.chunks)) ?? alternatives[0];
  const choices = [first, other].flatMap((e) => (e ? [where(e, 'contest')] : []));
  if (gate && wilderness.planet) choices.push(where(gate, 'gate'));
  return choices;
}

function toFront(f: FieldNotes, s: Situation): Objective | undefined {
  const pin = f.book.crossing;
  if (!pin || pin.as !== f.who) return;
  const { ctx, city } = f;
  const e = ctx.cities.entranceOf(pin.city);
  if (!e) return;
  const friend = (ctx.cities.progress(e.cityId) === 1) === (f.who === 'villager');
  const crossing = pin.aim === 'gate';
  const name = ctx.cities.nameOf(e) ?? (crossing ? '传送阵' : '选定的村子');
  if (pin.aim === 'visit') {
    const report = [...f.book.entries].reverse().find((row) => row.city === pin.city);
    if (!report) return;
    const title = friend ? '回' + report.village + '看看' : report.village + ' · 如今由敌方驻守';
    if (city?.layout.id === e.cityId) {
      const at = travelAltar(city.layout);
      return at
        ? { text: friend ? '走近后按 T 对照旧记' : '小心守卫 · 靠近后按 T 对照旧记', target: at }
        : undefined;
    }
    return leave(f, title, approach(ctx, e));
  }
  if (!crossing && friend)
    return { text: name + (pin.as === 'ink' ? '已有回应' : '已安稳') + ' · L 另选去处', target: null };
  if (crossing && !friend) return { text: name + '传送阵暂不可用 · L 看看别处', target: null };
  if (city?.layout.id === e.cityId) {
    if (crossing) return { text: '在传送阵长按 E 选择落脚点', target: travelAltar(city.layout) };
    return objective({ ...s, wellEchoHint: false });
  }
  return leave(
    f,
    '去' + name + (crossing ? ' · 找跨洲传送阵' : pin.as === 'ink' ? ' · 让墨脉相连' : ' · 修复祭坛'),
    approach(ctx, e),
  );
}

function fishGuide(f: FieldNotes): Objective {
  const { scenes, wilderness, player } = f.ctx;
  const scene = scenes.active,
    p = player.position;
  const known = f.book.fishAim === 'new' ? f.book.fish : undefined;
  if (scene instanceof WildScene) {
    if (f.watching && (!known || !known.includes(f.watching.key))) return { text: '', target: null };
    const school = scene.shoal(160, false, known);
    if (school) {
      if (school.alarm) return { text: '鱼群受惊了 · 往后退十来步', target: null };
      if (distance(p, school) < 22) return { text: '面朝鱼群，隔十来步停下看一会儿', target: school };
      return { text: known ? '没画过的鱼影 · 隔十来步停下' : '水面有波纹 · 别惊动鱼群', target: school };
    }
  }
  if (known) {
    const missing = FISH_SPECIES.filter((s) => !known.includes(s.key));
    if (missing.length && missing.every((s) => s.weights.sea > 0))
      return { text: '去河口或海边，看看随潮来的鱼', target: null };
    if (scene instanceof WildScene && scene.shoal(160, false)) {
      const hint = missing.some((s) => s.key === 'koi') ? '村外的池塘' : '天凉的急流';
      return {
        text: missing.some((s) => s.key === 'koi' || s.key === 'trout')
          ? '这一带的鱼画过了 · 换到' + hint + '试试'
          : '这片水里的鱼画过了 · 换一处水湾试试',
        target: null,
      };
    }
  }
  const lane = Math.round((p.x - TUNING.world.chunkSize / 2 - RIVER_X) / RIVER_LANE);
  const z = Math.round(p.z / 128) * 128;
  const river = wilderness.riverAt(lane, z);
  const dest = { x: river.x, z };
  return distance(p, dest) > 30 && wilderness.heightAt(dest.x, z) < WATER_LEVEL
    ? leave(f, '去水边找成群的鱼', dest)
    : { text: '沿水岸走走 · 留意水面成串的细波', target: null };
}

function stoneGuide(f: FieldNotes): Objective {
  const aim = f.book.stoneAim;
  if (aim && aim !== 'new' && f.stone?.id !== aim) {
    const chosen = f.site(aim);
    if (chosen) {
      const scene = f.ctx.scenes.active;
      const slab = scene instanceof WildScene && scene.rubbing();
      return leave(
        f,
        '回到' + RUINS[chosen.template]!.name + '看石纹',
        slab && slab.ruin.id === aim ? slab : chosen,
      );
    }
  }
  const site = f.lingering;
  if (site) {
    const light = f.book.stones.find((r) => r.id === site.id)?.light;
    const text =
      light === 'both'
        ? '日夜两张拓片已经合上 · L 翻手记'
        : f.waiting
          ? (f.night ? '等天亮再拓一次' : '等日落再拓一次') + ' · L 看拓片'
          : '停在石间，按 T 拓下石纹';
    return { text, target: null };
  }
  const scene = f.ctx.scenes.active;
  if (scene instanceof WildScene) {
    const slab = scene.rubbing();
    if (
      aim !== 'new' &&
      slab &&
      f.ctx.state.discovered.includes(slab.ruin.id) &&
      !f.book.stones.some((mark) => mark.id === slab.ruin.id) &&
      distance(slab, f.ctx.player.position) < 12
    )
      return { text: '石间有一块青灰色石板', target: slab };
  }
  const other = f.night ? 'sun' : 'moon';
  const b = f.book;
  const last = [...b.stones].reverse().find((r) => r.light === other);
  const waiting = last && f.site(last.id);
  if (aim !== 'new' && waiting && distance(f.ctx.player.position, waiting) < 4000)
    return leave(f, '重访' + RUINS[waiting.template]!.name + ' · 再拓一次', waiting);
  if (f.canDrift) {
    if (f.ruin) return leave(f, '顺水灯去看一处旧址', f.ruin);
    return { text: f.surveying ? '灯芯向水里沉去…' : '水灯没有动静 · 再往远处走走', target: null };
  }
  const id = f.ctx.state.discovered.at(-1);
  const known = id && f.site(id);
  if (known) return leave(f, '回到' + RUINS[known.template]!.name + '看石纹', known);
  return { text: '留意野外的石圈、断墙与旧桥', target: null };
}

function followSpring(f: FieldNotes): Objective {
  const walk = f.spring,
    well = walk.target;
  if (!well)
    return {
      text: walk.searching
        ? '听风里有没有水声…'
        : f.book.stream?.well
          ? '那口泉已经很远 · L 另寻一处'
          : f.book.stream?.avoid
            ? '没听见别的水声 · 走远些再找'
            : f.book.stream?.city
              ? '村边没有涌动的泉 · L 去远处找找'
              : '附近没有动静 · 走远些再找',
      target: null,
    };
  const d = distance(well, f.ctx.player.position);
  const kind = walk.reading,
    ink = f.who === 'ink',
    visitor = f.who === 'traveller';
  const newNote = kind !== walk.record?.reading;
  if (f.city || d > 29) {
    const aim = kind === 'held' ? '去有人驻守的泉边' : kind === 'seeping' ? '去找泉边的墨痕' : '重访旧泉';
    return leave(f, aim, well);
  }
  if (walk.entered) return { text: '退到岸边，可以留下泉记', target: null };
  const target = springBank(f.ctx.player.position, well);
  const needsFish = !f.book.rubbings.some((r) => r.source !== 'sun');
  if (kind === 'held' && ink)
    return { text: '还有 ' + walk.count + ' 人守泉 · 可以等候，也可以出手', target };
  if (kind === 'seeping' && !visitor && !ink) {
    const n = walk.count;
    if (n) return { text: '守泉的墨怪还剩 ' + n + ' 只 · 也可只在岸边按 T', target };
    return { text: '留在岸上按 E 净化，也可只记一笔', target };
  }
  if (kind === 'seeping' && needsFish) return { text: '泉边露出半截石鱼 · 靠近按 T', target };
  if (!newNote)
    return {
      text: kind === 'clear' ? '这口泉已清 · L 看泉记' : '泉水已经记下了 · L 再挑一条路',
      target: null,
    };
  return {
    text:
      kind === 'dry'
        ? '泉眼已经干了 · 岸边按 T'
        : kind === 'clear'
          ? '水清了 · 岸边按 T'
          : '在岸上站稳，按 T 留下泉记',
    target,
  };
}

/** A waypoint in the middle of the water invites an unintended pledge. */
export function springBank(p: Point, well: Point): Point | null {
  const d = distance(p, well);
  const shore = TUNING.combat.wells.reach - 0.85;
  return d <= shore + 0.35
    ? null
    : { x: well.x + ((p.x - well.x) * shore) / d, z: well.z + ((p.z - well.z) * shore) / d };
}
export function chosenObjective(f: FieldNotes, s: Situation, fallback: Objective): Objective {
  const { book: b, focus } = f;
  if (f.wind?.flight) return { text: f.wind.heading, target: null };
  const c = s.city;
  const flag = f.returning && f.lostInk;
  if (flag && !f.company?.active && !f.ctx.dungeons?.active) {
    const text = `循红旗找回 ${flag.ink} 墨`;
    if (s.drop) return { text, target: s.drop };
    if (flag.scene.kind === 'wild') return leave(f, text, flag);
    const e = f.ctx.cities.entranceOf(flag.scene.id);
    if (e) {
      const name = f.ctx.cities.nameOf(e);
      const gate = name ? name + (name.endsWith('城') ? '门' : '口') : '村门';
      return leave(f, `循红旗 · 先到${gate}`, approach(f.ctx, e));
    }
    return { text: '找不到回村的路 · L 可收起红旗', target: null };
  }
  // A real threat or a dropped purse can interrupt a walk without erasing the player's pin.
  if (
    (s.drop?.ink &&
      !f.ctx.dungeons?.trail.destination &&
      (focus === 'auto' || distance(f.ctx.player.position, s.drop) < 24)) ||
    c?.escaping ||
    (c?.threat?.count && !s.traveller && villageControl(c).owner === s.faction) ||
    s.nearbyWell?.threat.count
  )
    return fallback;
  if (f.company?.active || f.aiming || f.studying) return { text: '', target: null };
  const echo = f.ctx.dungeons?.trail?.destination;
  if (echo) {
    const player = f.ctx.player;
    if (!f.city || player.flying || player.gliding) return { text: '', target: echo, compass: true };
    return { ...leave(f, '', echo), compass: true };
  }
  if (focus === 'roam' || (focus === 'auto' && f.watching)) return { text: '', target: null };
  const ferry = f.ctx.scenes.ferry;
  if (ferry && (focus === 'auto' || (focus === 'front' && !b.crossing))) {
    return {
      text:
        ferry.name +
        '外 · ' +
        (distance(ferry.pos, f.ctx.player.position) > 4 ? '走近渡灯可换乘' : '可在灯边歇脚，或往城里走'),
      target: null,
    };
  }
  if (focus === 'spring') return followSpring(f);
  if (focus === 'friend') {
    const w = f.company.visiting;
    if (!w) return fallback;
    if (f.city?.layout.id !== w.city) {
      const town = f.ctx.cities.entranceOf(w.city);
      return leave(f, '回' + w.village + '看望' + w.name, town ? approach(f.ctx, town) : null);
    }
    const home = f.company.address(w);
    if (!home) return { text: '没寻到' + w.name + '的住处 · L 看同路人', target: null };
    if (f.company.atDoor(w))
      return {
        text: w.gift ? '到了' + w.name + '家门前 · L 收起路线' : '留件小物，或接着走 · L 看同路人',
        target: null,
      };
    return { text: '去' + w.name + '家门前看看', target: home };
  }
  if (f.justRestored && !b.crossing && (focus === 'auto' || focus === 'front')) {
    const moment = f.who === 'ink' ? '听听墨池的动静' : f.night ? '看看谁家先点灯' : '看看谁先回家';
    return { text: moment + ' · L 翻看村庄旧记', target: null };
  }
  if (
    (focus === 'tide' || (focus === 'auto' && s.traveller)) &&
    !b.rubbings.some((r) => r.source !== 'sun')
  ) {
    const scene = f.ctx.scenes.active;
    const spring = scene instanceof WildScene && scene.nearbyInkWell();
    if (spring)
      return { text: '泉边露出半截石鱼 · 站到岸上按 T', target: springBank(f.ctx.player.position, spring) };
    if (focus === 'tide' && c?.altar && villageControl(c).owner === 'ink')
      return { text: '墨池底下有一条鱼', target: c.altar };
  }
  if (focus === 'fish') return fishGuide(f);
  if (focus === 'stone') return stoneGuide(f);
  if (focus === 'echo') {
    if (f.well) return { text: '', target: null };
    return toward(f, 'well', c?.deepWell ? '井边按 E 入境，按 F 听井' : '到村井边听回声');
  }
  if (focus === 'light') {
    const e = b.errand;
    if (!e) return toward(f, 'voice', f.who === 'ink' ? '在墨池边按 T 听回应' : '找一位闲下来的村民');
    if (b.letter && !b.letter.to) {
      const visitor = f.city;
      const ink = f.who === 'ink';
      if (visitor && visitor.layout.id !== e.city) {
        if (f.recipient) return { text: '把信交给这里的井水，或再走走', target: null };
        const pool = ink && !visitor.completed && !visitor.peaceful && travelAltar(visitor.layout);
        const person = !ink && visitor.listener(26);
        if (!person && !ink && !f.ctx.net && f.night && (visitor.completed || visitor.peaceful))
          return {
            text: '夜里少有人来 · 可以在井边等天亮',
            target: visitor.layout.square,
          };
        if (person) return { text: '问问' + person.name + ' · 按 T 捎信', target: person.at };
        if (pool) return { text: '墨池有了动静，也可把信托给井水', target: pool };
        return { text: '去村井边捎信，或等路人经过', target: visitor.layout.square };
      }
      const { player, wilderness } = f.ctx,
        p = player.position;
      const options = wilderness
        .entrancesNear(p.x, p.z, 3)
        .filter(
          (t) => t.cityId !== e.city && (!wilderness.planet || chartAt(t.x, t.z) === chartAt(p.x, p.z)),
        );
      let another: Entrance | undefined,
        best = Infinity;
      for (const t of options) {
        const metres = townDistance(t, p.x, p.z);
        if (metres >= best) continue;
        const score = metres + ((f.ctx.cities.progress(t.cityId) === 1) === ink ? 450 : 0);
        if (score < best) {
          best = score;
          another = t;
        }
      }
      return leave(f, '把信捎到另一座村子 · 也可以自己选', another ? approach(f.ctx, another) : null);
    }
    if (b.letter?.viaWell && f.letterPassage && f.city) {
      return f.well
        ? { text: '', target: null }
        : { text: '去井边 · 循水路回' + e.village, target: f.city.layout.square };
    }
    const l = f.errandTown;
    if (
      !l ||
      (!f.city &&
        (distance(f.ctx.player.position, l.square) > 800 ||
          !(e.toward === 'gate' || (e.reply && typeof e.at === 'number'))))
    ) {
      const town = f.ctx.cities.entranceOf(e.city);
      return leave(
        f,
        '回' + e.village + (e.reply ? '看看灯' : e.at === undefined ? '挂灯' : '捎话'),
        town ? approach(f.ctx, town) : null,
      );
    }
    if (e.at === undefined) {
      const p = f.ctx.player.position,
        g = nearestGate(l, p);
      if (e.toward === 'gate') return { text: '去村门挂灯 · 靠近任一村门按 T', target: g };
      if (e.toward === 'well') return { text: '去井边挂灯 · 靠近井沿按 T', target: l.square };
      return {
        text: '把灯挂在村门或井边 · 靠近后按 T',
        target: distance(p, g) < distance(p, l.square) ? g : l.square,
      };
    }
    if (e.reply) {
      if (f.byLetter) return { text: '', target: null };
      return {
        text: b.letter?.to && !b.letter.opened ? '回到灯下拆信' : '去看看那盏旧灯',
        target: e.at === 'well' ? l.square : gatePoint(l, e.at),
      };
    }
    if (e.toward !== 'well' && f.city) {
      const c = f.city;
      if (f.who === 'ink' && !c.completed && !c.peaceful && travelAltar(l))
        return { text: '向墨池捎话，或在井边留言', target: travelAltar(l) };
      if (f.who !== 'ink' && (c.completed || c.peaceful)) {
        const someone = c.listener(45, e);
        if (someone) return { text: '去和' + e.name + '说句话', target: someone.at };
        const home = e.toward === 'voice' && c.doorstep(e);
        if (home && distance(f.ctx.player.position, home) > 6)
          return { text: '去' + e.name + '家门口看看，也可请邻里转告', target: home };
        const neighbour = c.listener(32);
        if (neighbour)
          return {
            text: '请' + f.speaker({ ...neighbour, city: l.id, village: l.name }) + '帮忙捎句话',
            target: neighbour.at,
          };
      }
    }
    return {
      text: e.toward === 'well' ? '在井边按 T 留言' : '暂时没人应声 · 也可在井边按 T 留言',
      target: l.square,
    };
  }
  if (focus === 'tide') {
    if (!b.rubbings.some((r) => r.source === 'sun')) return toward(f, 'sun', '近看祭坛上的白鱼');
    if (b.rubbings.length < 2) return toward(f, 'dark', '去墨池看看，也可留意野外的墨泉');
    if (f.well) return { text: '', target: null };
    return toward(f, 'well', b.solved ? '井边按 T 照看井灯' : '到村井边按 T 比对鱼纹');
  }
  if (focus === 'front') {
    const next = toFront(f, s);
    if (next) return next;
  }
  const cont = s.continent;
  if (
    !s.traveller &&
    cont &&
    cont.owned >= cont.goal &&
    !c?.liberation &&
    !c?.threat?.count &&
    (!c || villageControl(c).owner === s.faction) &&
    !(s.wellEchoHint && c?.well && focus === 'auto')
  ) {
    if (!cont.nextContinent) return { text: '四洲的潮线暂稳 · 随意走走吧', target: null };
    return toward(f, 'hub', cont.name + '已稳 · 从大城传送阵去' + cont.nextContinent);
  }
  return fallback;
}

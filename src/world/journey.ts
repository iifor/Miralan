// Personal field notes. These are observations, never a source of inventory, XP or ownership.
// Save stable site ids and re-resolve their position/control against the live world on use.
import { FISH_SPECIES, type FishKind } from '@/content/fish';
import { RUINS } from '@/content/templates';
import { TUNING } from '@/content/tuning';
import type { Identity } from './wording';
import type { WorldState } from './state';
import { CONTINENTS } from './planet/geography';
import type { Wilderness } from './wilderness/generator';
import { ruinInCell, type Ruin } from './wilderness/ruins';
import type { Point } from './objectives';
import { knownRibbon, readWinds, type WindBook } from './wind-line';
import { canMake, COMPANION_LIMIT, ROADS, type Companion } from './company';

export type Thread = 'tide' | 'light' | 'fish' | 'stone' | 'echo' | 'front' | 'spring' | 'friend';
export type Focus = 'auto' | 'roam' | Thread;
export type Lamp = 'home' | 'drift';
export type Sight = 'sun' | 'pool' | 'spring';
export type Rubbing = { source: Sight; place: string };
export type Witness = { id: string; face: number; name: string; city: string; village: string };
export type FrontAim = 'gate' | 'contest' | 'visit';
export type SpringReading = 'seeping' | 'dry' | 'clear' | 'held';
export type SpringRecord = {
  well: string;
  seed: number;
  reading: SpringReading;
  night: boolean;
  season: number;
  place: string;
  first?: SpringReading;
};
type Side = Exclude<Identity, 'traveller'>;
export function villageReport(book: Journal, city: string) {
  for (let i = book.entries.length - 1; i >= 0; i--)
    if (book.entries[i]!.city === city) return book.entries[i];
}
export type FieldReport = {
  city: string;
  village: string;
  owner: Side;
  outcome: 'observed' | 'victory' | 'loss';
  vigil?: true;
  listened?: true;
  season?: number;
  night?: boolean;
  departed?: true;
  after?: { owner: Side; night: boolean; season: number; revisited?: true };
};
/** No address is assigned in advance. A delivered note remembers the person
 * who took it (or the body of water), even after that village changes hands. */
export type Letter = {
  fish?: FishKind;
  /** A later sketch cannot gild an impression already in an envelope. */
  gold?: true;
  stone?: string;
  /** The piece tied to the envelope, independent of later wardrobe changes. */
  tie?: number;
  to?: Witness & { night: boolean; season: number };
  viaWell?: boolean;
  opened?: boolean;
  paired?: boolean;
};
export type Watermark = {
  realm: number;
  city: string;
  village: string;
  season: number;
  night: boolean;
  who: Identity;
};
export type Errand = Witness & {
  joint?: true;
  // Gate index, or the well. A gate number of zero is a real choice.
  at?: number | 'well';
  door?: string;
  toward?: 'gate' | 'well' | 'voice';
  reply?: 'witness' | 'neighbour' | 'water';
  answeredBy?: string;
};
export interface Journal extends WindBook {
  focus: Focus;
  /** A detour, not a new pin. Only meaningful for the exact bag in the current save. */
  redFlag?: string;
  rubbings: Rubbing[];
  well?: string;
  solved: boolean;
  lamp?: { mode: Lamp; city: string; village: string };
  errand?: Errand;
  invitedBy?: Witness;
  letter?: Letter;
  friends?: Companion[];
  visiting?: number;
  fish: FishKind[];
  fishAim?: 'new';
  /** First time this fish was drawn by the floating lantern. */
  glints?: { fish: FishKind; place: string; season: number; night: boolean }[];
  paper?: FishKind;
  crossing?: { city: string; aim: FrontAim; as: Side };
  entries: FieldReport[];
  springs: SpringRecord[];
  stream?: { city?: string; well?: string; avoid?: string; as: Identity };
  marks: Watermark[];
  /** First impressions in the order they were made. Only needed once
   * somebody moves a mark. These are memories, never travel targets. */
  firstMarks?: Watermark[];
  // A pair of day/night impressions must come from the SAME ruin.
  stones: { id: string; light: 'sun' | 'moon' | 'both' }[];
  stoneAim?: string;
  realms: number[];
  /** Things seen in person. Never award relics or an altar for observing them. */
  sights?: number[];
}
export const SIGHT_RADIUS = 12;
export const WELL_REACH = 4.2;
export const CONTINENT_GOAL = 3;
export const THREADS: readonly Thread[] = [
  'tide',
  'light',
  'fish',
  'stone',
  'echo',
  'front',
  'spring',
  'friend',
];
const SPRING = /^w-?\d{1,6}_-?\d{1,6}$/;
const springState = (x: unknown): x is SpringReading =>
  x === 'held' || x === 'clear' || x === 'dry' || x === 'seeping';
const CITY = /^c-?\d{1,6}_-?\d{1,6}$/;
const RUIN = /^r-?\d{1,6}_-?\d{1,6}$/;
function record(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}
function short(v: unknown): string {
  return typeof v === 'string' ? v.trim().slice(0, 48) : '';
}
function items(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function readMark(raw: unknown): Watermark | undefined {
  const { realm, city, village, season, night, who } = record(raw);
  if (
    (realm === 0 || realm === 1 || realm === 2) &&
    CITY.test(short(city)) &&
    short(village) &&
    (season === 0 || season === 1 || season === 2 || season === 3) &&
    typeof night === 'boolean' &&
    (who === 'traveller' || who === 'villager' || who === 'ink')
  )
    return { realm, city: short(city), village: short(village), season, night, who };
}

export function readJournal(raw?: unknown): Journal {
  const r = record(raw);
  const focus = [...THREADS, 'auto', 'roam'].find((f) => f === r.focus) as Focus | undefined;
  const book: Journal = {
    focus: focus ?? 'auto',
    ...(typeof r.redFlag === 'string' && r.redFlag.length <= 128 && { redFlag: r.redFlag }),
    rubbings: [],
    solved: false,
    fish: [],
    stones: [],
    realms: [],
    entries: [],
    marks: [],
    springs: [],
    ...readWinds(r.winds, r.ribbon),
  };
  const stream = record(r.stream);
  if (focus === 'spring' && (stream.as === 'traveller' || stream.as === 'ink' || stream.as === 'villager')) {
    book.stream = { as: stream.as };
    if (CITY.test(short(stream.city))) book.stream.city = short(stream.city);
    if (SPRING.test(short(stream.well))) book.stream.well = short(stream.well);
    else if (SPRING.test(short(stream.avoid))) book.stream.avoid = short(stream.avoid);
  }
  for (const raw of items(r.springs).slice(-5)) {
    const { well, seed, reading, first, place, night, season } = record(raw);
    if (
      !SPRING.test(short(well)) ||
      !short(place) ||
      !springState(reading) ||
      !Number.isSafeInteger(seed) ||
      Math.abs(Number(seed)) > 0xffffffff ||
      !Number.isInteger(season) ||
      Number(season) < 0 ||
      Number(season) > 3 ||
      typeof night !== 'boolean'
    )
      continue;
    const saved = {
      well: short(well),
      seed: Number(seed),
      reading,
      place: short(place),
      season: Number(season),
      night,
    };
    book.springs.push(springState(first) ? { ...saved, first } : saved);
  }
  const { city, aim, as } = record(r.crossing);
  if (
    book.focus === 'front' &&
    CITY.test(short(city)) &&
    (aim === 'gate' || aim === 'contest' || aim === 'visit') &&
    (as === 'ink' || as === 'villager')
  )
    book.crossing = { city: short(city), aim, as };
  for (const item of items(r.entries).slice(-6)) {
    const { city, village, owner, outcome, season, night, after, vigil, listened } = record(item);
    if (
      CITY.test(short(city)) &&
      short(village) &&
      (owner === 'ink' || owner === 'villager') &&
      (outcome === 'victory' || outcome === 'loss' || outcome === 'observed')
    ) {
      const entry: FieldReport = { city: short(city), village: short(village), owner, outcome };
      if (owner === 'ink' && outcome === 'victory') {
        if (vigil === true) entry.vigil = true;
        if (listened === true) entry.listened = true;
      }
      if (record(item).departed === true) entry.departed = true;
      if (
        Number.isInteger(season) &&
        Number(season) >= 0 &&
        Number(season) < 4 &&
        typeof night === 'boolean'
      ) {
        entry.season = Number(season);
        entry.night = night;
      }
      const seen = record(after);
      if (
        (seen.owner === 'ink' || seen.owner === 'villager') &&
        typeof seen.night === 'boolean' &&
        Number.isInteger(seen.season) &&
        Number(seen.season) >= 0 &&
        Number(seen.season) < 4
      )
        entry.after = {
          owner: seen.owner,
          night: seen.night,
          season: Number(seen.season),
          ...(seen.revisited === true && entry.departed ? { revisited: true as const } : {}),
        };
      book.entries.push(entry);
    }
  }
  if (aim === 'visit' && !book.entries.some((item) => item.city === city)) book.crossing = undefined;
  for (const entry of items(r.rubbings)) {
    const { source, place } = record(entry);
    if (source === 'sun' || source === 'spring' || source === 'pool') witnessTide(book, source, short(place));
  }
  book.well = short(r.well) || undefined;
  book.solved = r.solved === true && book.rubbings.length === 2;
  const lamp = record(r.lamp);
  if (
    book.solved &&
    (lamp.mode === 'home' || lamp.mode === 'drift') &&
    CITY.test(short(lamp.city)) &&
    short(lamp.village)
  )
    book.lamp = { mode: lamp.mode, city: short(lamp.city), village: short(lamp.village) };
  const e = record(r.errand);
  if (
    short(e.id) &&
    short(e.name) &&
    short(e.village) &&
    CITY.test(short(e.city)) &&
    Number.isSafeInteger(e.face)
  ) {
    const job: Errand = {
      id: short(e.id),
      face: Number(e.face),
      name: short(e.name),
      city: short(e.city),
      village: short(e.village),
    };
    if (e.joint === true && job.id !== 'pool') job.joint = true;
    if (e.at === 'well' || (typeof e.at === 'number' && Number.isInteger(e.at) && e.at >= 0 && e.at < 4)) {
      job.at = e.at;
      if (typeof e.at === 'number' && typeof e.door === 'string' && /^[东西南北]门$/.test(e.door))
        job.door = e.door;
      if (e.reply === 'witness' || e.reply === 'neighbour' || e.reply === 'water') job.reply = e.reply;
      if (job.reply === 'neighbour' && short(e.answeredBy)) job.answeredBy = short(e.answeredBy);
    }
    if (
      !job.reply &&
      (e.toward === 'well' ||
        (job.at === undefined && e.toward === 'gate') ||
        (job.at !== undefined && e.toward === 'voice'))
    )
      job.toward = e.toward;
    book.errand = job;
  }
  if (!book.errand) {
    const { id, face, name, city, village } = record(r.invitedBy);
    if (
      typeof id === 'string' &&
      /^resident:[^\s]{1,100}$/.test(id) &&
      Number.isSafeInteger(face) &&
      short(name) &&
      CITY.test(short(city)) &&
      short(village)
    )
      book.invitedBy = {
        id,
        face: Number(face),
        name: short(name),
        city: short(city),
        village: short(village),
      };
  }
  for (const f of items(r.fish)) {
    const species = FISH_SPECIES.find((s) => s.key === f);
    if (species && !book.fish.includes(species.key)) book.fish.push(species.key);
  }
  book.paper = book.fish.find((key) => key === r.paper);
  if (focus === 'fish' && r.fishAim === 'new' && book.fish.length < FISH_SPECIES.length) book.fishAim = 'new';
  for (const raw of items(r.glints)) {
    const note = record(raw);
    const fish = book.fish.find((k) => k === note.fish);
    const { season, night } = note;
    const place = short(note.place);
    if (
      !fish ||
      !place ||
      book.glints?.some((g) => g.fish === fish) ||
      !(season === 0 || season === 1 || season === 2 || season === 3) ||
      typeof night !== 'boolean'
    )
      continue;
    (book.glints ??= []).push({ fish, place, season, night });
  }
  for (const entry of items(r.stones).slice(-32)) {
    const { id, light } = record(entry);
    if (
      typeof id === 'string' &&
      RUIN.test(id) &&
      (light === 'sun' || light === 'moon' || light === 'both') &&
      !book.stones.some((s) => s.id === id)
    )
      book.stones.push({ id, light });
  }
  if (book.focus === 'stone' && (r.stoneAim === 'new' || book.stones.some((s) => s.id === r.stoneAim)))
    book.stoneAim = String(r.stoneAim);
  for (const [i, entry] of items(r.friends).slice(0, COMPANION_LIMIT).entries()) {
    const { id, face, name, city, village, season, night, kind, gift, specimen, thanked } = record(entry);
    const road = ROADS.find((k) => k === kind);
    if (
      !road ||
      typeof id !== 'string' ||
      !/^resident:[^\s]{1,100}$/.test(id) ||
      !short(name) ||
      !CITY.test(short(city)) ||
      !short(village) ||
      !Number.isSafeInteger(face) ||
      typeof night !== 'boolean' ||
      !(season === 0 || season === 1 || season === 2 || season === 3)
    )
      continue;
    const friend: Companion = {
      id,
      name: short(name),
      village: short(village),
      city: short(city),
      face: Number(face),
      kind: road,
      season,
      night,
    };
    const friends = (book.friends ??= []);
    if (friends.some((other) => sameWitness(other, friend))) continue;
    const fish = book.fish.find((k) => k === specimen);
    const { template, light } = record(record(entry).print);
    if (
      gift === 'stone' &&
      typeof template === 'number' &&
      Number.isInteger(template) &&
      RUINS[template] &&
      (light === 'sun' || light === 'moon' || light === 'both') &&
      (book.stones.some((s) => s.light === 'both' || s.light === light) ||
        (light !== 'both' && book.stones.length === 32))
    )
      friend.print = { template, light };
    if (canMake(book, gift) && (gift !== 'fish' || fish) && (gift !== 'stone' || friend.print)) {
      friend.gift = gift;
      if (gift === 'fish') friend.specimen = fish;
      if (thanked === true) friend.thanked = true;
    }
    if (i === r.visiting && focus === 'friend') book.visiting = friends.length;
    friends.push(friend);
  }
  if (book.focus === 'friend' && book.visiting === undefined) book.focus = 'auto';
  if (book.errand?.reply && r.letter && typeof r.letter === 'object' && !Array.isArray(r.letter)) {
    const raw = record(r.letter);
    const letter: Letter = {};
    const fish = book.fish.find((f) => f === raw.fish);
    const stone = book.stones.find((s) => s.id === raw.stone && s.light === 'both');
    if (fish) {
      letter.fish = fish;
      if (raw.gold === true && book.glints?.some((g) => g.fish === fish)) letter.gold = true;
    } else if (stone) letter.stone = stone.id;
    else if (typeof raw.tie === 'number' && knownRibbon(book, raw.tie)) letter.tie = raw.tie;
    const { id, face, name, city, village, night, season } = record(raw.to);
    if (
      short(id) &&
      short(name) &&
      short(village) &&
      CITY.test(short(city)) &&
      short(city) !== book.errand.city &&
      Number.isSafeInteger(face) &&
      typeof night === 'boolean' &&
      (season === 0 || season === 1 || season === 2 || season === 3)
    ) {
      letter.to = {
        id: short(id),
        face: Number(face),
        name: short(name),
        city: short(city),
        village: short(village),
        night,
        season,
      };
      if (raw.opened === true) {
        letter.opened = true;
        letter.paired = raw.paired !== false;
      } else if (raw.viaWell === true) letter.viaWell = true;
    }
    book.letter = letter;
  }
  book.realms = [0, 1, 2].filter((i) => items(r.realms).includes(i));
  const sights = book.realms.filter((i) => items(r.sights).includes(i));
  if (sights.length) book.sights = sights;
  for (const raw of items(r.marks).slice(-3)) {
    const mark = readMark(raw);
    if (mark && !book.marks.some((m) => m.realm === mark.realm || m.city === mark.city))
      book.marks.push(mark);
  }
  // A different seal may later use the vacated well. Only the active
  // destinations are required to be distinct. Old saves know those alone.
  const first = items(r.firstMarks)
    .slice(0, 3)
    .map(readMark)
    .filter((m): m is Watermark => !!m);
  if (
    first.length &&
    first.length === book.marks.length &&
    book.marks.every((live) => first.some((m) => m.realm === live.realm))
  )
    book.firstMarks = first;
  return book;
}

export function knowsRealm(state: Pick<WorldState, 'growth'>, realm: number) {
  return (
    (realm === 0 || realm === 1 || realm === 2) &&
    state.growth.milestones.includes('realm:' + realm + ':relics')
  );
}

/** One seal per well. Moving a seal is always possible from a different,
 * unmarked well. Nothing about the village's shared ownership is changed. */
export function keepWatermark(book: Journal, state: Pick<WorldState, 'growth' | 'cities'>, mark: Watermark) {
  if (
    !state.cities.has(mark.city) ||
    !knowsRealm(state, mark.realm) ||
    book.marks.some((m) => m.city === mark.city)
  )
    return false;
  const at = book.marks.findIndex((m) => m.realm === mark.realm);
  if (at >= 0) {
    book.firstMarks ??= book.marks.slice();
    book.marks[at] = mark;
  } else {
    book.marks.push(mark);
    book.firstMarks?.push(mark);
  }
  return true;
}

export function witnessTide(book: Journal, source: Sight, place: string): boolean {
  if (book.rubbings.some((r) => (r.source === 'sun') === (source === 'sun'))) return false;
  book.rubbings.push({ source, place });
  return true;
}

export function traceStone(book: Journal, id: string, night: boolean): boolean {
  const light = night ? 'moon' : 'sun';
  const prev = book.stones.find((s) => s.id === id);
  if (prev) {
    if (prev.light === light || prev.light === 'both') return false;
    prev.light = 'both';
  } else {
    if (book.stones.length >= 32) {
      // Keep the first finished rubbing, the enclosure of a letter and
      // the chosen return address, even in a very old world.
      const keep = book.stones.find((s) => s.light === 'both');
      const first = book.stones.findIndex(
        (s) => s !== keep && s.id !== book.letter?.stone && s.id !== book.stoneAim,
      );
      book.stones.splice(first, 1);
    }
    book.stones.push({ id, light });
  }
  return true;
}

export function sameWitness(a: Witness, b: Witness): boolean {
  return a.city === b.city && a.id === b.id && a.face === b.face;
}

/** Tapping both fish into the same row isn't enough. The notch is the datum. */
export function alignFish(book: Journal, byWell: boolean, sun: number, ink: number): boolean {
  if (!byWell || book.rubbings.length !== 2 || sun !== 0 || ink !== 0 || book.solved) return false;
  book.solved = true;
  return true;
}

export function hasLamp(book: Journal, mode: Lamp, fullRealm: boolean): boolean {
  return !!book.lamp && (book.lamp.mode === mode || fullRealm);
}

export function focusOf(b: Journal, who: Identity): Focus {
  if (b.focus === 'friend' && (who === 'ink' || !b.friends?.[b.visiting ?? -1])) return 'auto';
  if (b.focus === 'front' && who === 'traveller') return 'auto';
  if (b.focus !== 'auto') return b.focus;
  if (who === 'traveller' && b.rubbings.length === 2 && !b.lamp) return 'tide';
  return 'auto';
}

export function canReturn(
  state: Pick<WorldState, 'cities' | 'observing' | 'infectedAt'>,
  from: string,
  home: string,
): boolean {
  if (from === home) return false;
  return [from, home].every((id) => {
    const city = state.cities.get(id);
    return !!city && (state.observing || (city.completed || city.peaceful) === !state.infectedAt);
  });
}

/** The same accounting is used in the field and in the book. An occupied village
 * lost to the other tide stops counting; it can be taken again. */
export function continentCounts(
  state: Pick<WorldState, 'cities' | 'infectedAt'>,
  planet: Wilderness['planet'],
  captures: readonly string[],
) {
  const counts = new Map<string, number>();
  if (!planet) return counts;
  const add = (id: string) => {
    const m = /^c(-?\d+)_(-?\d+)$/.exec(id);
    if (!m) return;
    const size = TUNING.world.chunkSize;
    const name = planet.region((Number(m[1]) + 0.5) * size, (Number(m[2]) + 0.5) * size)?.name;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  };
  if (state.infectedAt) {
    for (const id of new Set(captures)) {
      const saved = state.cities.get(id);
      if (saved && !saved.peaceful && !saved.completed) add(id);
    }
  } else {
    for (const [id, saved] of state.cities) if (saved.completed) add(id);
  }
  return counts;
}

export function nextContinent(counts: ReadonlyMap<string, number>, here: string) {
  const start = CONTINENTS.findIndex((c) => c.name === here);
  for (let i = 1; i < CONTINENTS.length; i++) {
    const name = CONTINENTS[(start + i) % CONTINENTS.length]!.name;
    if ((counts.get(name) ?? 0) < CONTINENT_GOAL) return name;
  }
}

/** Pause between candidates; a cold terrain survey must never monopolise a frame. */
export function* seekRuin(
  w: Wilderness,
  from: Point,
  visited: readonly string[],
): Generator<void, Ruin | null> {
  const span = TUNING.structures.ruinGrid * TUNING.world.chunkSize;
  const gx = Math.floor(from.x / span),
    gz = Math.floor(from.z / span);
  let best: Ruin | null = null;
  let distance = Infinity;
  const known = new Set(visited);
  for (let ring = 0; ring <= 4; ring++) {
    for (let x = -ring; x <= ring; x++)
      for (let z = -ring; z <= ring; z++) {
        if (Math.max(Math.abs(x), Math.abs(z)) !== ring) continue;
        const r = ruinInCell(w, gx + x, gz + z);
        if (r && !known.has(r.id)) {
          const d = Math.hypot(r.x - from.x, r.z - from.z);
          if (d < distance) {
            distance = d;
            best = r;
          }
        }
        yield;
      }
    if (distance <= ring * span) break;
  }
  return best;
}

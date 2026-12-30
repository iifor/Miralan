// Plain-DOM heads-up display. Reads game state once per frame and only touches the DOM when a
// value changed. Menus will move to a UI framework later; the HUD stays plain DOM.
//
// A quiet HUD: the crosshair appears during local attacks. Things appear when they have
// something to say and fade again: the objective when it changes (or on J), resources when
// they change, the selected tool when it changes, health when hurt, and a title on arrival.
// Lessons (toast `once`) show the first time only.
import { inkLevel, inkStrength } from '@/world/infection';
import { villageControl } from '@/world/objectives';
import { windupHint, windups } from '@/systems/tools/role-trigger';
import { inkPlayerModel } from '@/content/player-model-roster';
import { roleMove } from '@/content/role-combat';
import { inkAttackControl } from '@/content/ink-controls';
import clips from '@/content/ink-clips';
import { STARTING_INK_MODEL } from '@/content/wild-models';
import { INK_ART, INK_MAX, garden, isSpirit } from '@/content/ink-pattern';
import { localInk } from '@/systems/figures/ink-transition';
import { TUNING } from '@/content/tuning';
import type { GameContext, System } from '@/game/types';
import type { GameEvents } from '@/game/events';
import type { SceneManager } from '@/systems/scenes/scene-manager';
import type { ToolBelt } from '@/systems/tools/tool';
import type { ObjectiveSystem } from './objectives';
import { levelProgress } from '@/world/progression';
import { WEAPONS } from '@/content/weapons';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';
import { lesson } from './hints';

/** Seconds things stay up after they change. */
const SHOW = {
  goal: 8,
  recall: 6,
  res: 3,
  slots: 2.5,
  tool: 3,
  title: 3.5,
  fullHealth: 2,
} as const;
/** Most messages on screen at once; the oldest goes first. */
const MAX_TOASTS = 3;

/** HUD time, in seconds: wall clock, so fades run on while the game is paused too. */
const now = (): number => performance.now() / 1000;
const LOW_HEALTH = TUNING.combat.feel.lowHealth;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** "E 采集" and "按住 E 修复" name a key at the start of the line: draw it as a keycap. */
export const keycaps = (text: string): string =>
  escapeHtml(text).replace(/^((?:[^\n·]{1,8} · )?(?:按住|长按|按) ?)?(Enter|[A-Z])(?=[ 　·])[ 　]*(?:· )?/gm,
    (_, hold = '', key: string) => `${hold}<kbd>${key}</kbd> `);

export class Hud implements System {
  readonly id = 'hud';
  readonly presentationOnly = true;
  private readonly el: Record<
    | 'place'
    | 'friend'
    | 'res'
    | 'goal'
    | 'bearing'
    | 'hp'
    | 'hpFill'
    | 'hpText'
    | 'hurt'
    | 'cross'
    | 'lowhp'
    | 'slots'
    | 'lines'
    | 'bar'
    | 'barFill'
    | 'prompt'
    | 'toasts'
    | 'title'
    | 'titleText'
    | 'titleSub'
    | 'reward'
    | 'glider'
    | 'payout'
    | 'tool'
    | 'picture' | 'artName' | 'seeds' | 'recast' | 'artHint'
    | 'travellerHint',
    HTMLElement
  >;
  private readonly cache = new Map<string, string>();
  private readonly shownCache = new Map<string, boolean>();
  private readonly release: (() => void)[] = [];
  traveller?: { active(): boolean; choose(): void };
  private arrived = false;
  private travellerHintUntil = 0;
  /** HUD times until which each part stays up (see SHOW). */
  private goalUntil = 0;
  private recallUntil = 0;
  private resUntil = 0;
  private slotsUntil = 0;
  private nextSyncAt = -Infinity;
  private dusk = false;
  private lastScene: unknown = null;
  private lastFocused: unknown = null;
  private lastHp = NaN;
  private lastAlive = true;
  private lastObserving = false;
  private lastInfected = false;
  private lastControlKey = -1;
  private lastArtKey = -1;
  private lastLevelText = '';
  private lastInkText = '';
  private hasLastParts = false;
  private toolUntil = 0;
  private attackUntil = 0;
  private fullSince = 0;
  private goalSeenAt = -Infinity;
  private lastParts: { level: string; ink: string } | null = null;
  private resNews = '';
  private lastTool = -1;
  private lastSlotsIndex = -1;
  private lastSlotsCount = -1;
  private lastToolLine = '';
  private control?: string;
  private reward?: GameEvents['city:rewarded'];
  private spoken?:{line:string;until:number;x:number;z:number;scene:unknown;hp:number};

  constructor(
    private readonly ctx: GameContext,
    private readonly root: HTMLElement,
    private readonly belt: ToolBelt,
    private readonly scenes: SceneManager,
    private readonly objectives: ObjectiveSystem,
  ) {
    root.innerHTML = `
      <div class="hud-place"><b data-k="place"></b>${objectives.field?'<span class="tj-access"><kbd>L</kbd> 手记</span>':''}<div class="hud-res" data-k="res"></div><div class="hud-goal"><span data-k="goal"></span><span data-k="bearing"></span></div></div>
      <div class="hud-friend" data-k="friend"></div>
      <div class="hud-lowhp" data-k="lowhp"></div>
      <div class="hud-hurt" data-k="hurt"></div>
      <div class="hud-cross" data-k="cross" hidden></div>
      <div class="hud-hp" data-k="hp"><i data-k="hpFill"></i><span data-k="hpText"></span></div>
      <div class="hud-bar" data-k="bar"><i data-k="barFill"></i></div>
      <div class="hud-prompt" data-k="prompt"></div>
      <div class="hud-tool" data-k="tool"><div class="hud-slots" data-k="slots"></div><div data-k="lines"></div><section data-k="picture" class="ink-picture" hidden><div><kbd>G</kbd><b data-k="artName"></b><i data-k="seeds"></i><span data-k="recast"></span></div><small data-k="artHint"></small></section></div>
      <div class="hud-traveller-hint" data-k="travellerHint" role="status"></div>
      <div class="hud-toasts" data-k="toasts"></div>
      <div class="hud-title" data-k="title"><b data-k="titleText"></b><span data-k="titleSub"></span>
        <section class="hud-award" data-k="reward" role="status" hidden>
          <div data-k="glider"><i></i>纸飞机　空中按住 <kbd>空格</kbd> 滑翔</div>
          <small data-k="payout"></small>
        </section>
      </div>`;
    const q = (k: string): HTMLElement => root.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    this.el = {
      place: q('place'),
      friend: q('friend'),
      res: q('res'),
      goal: q('goal'),
      bearing: q('bearing'),
      hp: q('hp'),
      hpFill: q('hpFill'),
      hpText: q('hpText'),
      hurt: q('hurt'),
      cross: q('cross'),
      lowhp: q('lowhp'),
      slots: q('slots'),
      lines: q('lines'),
      bar: q('bar'),
      barFill: q('barFill'),
      prompt: q('prompt'),
      toasts: q('toasts'),
      title: q('title'),
      titleText: q('titleText'),
      titleSub: q('titleSub'),
      reward: q('reward'), glider: q('glider'), payout: q('payout'),
      tool: q('tool'),
      picture: q('picture'), artName: q('artName'), seeds: q('seeds'), recast: q('recast'), artHint: q('artHint'),
      travellerHint: q('travellerHint'),
    };
    this.release.push(
      ctx.events.on('toast', ({ text, seconds, once, dialogue, defeat }) => {
        if(dialogue){
          const {x,z}=ctx.player.position;
          this.spoken={line:text,until:ctx.state.clock+(seconds??6),x,z,scene:this.scenes.active,hp:ctx.combat.hp};
          this.nextSyncAt=-Infinity;
          return;
        }
        // a lesson already learned is not repeated
        if (once && !lesson(once)) return;
        this.toast(text, seconds, undefined, defeat);
      }),
    );
    this.release.push(ctx.events.on('title', ({ text, sub, control }) => this.title(text, sub, control)));
    // A remote reward can precede the title. Solo play emits them in reverse order.
    // Compose once, after both sides of this change have finished.
    this.release.push(ctx.events.on('city:rewarded', (reward) => { this.reward = reward; }));
    this.release.push(ctx.events.on('player:hurt', () => this.flash(this.el.hurt, 'on', 250)));
    this.release.push(ctx.events.on('player:attack', ({ seconds }) => {
      this.attackUntil = Math.max(this.attackUntil, now() + seconds);
    }));
    this.release.push(ctx.events.on('growth:level', ({ level, source }) => {
      if (source !== 'altar') this.toast(`升到 ${level} 级`, 4);
    }));
    this.release.push(
      ctx.events.on('weapon:held', (held) => {
        for (const tip of this.el.toasts.querySelectorAll('[data-weapon]')) tip.remove();
        const w = held && WEAPONS.find((def) => def.key === held.key);
        if (!w) return;
        const alt = w.key === 'sniper' ? '按住右键瞄准' : w.magazine ? '右键装填' : '';
        if (lesson('weapon-use')) {
          this.toast(['左键攻击', alt, 'Q / R 切换灵器'].filter(Boolean).join(' · '), 5, w.key);
        }
        if (lesson(`skill:${w.key}`)) this.toast(`G ${w.skill.name} · ${w.skill.help}`, 5, w.key);
      }),
    );
    this.release.push(
      ctx.events.on('weapon:unlocked', ({ key }) => {
        const w = WEAPONS.find((x) => x.key === key);
        if (w) this.toast(`得到新武器：${w.name}`, 5);
      }),
    );
    this.release.push(
      ctx.events.on('growth:points', ({ gained, source }) => {
        if (source === 'realm' || source === 'altar') return; // Announced together at the destination.
        this.toast(ctx.state.observing || ctx.state.infectedAt ? `存下了 ${gained} 个属性点` : `获得 ${gained} 个属性点（Tab）`, 4);
      }),
    );
    this.release.push(
      // hit marker: a cross round the crosshair; a bigger red one for a kill
      ctx.events.on('shot:hit', ({ killed }) =>
        this.flash(
          root.querySelector<HTMLElement>('.hud-cross')!,
          killed ? 'kill' : 'hit',
          killed ? 260 : 150,
        ),
      ),
      ctx.events.on('ink:impact', ({ result, remote }) => {
        if (remote) return;
        const cross = root.querySelector<HTMLElement>('.hud-cross')!;
        cross.classList.remove('hit', 'kill', 'blocked');
        this.flash(cross, result === 'down' ? 'kill' : result === 'blocked' ? 'blocked' : 'hit', result === 'down' ? 260 : 170);
      }),
    );
  }

  private set(key: string, el: HTMLElement, text: string): void {
    if (this.cache.get(key) === text) return;
    this.cache.set(key, text);
    el.textContent = text;
  }

  /** Game-owned text whose key names are drawn as keycaps. */
  private setKeys(key: string, el: HTMLElement, text: string,voice?:string): void {
    const entry=voice?voice+'\u0000'+text:text;
    if (this.cache.get(key) === entry) return;
    this.cache.set(key, entry);
    el.classList.toggle('tj-speaking',!!voice);
    el.innerHTML=(voice?'<span class="tj-voice">'+keycaps(voice)+'</span>':'')+keycaps(text);
  }

  private flash(el: HTMLElement, cls: string, ms: number): void {
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  toast(text: string, seconds = 2.5, weapon?: string, defeat?: GameEvents['toast']['defeat']): void {
    const box = this.el.toasts;
    const previous = defeat && box.querySelector<HTMLElement>('[data-loss]');
    const loss = defeat === 'loss' ? text : previous?.dataset.loss;
    if (previous) previous.remove();
    if (loss && defeat === 'followup') text = loss + '\n' + text;
    // the same message twice in a row says nothing new
    for (const c of box.children) if (c.textContent === text) return;
    while (box.children.length >= MAX_TOASTS) box.firstElementChild?.remove();
    const t = document.createElement('div');
    if (weapon) t.dataset.weapon = weapon;
    if (defeat) t.dataset.loss = loss ?? '';
    t.textContent = text;
    box.append(t);
    setTimeout(() => t.remove(), seconds * 1000);
  }

  /** A place name across the upper screen; update() fades it in, holds it, fades it out. */
  private title(text: string, sub?: string, control?: string): void {
    this.el.titleText.textContent = text;
    this.el.titleSub.textContent = sub ?? '';
    this.titleAt = now();
    this.control = control;
    this.el.reward.hidden = true;
    this.el.title.classList.toggle('control', !!control);
  }

  private showReward(reward: GameEvents['city:rewarded']): void {
    const { level, glider, xp, ink, points } = reward;
    const gains = [level && `升至 ${level} 级`, `经验 +${xp}`, `墨 +${ink}`, `属性点 +${points}`]
      .filter(Boolean).join('　');
    if (this.control !== reward.city) {
      // Already on the road when the host replied.
      this.toast(glider ? `得到纸飞机 · 空中按住空格滑翔　${gains}` : gains, 6);
      return;
    }
    this.el.payout.textContent = gains;
    this.el.glider.hidden = !glider;
    this.el.reward.hidden = false;
  }

  private titleAt = -Infinity;

  /** The title card's opacity at HUD time t: in over 0.8 s, held, out over 1 s. */
  private titleFade(t: number): number {
    const age = t - this.titleAt;
    if (age < 0.8) return age / 0.8;
    const hold = this.el.reward.hidden ? SHOW.title : 5.5;
    if (age < hold) return 1;
    return Math.max(0, 1 - (age - hold));
  }

  private updateTraveller(t: number, place: string): void {
    const { input, state, interactions } = this.ctx;
    const active = state.observing && !input.suspended && this.traveller?.active();
    if (active && !this.arrived) {
      this.arrived = true;
      this.title(place);
    }
    if (active && input.consume('goal')) {
      this.travellerHintUntil = -1;
      this.traveller?.choose();
    } else if (active && !interactions.focused && this.travellerHintUntil === 0) {
      // One quiet hint per visit. E at a shrine or well belongs to that interaction.
      const attack = input.pressed('use') || input.pressed('alt') || input.pressed('skill') ||
        input.pressed('roleMelee') || input.pressed('roleRanged');
      if (attack || input.pressed('interact')) this.travellerHintUntil = t + 4;
    }
    const show = active && !interactions.focused && t < this.travellerHintUntil;
    this.set('travellerHint', this.el.travellerHint, show ? 'J 选择身份　·　L 翻开听潮手记' : '');
  }

  /** Show or hide an element with the HUD's fade (only touching the DOM on a change). */
  private shown(key: string, el: HTMLElement, on: boolean): void {
    if (this.shownCache.get(key) === on) return;
    this.shownCache.set(key, on);
    el.classList.toggle('quiet', !on);
  }

  update(): void {
    const t = now();
    const hideCross = (t >= this.attackUntil && !windups.has(this.ctx)) || !this.ctx.combat.alive;
    if (this.el.cross.hidden !== hideCross) this.el.cross.hidden = hideCross;
    const scene = this.scenes.active;
    if (!this.ctx.state.observing && this.ctx.input.pressed('goal')) this.recallUntil = t + SHOW.recall;
    const goalChanged = this.objectives.changedAt !== this.goalSeenAt;
    if (goalChanged) {
      this.goalSeenAt = this.objectives.changedAt;
      this.goalUntil = t + SHOW.goal;
    }
    if (this.reward) {
      this.showReward(this.reward);
      this.reward = undefined;
    }
    // driven from here rather than a CSS transition, so it fades the same in every browser
    const fadeVal = this.titleFade(t);
    if (this.control && !fadeVal && t > this.titleAt) {
      this.control = undefined;
      this.goalUntil = t + SHOW.goal;
      this.nextSyncAt = -Infinity;
    }
    if (fadeVal > 0 || this.cache.get('titleFade') !== '0.00') {
      const fade = fadeVal.toFixed(2);
      if (this.cache.get('titleFade') !== fade) {
        this.cache.set('titleFade', fade);
        this.el.title.style.opacity = fade;
        this.el.title.style.transform = `translate(-50%, ${((1 - Number(fade)) * 8).toFixed(1)}px)`;
      }
    }
    const arena = this.ctx.arena?.inside ?? false;
    const { hp, maxHp, alive } = this.ctx.combat;
    const focused = this.ctx.interactions.focused;
    const observing = !!this.ctx.state.observing;
    const infected = !!this.ctx.combat.infected;
    // Always consume traveller inputs immediately, even between throttled DOM sync ticks.
    if (observing && !this.arrived) {
      const firstPlace = arena
        ? '竞技场'
        : scene.ref.kind === 'wild'
          ? wildernessPlaceAt(this.ctx.wilderness, this.ctx.player.position.x, this.ctx.player.position.z).name
          : scene.name;
      this.updateTraveller(t, firstPlace);
    } else if (observing) {
      this.updateTraveller(t, '');
    }
    const saved = !arena && !observing && scene.ref.kind === 'city'
      ? this.ctx.state.cities.get(scene.ref.id)
      : undefined;
    const controlKey = saved ? (saved.peaceful ? 1 : 0) | (saved.completed ? 2 : 0) : -1;
    const artPattern = infected ? localInk.get(this.ctx)?.pattern : undefined;
    const artKey = artPattern
      ? ((artPattern.pending?.field.marks.length ?? artPattern.marks.length) << 2) | (artPattern.pending ? 2 : 0) | (this.ctx.player.grounded ? 1 : 0)
      : -1;
    const urgent =
      goalChanged ||
      scene !== this.lastScene ||
      focused !== this.lastFocused ||
      hp !== this.lastHp ||
      alive !== this.lastAlive ||
      observing !== this.lastObserving ||
      infected !== this.lastInfected ||
      controlKey !== this.lastControlKey ||
      artKey !== this.lastArtKey ||
      this.belt.index !== this.lastTool ||
      windups.has(this.ctx);
    if (!urgent && t < this.nextSyncAt) return;
    this.nextSyncAt = t + 1 / 15;
    const dusk = this.ctx.renderer?.night > (this.dusk ? 0.38 : 0.48);
    if (dusk !== this.dusk) {
      this.dusk = dusk;
      this.root.classList.toggle('dusk', dusk);
    }
    this.lastScene = scene;
    this.lastFocused = focused;
    this.lastHp = hp;
    this.lastAlive = alive;
    this.lastObserving = observing;
    this.lastInfected = infected;
    this.lastControlKey = controlKey;
    this.lastArtKey = artKey;

    const friend = this.ctx.net?.friendGuide ?? '';
    this.set('friend', this.el.friend, friend);
    this.shown('friend', this.el.friend, !!friend);
    const recall = t < this.recallUntil;
    // J is reserved for choosing a role until the traveller joins a side.
    const exploring = observing && !this.objectives.field?.book.lamp;
    const goalOn = alive && !!this.objectives.text && (exploring || this.objectives.pinned || recall || t < this.goalUntil);
    // in the arena the quest can wait: the strip at the top says what matters
    const placeName = arena
      ? '竞技场'
      : scene.ref.kind === 'wild'
        ? wildernessPlaceAt(this.ctx.wilderness, this.ctx.player.position.x, this.ctx.player.position.z).name
        : scene.name;
    this.set('place', this.el.place, saved ? `${placeName} · ${villageControl(saved).label}` : placeName);
    const form = this.ctx.state.infectedAt;
    const inv = this.ctx.state.inventory;
    const g = this.ctx.state.growth;
    const lp = levelProgress(g.xp);
    const points = g.points ? ` · ${g.points} 属性点（Tab）` : '';
    const levelText = form ? `玄墨 Lv ${inkLevel(form.kills)} · 同化加成 ${inkStrength(form)} 层` : `明澜 Lv ${lp.level}${points}`;
    const inkText = `墨 ${inv.ink}`;
    // Show changes to level, unspent points and ink, without flashing on each XP gain.
    if (this.hasLastParts) {
      const levelChanged = levelText !== this.lastLevelText;
      const inkChanged = inkText !== this.lastInkText;
      if (levelChanged || inkChanged) {
        this.resNews = levelChanged && inkChanged ? `${levelText} · ${inkText}` : levelChanged ? levelText : inkText;
        this.resUntil = t + SHOW.res;
      }
    }
    this.lastLevelText = levelText;
    this.lastInkText = inkText;
    this.hasLastParts = true;
    // J shows the lot
    const summary = form ? levelText : `明澜 Lv ${lp.level}${lp.need ? ` (${lp.into}/${lp.need})` : ''}${points}`;
    this.set('res', this.el.res, observing ? '' : recall ? `${summary} · ${inkText}` : this.resNews);
    const resOn = !observing && (recall || t < this.resUntil);
    this.shown('res', this.el.res, resOn);
    // Keep the arrow, distance and unit together on a narrow screen.
    const objective = this.objectives.text;
    if (this.cache.get('objective') !== objective) {
      this.cache.set('objective', objective);
      const divider = objective.lastIndexOf('　');
      this.set('goal', this.el.goal, divider < 0 ? objective : objective.slice(0, divider));
      this.set('bearing', this.el.bearing, divider < 0 ? '' : objective.slice(divider + 1));
    }
    this.shown('goal', this.el.goal.parentElement!, goalOn && !arena);
    this.shown('place', this.el.place.parentElement!, (goalOn || resOn) && (!this.control || recall));
    const pct = `${Math.round((hp / maxHp) * 100)}%`;
    if (this.cache.get('hp') !== pct) {
      this.cache.set('hp', pct);
      this.el.hpFill.style.width = pct;
      this.el.hp.classList.toggle('low', hp < maxHp * LOW_HEALTH);
      // low on health: ink creeps in from the screen edges, thicker the closer to falling
      const low = alive ? Math.max(0, 1 - hp / (maxHp * LOW_HEALTH)) : 0;
      this.el.lowhp.style.opacity = low.toFixed(2);
    }
    this.el.hurt.classList.toggle('dead', !alive);
    // health is news only when it is not full
    if (hp < maxHp || !alive) this.fullSince = t;
    this.shown('hp', this.el.hp, t - this.fullSince < SHOW.fullHealth);

    this.set('hpText', this.el.hpText, `${Math.max(0, Math.ceil(hp))} / ${Math.round(maxHp)}`);
    const inked = this.ctx.combat.infected ? '1' : '0';
    if (this.cache.get('inked') !== inked) {
      this.cache.set('inked', inked);
      this.el.hp.classList.toggle('inked', inked === '1');
    }

    if (this.lastSlotsIndex !== this.belt.index || this.lastSlotsCount !== this.belt.tools.length) {
      this.lastSlotsIndex = this.belt.index;
      this.lastSlotsCount = this.belt.tools.length;
      const slots = this.belt.tools
        .map((tool, i) => `<span${i === this.belt.index ? ' class="on"' : ''}><kbd>${i + 1}</kbd> ${escapeHtml(tool.name)}</span>`)
        .join('');
      if (this.cache.get('slots') !== slots) {
        this.cache.set('slots', slots);
        this.el.slots.innerHTML = slots;
      }
    }
    // which slot is which: shown for a moment after switching
    if (this.belt.index !== this.lastTool) {
      if (this.lastTool >= 0) this.slotsUntil = t + SHOW.slots;
      this.lastTool = this.belt.index;
    }
    this.shown('slots', this.el.slots, !this.ctx.state.observing && !this.ctx.combat.infected && (recall || t < this.slotsUntil));
    const model = localInk.get(this.ctx)?.model ?? STARTING_INK_MODEL;
    const inkAction = this.ctx.combat.infected && inkAttackControl(model);
    const windup = windups.get(this.ctx);
    const inkRole = inkPlayerModel(model);
    const move = inkRole && roleMove(inkRole.key, localInk.get(this.ctx)?.alternate ? 'alternate' : undefined);
    const inkHint = move ? move.name + ' · 左键普通 / 右键蓄力' : inkAction && inkAction.join(' ');
    const hud = this.ctx.state.observing ? undefined :
      this.ctx.combat.infected ? {lines:[`玄墨${inkHint ? ' · ' + inkHint : ''}${clips[model].Jump ? ' · 空格跳跃' : ''}`, ...(windup ? [windupHint(windup)] : [])],progress:windup?.fraction ?? null} :
      this.ctx.player.waterMode === 'swimming' ? undefined : this.belt.active?.hud();
    // Briefly show equipment changes and keep any active skill prompts on screen.
    const [own = '', ...rest] = hud?.lines ?? [];
    if (own !== this.lastToolLine) {
      if (this.lastToolLine) this.toolUntil = t + SHOW.tool;
      this.lastToolLine = own;
    }
    const busy = hud?.progress !== null && hud?.progress !== undefined;
    const ownOn = recall || busy || t < this.toolUntil || t < this.slotsUntil;
    const lines = [
      ...(ownOn && own ? [own] : []),
      ...rest,
      ...(this.ctx.player.gliding ? ['纸飞机滑翔中'] : []),
    ];
    this.set('lines', this.el.lines, lines.join('\n'));
    const morph = localInk.get(this.ctx);
    const pattern = morph?.pattern;
    const canShowPattern = this.ctx.combat.infected && this.ctx.combat.alive && !this.ctx.state.observing &&
      !this.ctx.arena?.inside && !morph?.changing;
    const showArt = !!(canShowPattern && pattern && isSpirit(model));
    this.el.picture.hidden = !showArt;
    if (showArt && pattern && isSpirit(model)) {
      const art = INK_ART[model], now = this.ctx.state.clock;
      const count = pattern.pending?.field.marks.length ?? pattern.marks.length;
      const cool = Math.max(0, pattern.readyAt - now);
      const player = this.ctx.player;
      const grounded = player.grounded && !player.flying && !player.dashing && !player.gliding &&
        player.waterMode !== 'swimming' && !player.gettingUp && !player.resting;
      const ready = !!count && grounded && !cool && !pattern.pending;
      this.el.picture.classList.toggle('blossom', model === 'feiling');
      this.el.picture.classList.toggle('ready', ready);
      this.set('artName', this.el.artName, art.name);
      this.set('seeds', this.el.seeds, '◆'.repeat(count) + '◇'.repeat(INK_MAX - count));
      this.set('recast', this.el.recast, pattern.pending ? '发动中' : cool ? cool.toFixed(1) + ' 秒' : ready ? '可释放' : count ? '需落地' : '先留' + art.mark);
      const hint = !grounded ? '回到地面后按 G 释放' : pattern.pending ? '范围已定，离地会中断' :
        !count ? (model === 'yongchao' ? '移动中攻击，在脚下留泉眼' : '瞄准地面或目标留下花印') :
        model === 'yongchao' ? '沿泉眼回流' : count < 3 ? '三枚花印可合围' :
          garden(pattern.marks.map(m => m.at)) ? '已合围' : '未合围，花印分别绽放';
      const first = pattern.marks[0];
      this.set('artHint', this.el.artHint, first && !pattern.pending && grounded
        ? hint + ' · 首个标记剩 ' + Math.max(0, Math.ceil(first.until - now)) + ' 秒' : hint);
    }
    const flight = this.objectives.field?.wind?.flight;
    this.shown('tool', this.el.tool, !flight && !this.ctx.state.observing && (showArt || lines.length > 0 || recall || t < this.slotsUntil));
    const p = hud?.progress ?? null;
    this.el.bar.style.visibility = p === null ? 'hidden' : 'visible';
    if (p !== null) this.el.barFill.style.width = `${Math.round(p * 100)}%`;
    let promptText = '';
    if (focused) {
      const label = focused.label();
      if (label && focused.showPrompt?.(label) !== false) promptText = label;
      const alt = focused.alt?.label();
      const holding = this.ctx.interactions.holdKey;
      if (alt && !holding) promptText = promptText ? `${promptText}\n${alt}` : alt;
      const talk = focused.talk?.label();
      if (talk && (!holding || holding === 'talk'))
        promptText = !promptText || holding ? talk : focused.talk?.holdSeconds
          ? `${talk}\n${promptText}` : `${promptText}\n${talk}`;
      if (alt && holding === 'secondary') promptText = alt;
    }
    const field = this.objectives.field;
    const walking = field?.company?.active;
    const said=this.spoken,feet=this.ctx.player.position;
    if(said && (flight||walking||!alive||arena||this.ctx.input.suspended||scene!==said.scene||
      hp<said.hp||t<this.attackUntil||said.until<this.ctx.state.clock||Math.hypot(feet.x-said.x,feet.z-said.z)>3.2))
      this.spoken=undefined;
    if (flight || walking || field?.studying || field?.aiming) promptText = '';
    let aside = !arena && (flight || walking || !focused?.talk?.label()) && field?.prompt;
    let speech=this.spoken?.line;
    if(walking && aside && aside.includes('\n')){
      const split=aside.indexOf('\n');
      speech=aside.slice(0,split);
      aside=aside.slice(split+1);
    }
    this.el.prompt.classList.toggle('tj-wind', !!flight && !flight.reel.flying);
    if (flight) this.el.prompt.style.setProperty('--tj-pull', (flight.reel.draw * 100).toFixed(1) + '%');
    const { retreat, awaitingRise } = this.ctx.combat;
    const atLamp = !!focused && focused.pos === this.ctx.scenes.ferry?.pos;
    if(awaitingRise||retreat||(!walking && promptText && focused?.talk?.label()))speech=undefined;
    this.el.prompt.classList.toggle('tj-prompt', !!speech || !!awaitingRise || !!retreat || atLamp ||
      (!!aside && (!promptText || !!field?.watching)));
    if (aside) promptText = promptText ? `${promptText}\n${aside}` : aside;
    if (retreat) {
      const ink = this.ctx.state.drop?.ink;
      const cost = ink ? `，${ink} 墨留在原地` : '';
      const exit = `Y · 退到村门外${cost}`;
      if (retreat === 'chosen') promptText = `起身后退到村门外${cost}`;
      else if (awaitingRise) promptText = `Enter · 原地再战\n${exit}`;
      else promptText = alive ? `保护结束前还可以撤离\n${exit}` : `即将原地起身\n${exit}`;
    } else if (awaitingRise) promptText = 'Enter · 准备好再起身';
    this.setKeys('prompt', this.el.prompt, promptText,speech);
  }

  dispose(): void {
    for (const r of this.release) r();
    if (this.dusk) this.root.classList.remove('dusk');
    this.root.innerHTML = '';
  }
}

// "What should I do now?" as a pure function of the situation. The objectives system gathers
// the facts each tick; this decides the text and what to point at. Edit the wording or the
// order of the rules here.
import { defenceLabel, type StrongholdThreat } from './stronghold-status';
import { ALTAR_REPAIR_SECONDS, type liberation } from './city/liberation';
import { QUIET_ALTAR_SECONDS, INFECTION_RADIUS } from './infection';

const CONTROL = {
  peaceful: { owner: 'villager', label: '明澜村落' },
  reclaimed: { owner: 'villager', label: '明澜村落 · 祭坛修过' },
  occupied: { owner: 'ink', label: '玄墨聚落' },
} as const;

/** A fallen garrison alone does not change who controls the village. */
export function villageControl(city: { completed: boolean; peaceful?: boolean }) {
  return city.completed ? CONTROL.reclaimed : city.peaceful ? CONTROL.peaceful : CONTROL.occupied;
}

export interface Point {
  readonly x: number;
  readonly z: number;
}

/** The two kinds of impressions a traveller can take, in either order. */
export interface Sights {
  /** A Minglan village's altar. */
  readonly altar: boolean;
  /** A Xuanmo village's ink pool, or a seeping ink well. */
  readonly ink: boolean;
}

/** Outside a village, the first suggestion follows the traveller's starting view. */
export function unseenSide(sights: Sights): 'villager' | 'ink' | null {
  return !sights.altar ? 'villager' : !sights.ink ? 'ink' : null;
}

/** Lightweight post-faction onboarding milestones (non-blocking; disappears after first village). */
export interface Onboarding {
  /** Villager: defeated at least one monster or cleansed a well. */
  readonly firstBattle: boolean;
  /** Villager: liberated at least one village (unlocking the glider). */
  readonly firstVillage: boolean;
  /** Villager: has unspent stat points to spend via Tab. */
  readonly unspentPoints: boolean;
  /** Nearest living wild monster for the first combat warm-up. */
  readonly nearestMonster?: Point | null;
  /** Ink: defeated/infected at least one Minglan defender. */
  readonly firstInkKill: boolean;
  /** Ink: captured at least one village. */
  readonly firstInkVillage: boolean;
}

/** Current continent milestone progress for the open mainline (fixed goal avoids sliding denominator). */
export interface ContinentProgress {
  readonly name: string;
  readonly owned: number;
  readonly goal: number;
  /** Suggested next continent once `owned >= goal`. */
  readonly nextContinent?: string;
}

export interface Situation {
  readonly faction?: 'villager' | 'ink';
  /** Set while the player is still a traveller; `nextCity` is then a village of the unseen side. */
  readonly traveller?: Sights;
  readonly onboarding?: Onboarding;
  readonly continent?: ContinentProgress;
  /** True after the first village milestone when no ink realm has been cleared yet. */
  readonly wellEchoHint?: boolean;
  readonly nearbyWell?: Point & { readonly threat: StrongholdThreat };
  readonly scene: 'wild' | 'city';
  /** Any city entered before. */
  readonly visitedCity: boolean;
  /** Ink dropped on death in this scene, if any. */
  readonly drop: (Point & { readonly ink: number }) | null;
  /** Nearest village entrance for this faction's next objective. */
  readonly nextCity: (Point & { readonly name: string; readonly peaceful?: boolean }) | null;
  /** Inside a city: */
  readonly city?: {
    readonly threat?: StrongholdThreat;
    readonly altar?: Point | null;
    /** Central village well (for listening to realm echoes). */
    readonly well?: Point | null;
    /** True when the village well is a deep well that enters a realm directly on E. */
    readonly deepWell?: boolean;
    /** The player has reached the central area of an opposing village. */
    readonly atCentre?: boolean;
    readonly contested?: boolean;
    readonly traceSeconds?: number;
    readonly waiting?: boolean;
    readonly name: string;
    readonly completed: boolean;
    readonly peaceful?: boolean;
    readonly escaping?: boolean;
    readonly gate: Point;
    readonly nearestGuard: Point | null;
    readonly liberation?: ReturnType<typeof liberation> & { readonly altar: Point };
  };
}

export interface Objective {
  /** What to do, in a few words. */
  readonly text: string;
  readonly target: Point | null;
  /** Outside the current village, measured from its exit so distance doesn't reset at the gate. */
  readonly onward?: Point;
  /** A separate compass owns the label, but uses the same local path as the field guide. */
  readonly compass?: boolean;
  /** How to do it, for the first time or two only (the HUD keeps count; see shell/hints.ts). */
  readonly teach?: { readonly id: string; readonly text: string };
}

const WALK = { id: 'traveller-walk', text: 'WASD 移动 · Shift 奔跑' } as const;
const SPEAK = { id: 'traveller-talk', text: '遇见村民可按 T 搭话' } as const;
const CHOOSE = { id: 'traveller-choose', text: '按 J 看看两边' } as const;

/** A traveller is only shown the way to things worth seeing, in words for what can be seen. */
function travellerObjective(s: Situation, sights: Sights): Objective {
  const unseen = unseenSide(sights);
  if (!unseen) return { text: '两边都见过了 · 按 J 选择身份，或继续做旅人', target: null };
  const teach = sights.ink || sights.altar ? CHOOSE : WALK;
  const elsewhere = unseen === 'ink' ? '去看看地面发黑的地方' : '去看看有炊烟的村子';
  if (s.scene === 'city' && s.city) {
    const c = s.city;
    const here = villageControl(c).owner;
    // If the player entered the dark settlement first, notice its pool before
    // suggesting the road back to the village at the starting gate.
    if (!c.altar || (here==='ink' ? sights.ink : sights.altar)) return { text: `出村，${elsewhere}`, target: c.gate };
    return {
      text: here === 'ink' ? '村中央有一口墨池 · 走近按 T' : '去村中央看看祭坛',
      teach: here==='ink'? undefined : SPEAK,
      target: c.altar,
    };
  }
  if (!s.nextCity) return { text: `四处走走，${elsewhere}`, target: null, teach };
  const name = s.nextCity.name;
  if (unseen === 'ink')
    return { text: `前往${name || '那座村子'}，那里的地面是黑的`, target: s.nextCity, teach };
  const gate = name.endsWith('城') ? '门口' : /[村镇]$/.test(name) ? '口' : '村口';
  return { text: `去${name || '前面的'}${gate}看看`, target: s.nextCity, teach };
}

export function objective(s: Situation): Objective {
  if (s.traveller) return travellerObjective(s, s.traveller);
  if (s.drop && s.drop.ink > 0) return { text: `捡回掉落的 ${s.drop.ink} 墨`, target: s.drop };
  const ink = s.faction === 'ink';
  if (s.scene === 'city' && s.city) {
    const c = s.city;
    const friendly = villageControl(c).owner === (s.faction ?? 'villager');
    if (!friendly && c.escaping) return { text: '这里是敌方村庄 · 先从最近的村门出村', target: c.gate };
    if (c.altar === null) return {
      text: ink ? '这里没有可以相连的地方 · 出村，循着墨脉去别处' : '这里没有祭坛 · 出村去找下一座村子',
      target: c.gate,
    };
    if (friendly) {
      const site = ink ? '墨池' : '祭坛';
      if (c.threat?.count) return {
        text: defenceLabel(site, c.threat),
        target: c.threat.nearest ?? c.altar ?? c.gate,
      };
      if (s.wellEchoHint && c.well) {
        return c.deepWell
          ? {
              text: '村井可入墨境 · 去井边进入',
              target: c.well,
              teach: { id: 'well-deep', text: '靠近村井按 E 进入墨境' },
            }
          : {
              text: '村井有回声 · 去听井寻境',
              target: c.well,
              teach: { id: 'well-echo', text: '靠近村井按 E 听井' },
            };
      }
      return {
        text: ink ? '墨池仍有回应 · 出村，去找失去回应的地方' : '祭坛安稳 · 出村去找被墨漫过的村子',
        target: c.gate,
      };
    }
    if (ink) {
      // A quiet street is an invitation, not confirmation of a victory.
      if (c.waiting) return {text:'静守坛心 · 留意来路',target:null};
      if (c.threat?.count) return {
        text: c.traceSeconds ? '墨痕还在 ' + c.traceSeconds + ' 秒 · 留在坛边，逼退援手'
          : '在坛边击退守卫，让这里重新相连',
        target: c.threat.nearest ?? c.altar ?? c.gate,
        teach: { id: 'ink-assault', text: '落地后按住左键攻击' },
      };
      if (c.atCentre && c.contested) return { text: '明澜行者仍在守坛 · 等对方离开再静守', target: null };
      if (c.atCentre) return { text: '坛前无人 · 站上石台长按 T 静守 ' + QUIET_ALTAR_SECONDS + ' 秒', target: c.altar ?? c.gate };
      return {
        text: '去祭坛看看守在那里的人',
        target: c.altar ?? c.gate,
        teach: { id: 'ink-approach', text: '落地交手，尽量留在祭坛 ' + INFECTION_RADIUS + ' 米内' },
      };
    }
    if (c.liberation) {
      const p = c.liberation;
      if (!p.unlocked) {
        if (!c.nearestGuard) return {
          text: `村里暂时不见墨怪 · 先出村，稍后再来（${p.defeated}/${p.required}）`,
          target: c.gate,
        };
        return {
          text: `打退街巷里的墨怪 ${p.defeated}/${p.required}`,
          target: c.nearestGuard,
          teach: { id: 'altar-unlock', text: '按住左键攻击' },
        };
      }
      if (!p.captured) return {
        text: `打退守坛的墨怪 · 还剩 ${p.remaining} 只`, target: c.nearestGuard ?? p.altar,
        teach: { id: 'altar-assault', text: '认准头顶的朱结' },
      };
      if (c.threat?.count) return {
        text: `附近仍有墨怪 · 可长按 E ${ALTAR_REPAIR_SECONDS} 秒修好祭坛`,
        target: p.altar,
        teach: { id: 'altar-repair', text: '留意来路，在坛上站稳' },
      };
      return {
        text: `长按 E ${ALTAR_REPAIR_SECONDS} 秒修好祭坛，让村里人回家`, target: p.altar,
        teach: { id: 'altar-repair', text: '站上祭坛，保持落地' },
      };
    }
    return c.nearestGuard
      ? { text: '打退村里的墨怪', target: c.nearestGuard, teach: { id: 'attack', text: '按住左键攻击' } }
      : { text: '离开村庄，继续探索', target: c.gate };
  }
  if (ink) {
    if (s.nearbyWell?.threat.count) return {
      text: defenceLabel('墨泉', s.nearbyWell.threat), target: s.nearbyWell.threat.nearest,
    };
    const ob = s.onboarding;
    if (ob && !ob.firstInkVillage && s.nextCity) {
      if (!ob.firstInkKill) {
        return {
          text: `试身手 · 去${s.nextCity.name}击倒守卫`,
          target: s.nextCity,
          teach: { id: 'first-fight-ink', text: '左/右键攻击，落地按 G 放技能' },
        };
      }
      return {
        text: `首战 · 夺下${s.nextCity.name}化为墨池`,
        target: s.nextCity,
        teach: { id: 'first-village-ink', text: '引守卫到坛边交手，无人时也能静守接脉' },
      };
    }
    const status = s.nearbyWell ? '墨泉仍有回应 · ' : '';
    const cont = s.continent;
    if (cont && cont.goal > 0) {
      if (cont.owned >= cont.goal && cont.nextContinent) {
        return {
          text: `${status}${cont.name}墨脉已稳 · 可向${cont.nextContinent}远行`,
          target: s.nextCity,
        };
      }
      const prefix = `${cont.name} ${cont.owned}/${cont.goal} · `;
      return s.nextCity
        ? { text: `${status}${prefix}前往${s.nextCity.name}夺墨池`, target: s.nextCity }
        : { text: `${status}${prefix}沿路寻找失去回应之处`, target: null };
    }
    return s.nextCity
      ? { text: `${status}前往${s.nextCity.name}，那里失去了回应`, target: s.nextCity }
      : { text: `${status}沿路走走，去找失去回应的地方`, target: null };
  }
  const ob = s.onboarding;
  if (ob && !ob.firstVillage) {
    if (!ob.firstBattle) {
      if (ob.nearestMonster) {
        return {
          text: '试身手 · 击败附近墨怪',
          target: ob.nearestMonster,
          teach: { id: 'first-fight-villager', text: '左键攻击，右键蓄力，1–3 切换装备' },
        };
      }
      if (s.nextCity && !s.nextCity.peaceful) {
        return {
          text: `试身手 · 去${s.nextCity.name}打退墨怪`,
          target: s.nextCity,
          teach: { id: 'first-fight-villager', text: '左键攻击，右键蓄力，1–3 切换装备' },
        };
      }
    }
    if (s.nextCity && !s.nextCity.peaceful) {
      return {
        text: `首战 · 修好${s.nextCity.name}祭坛解锁滑翔`,
        target: s.nextCity,
        teach: ob.unspentPoints
          ? { id: 'first-points', text: '有属性点 · 按 Tab 强化' }
          : { id: 'first-village-villager', text: '清半数怪与守卫，长按 E 修复' },
      };
    }
  }
  const cont = s.continent;
  if (cont && cont.goal > 0) {
    if (cont.owned >= cont.goal && cont.nextContinent) {
      return {
        text: `${cont.name}已立稳 · 可向${cont.nextContinent}远行`,
        target: s.nextCity,
      };
    }
    const prefix = `${cont.name} ${cont.owned}/${cont.goal} · `;
    if (!s.nextCity) return { text: `${prefix}沿路寻找下一座村庄`, target: null };
    return {
      text: `${prefix}前往${s.nextCity.name}${s.nextCity.peaceful ? '看祭坛' : '修祭坛'}`,
      target: s.nextCity,
    };
  }
  if (!s.nextCity) return { text: '沿路探索，寻找下一座村庄', target: null };
  const action = s.nextCity.peaceful ? '看看祭坛' : '把祭坛修回来';
  return {
    text: `${s.visitedCity ? '前往' : '走进'}${s.nextCity.name}，${action}`,
    target: s.nextCity,
    teach: s.visitedCity ? undefined : { id: 'enter-city', text: '跟着箭头穿过村口' },
  };
}

const ARROWS = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'] as const;

/**
 * Arrow and distance from the player to a target, relative to where the player faces. Yaw
 * follows the camera: 0 looks towards -z, positive turns left.
 */
export function bearing(from: Point, yaw: number, to: Point): { arrow: string; metres: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const toward = Math.atan2(-dx, -dz);
  let rel = toward - yaw;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const sector = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
  return { arrow: ARROWS[sector]!, metres: Math.round(Math.hypot(dx, dz)) };
}

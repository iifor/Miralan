import { FISH_SPECIES, type FishKind } from '@/content/fish';
import { SEASONS } from '@/content/seasons';
import { SIGHTS } from '@/content/realm-sights';
import { companyPage } from './people';
import { rubbingFor } from '@/content/rubbings';
import { RUINS } from '@/content/templates';
import { chartPrint } from './atlas';
import { chartAt } from '@/world/planet/surface';
import { CONTINENTS } from '@/world/planet/geography';
import { ALTAR_REPAIR_SECONDS, liberation } from '@/world/city/liberation';
import { CAPTURE_SECONDS, INFECTION_RADIUS, QUIET_ALTAR_SECONDS } from '@/world/infection';
import type { FieldReport } from '@/world/journey';
import { frontChoices } from './guide';
import { calendarAt, calendarClock } from '@/world/climate/calendar';
import { printRelic } from './relic-prints';
import { knowsRealm, canReturn, continentCounts, CONTINENT_GOAL, type Thread } from '@/world/journey';
import { wildernessPlaceAt } from '@/world/wilderness/place-names';
import { REALMS } from '@/systems/dungeon/dungeons';
import { stories } from '@/systems/dungeon/routes';
import { names } from '@/systems/dungeon/relic';
import { knownRelics, loadInkCaptures } from '../hints';
import { letterSite, type FieldNotes } from './field';
import { riverPrint, twinPrint, fishPrint, stonePrint, springPlate, springPrint } from './print';
import { descriptions } from './springs';
import { kitePlate, windMark } from '@/content/wind-kite';
import { BRAID, WINDS, COMPASS, SKIES, windId, weave, ribbonName } from '@/world/wind-line';

import { action, escapeText } from './markup';
export { action, escapeText } from './markup';

export function leaves(f: FieldNotes) {
  const { book: b, who } = f;
  const pages: { id: Thread; name: string; note: string }[] = [
    {
      id: 'tide',
      name: b.rubbings.length === 2 ? '双鱼记水' : b.rubbings.length ? '石上鱼纹' : '井沿旧痕',
      note: b.lamp
        ? f.fullRealm
          ? '两处同明'
          : b.lamp.mode === 'home'
            ? '灯下有归处'
            : '灯已随水去'
        : b.solved
          ? '掌心有一盏灯'
          : b.rubbings.length === 2
            ? '两张拓片'
            : b.rubbings.length
              ? '半张鱼纹'
              : '沿路见闻',
    },
  ];
  if (who !== 'traveller')
    pages.push({ id: 'front', name: who === 'ink' ? '沿脉而行' : '风过村庄', note: '四洲潮线' });
  pages.push({
    id: 'light',
    name: b.errand ? '借一盏灯' : who === 'ink' ? '水下微声' : '檐下人家',
    note: b.letter?.opened
      ? '两处灯火'
      : b.letter?.to
        ? '有一封回信'
        : b.letter
          ? '捎信途中'
          : b.errand?.reply
            ? '已有回音'
            : b.errand?.at !== undefined
              ? '还欠一句回话'
              : b.errand
                ? b.errand.village
                : who === 'ink'
                  ? '墨池'
                  : '乡谈',
  });
  if (b.friends?.length) pages.push({ id: 'friend', name: '同路人', note: b.friends.length + ' 段闲话' });
  pages.push({
    id: 'fish',
    name: '游鱼小记',
    note: b.fish.length ? '画过 ' + b.fish.length + ' 种' : '水边风物',
  });
  if (f.ctx.state.discovered.length || f.canDrift || b.stones.length)
    pages.push({
      id: 'stone',
      name: b.stones.some((r) => r.light === 'both') ? '石上日月' : '旧石残纹',
      note: b.stones.length ? b.stones.length + ' 处拓印' : '旧址',
    });
  if (who !== 'traveller' || b.rubbings.length || b.springs.length || b.focus === 'spring')
    pages.push({
      id: 'spring',
      name: '泉边听潮',
      note: b.springs.length ? '走过 ' + b.springs.length + ' 处' : '循水出村',
    });
  if (b.well || b.realms.length || Object.keys(f.memories).length)
    pages.push({
      id: 'echo',
      name: '井中回声',
      note: f.marks.length ? f.marks.length + ' 道水痕' : f.fullRealm ? '灯火相传' : '听井',
    });
  return pages;
}

const fishNotes: Record<FishKind, string> = {
  minnow: '一侧身，一把碎银子就撒开了。',
  crucian: '游得慢。鳃盖一张一合，像在嚼水上的云。',
  carp: '背上那层金褐色，在阴影里也看得清。',
  trout: '背脊长着细斑。一甩尾，连急水也追不上它。',
  koi: '有人把一块花布丢进了水里。花布往上游去了。',
  mackerel: '青背横着细纹，鱼群转弯比翻书还快。',
  seabream: '鳍尖透着红，像一张被海水泡软的花笺。',
  bluefin: '深水里拖过一道长长的蓝，浪头才跟上来。',
};

function tide(f: FieldNotes, offsets: readonly number[], help: boolean) {
  const { book: b, well } = f;
  const sun = b.rubbings.find((r) => r.source === 'sun');
  const dark = b.rubbings.find((r) => r.source !== 'sun');
  const puzzle = !!sun && !!dark && !!well && !b.solved;
  const a = b.solved ? 0 : offsets[0]!,
    d = b.solved ? 0 : offsets[1]!;
  const art = b.rubbings.length ? twinPrint(!!sun, !!dark, a, d, b.solved) : riverPrint('land');
  const scraps = b.rubbings
    .map((r) => escapeText(r.place) + (r.place ? ' · ' : '') + (r.source === 'sun' ? '白鱼纹' : '墨色鱼纹'))
    .join('　　 ');
  let title = '有人在石头上画鱼',
    text = '',
    hint = '',
    actions = '',
    controls = '';
  if (!sun && !dark) {
    title = well || b.well ? '井沿上缺了一小块' : f.city ? '走进' + escapeText(f.city.name) : '路边有炊烟';
    text = b.well
      ? '井沿上的两道水痕，一道浅，一道深。摸到缺口，指尖沾了一点金粉。'
      : f.city
        ? '石板路在脚下分了岔。往村子中间走，有一口井。靠近时，井水偶尔会响。'
        : '树梢那边露出了一角屋檐。进村看看，或是先去水边走走，都来得及。';
    hint = '祭坛下有一道刻痕。地面发黑的地方也有。走近按 T 拓一张，先去哪儿都行。';
  } else if (!sun || !dark) {
    text = sun
      ? '鱼嘴张着，像咬过什么。鱼眼边有一道细细的水痕，快到纸边时断了。'
      : '鱼尾太深，指腹一抹就是一片黑。倒是眼边那道浅痕，往纸外又伸出半寸。';
    hint = sun
      ? '在地面发黑的村子，或在野外涌动的墨泉边，按 T 拓下另一道刻痕。'
      : '有炊烟的村子里，祭坛上的石头晒得发白。靠近按 T。';
  } else if (!b.solved) {
    title = '水曾经漫到哪里？';
    text = puzzle
      ? '移动两张拓片，把鱼眼对准井沿两侧的朱红缺口。'
      : '两条鱼都张着嘴，水痕却一高一低。要是有一把不会被水冲走的尺就好了。';
    hint = puzzle ? '左右选鱼，上下移一格。也可以拖动鱼纹。' : '站到任一村井边按 T，把拓片铺在井沿上。';
    if (puzzle) {
      controls =
        '<div class="tj-scales">' +
        ['白鱼', '墨纹']
          .map((name, i) => {
            const v = offsets[i]!;
            const exact = name + ' · ' + (v === 0 ? '平齐' : (v < 0 ? '高' : '低') + Math.abs(v) + ' 格');
            return `<div><button data-act="up${i}" aria-label="${name}上移">↑</button><span role="status" aria-label="${exact}">${help || v === 0 ? exact : name}</span><button data-act="down${i}" aria-label="${name}下移">↓</button></div>`;
          })
          .join('') +
        '</div>';
      actions = action('align', '压下拓纸', true);
    }
  } else {
    const lamp = b.lamp;
    title = lamp
      ? f.fullRealm
        ? '一灯分两岸'
        : lamp.mode === 'home'
          ? '灯还在井边'
          : '一盏灯顺水去了'
      : '它们衔着同一盏灯';
    text = !lamp
      ? '水痕连成一根细绳。两尾鱼各咬一端，当中托着一盏小小的纸灯。你一抬手，灯芯就亮了。'
      : f.fullRealm
        ? '井下也亮起一簇火。系灯和寻迹，如今可以同时用了。'
        : lamp.mode === 'home'
          ? '细绳绕了井栏三圈。无论走多远，低头往井里看，就认得这一点光。'
          : '灯打了个转，沿着暗河漂走。隔着石缝，还能看见它游向一座没人去过的旧址。';
    if (!lamp) {
      hint = f.fullRealm
        ? '灯火能分两簇。系灯留条归路，另一簇能引你去未访的旧址。现在走，或日后再寻都行。'
        : '系灯，日后能从别村井边回来。放入暗河，能引路去未访的旧址。随时可在井边改选。';
      if (!well) hint = '先到一口村井边。' + hint;
    } else {
      hint = f.canAnchor
        ? '归灯在' + escapeText(lamp.village) + '。旅人可从别村井边返回，入潮后两村须同属己方。'
        : '翻到旧址那一页，灯会再带一段路。';
      if (!f.fullRealm)
        hint +=
          lamp.mode === 'home'
            ? ' 放流后暂别归路，下次到井边还能改选。'
            : ' 系灯后可以循井回村，寻迹的光会先歇一歇。';
    }
    if (well) {
      if (lamp && f.canAnchor && lamp.city !== well.id) {
        if (canReturn(f.ctx.state, well.id, lamp.city))
          actions += action('recall', '回' + escapeText(lamp.village), true);
        else hint = '两村有一处已非同伴所守，暂时不能循灯返回。';
      }
      if (!lamp || lamp.city !== well.id || !f.canAnchor)
        actions += action('home', lamp && f.canAnchor ? '移灯到此井' : '系在井边', !actions);
      if (f.fullRealm && !lamp) actions += action('both', '系灯并寻迹');
      else if (!f.fullRealm && (!lamp || lamp.mode !== 'drift')) actions += action('drift', '放入暗河');
      else if (lamp && f.canDrift) actions += action('seek', '随灯寻迹', !actions);
    }
  }
  if (well && b.errand && (f.byLetter || f.recipient || (well.id === b.errand.city && !b.errand.reply))) {
    const button = f.byLetter
      ? f.homeLetterPrompt
      : f.recipient
        ? '向井水寄信'
        : b.errand.at === undefined
          ? '另看' +
            (b.errand.id === 'pool'
              ? '墨池捞起'
              : escapeText(b.errand.name) + (b.errand.joint ? '合扎' : '托付')) +
            '的纸灯'
          : '还欠一句回话';
    controls += '<div class="tj-cross">' + action('see-light', button) + '</div>';
  }
  if (well && f.fullRealm) {
    controls +=
      '<div class="tj-cross">' +
      action('see-echo', f.marks.length ? '循水痕 · 井中回声' : '留一道水痕 · 井中回声') +
      '</div>';
  }
  if (sun && !dark) controls += '<div class="tj-cross">' + action('see-spring', '去野外找墨泉') + '</div>';
  return {
    title,
    text,
    hint,
    fixedHint: !!well && b.solved,
    art,
    actions,
    controls,
    caption: puzzle ? '' : scraps,
    puzzle,
  };
}

function paperLight(f: FieldNotes) {
  const e = f.book.errand,
    w = f.well;
  const ink = f.who === 'ink';
  const art = riverPrint(
    !e ? (ink ? 'pool' : 'voices') : e.at === undefined ? 'lantern' : e.at === 'well' ? 'light' : 'gate',
  );
  const earlier = f.book.invitedBy;
  if (!e && earlier && !ink)
    return {
      art,
      title: '还没应下的事',
      text:
        escapeText(earlier.village) +
        '的' +
        escapeText(earlier.name) +
        '问我，愿不愿帮忙挂一盏灯。我没接，先往前走了。',
      hint: '可以再和那人说说话。碰见别的村民，聊过两句，也能请对方和你一起扎灯。',
    };
  if (!e)
    return {
      art,
      title: ink ? '墨池里有动静' : '檐下有人',
      text: ink
        ? '一缕细流在石头下打转，像在等着什么。'
        : '田里的活计一收，街上就热闹起来。有人赶路，也有人肯停一停。',
      hint: ink
        ? '在墨池旁站稳，按 T 听一听。'
        : '靠近空闲的居民，轻按 T 搭话。遇见赶路的人，也可以停下脚步，长按 T 同行。白天街上人多。',
    };
  const name = escapeText(e.name),
    place = escapeText(e.village);
  const town = f.errandTown;
  const where =
    e.at === 'well'
      ? '井边'
      : e.at !== undefined && town
        ? letterSite(town, e.at)
        : e.door
          ? escapeText(e.door)
          : '村门边';
  const local = e.city === w?.id;
  const gate = f.gate;
  const controls = w
    ? '<div class="tj-cross">' + action('see-tide', f.book.solved ? '照看井灯' : '细看井沿刻痕') + '</div>'
    : '';
  if (e.reply) {
    const ending =
      e.reply === 'water'
        ? '朝井里说了一句话。水下那盏灯轻轻晃了两晃。'
        : e.reply === 'neighbour'
          ? (e.answeredBy === e.name ? '另一位' : '') +
            (e.answeredBy ? escapeText(e.answeredBy) : '有人') +
            (e.id === 'pool' ? '答应替我到墨池边喊一声。' : '替我捎话给' + name + '。') +
            (e.at === 'well' ? '那天打上来的每桶水里，都有一小片灯火。' : '过门的人，都会伸手碰一下灯穗。')
          : e.id === 'pool'
            ? e.at === 'well'
              ? '水下的灯火轻轻碰了一下灯底。'
              : '一声在门外，一声在门里。水流接上了。'
            : e.joint
              ? e.at === 'well'
                ? '井里映着一方一圆。水桶才下去，方的也圆了。'
                : '一方一圆，两扇纸窗。人从门下走过，像带着个月亮。'
              : e.at === 'well'
                ? '井上有盏灯，井下也有一盏。风一吹，底下那盏就跑了。'
                : '有人进门时拨了一下灯穗。原来那是在报平安。';
    if (f.book.letter || f.byLetter) return correspondence(f, place, where, ending, controls);
    return {
      art,
      title: place + '的灯还亮着',
      text: ending,
      hint:
        (e.joint ? '我和' + name + '合扎的灯' : e.id === 'pool' ? '我捞起的纸灯' : name + '托来的纸灯') +
        '留在了' +
        place +
        '的' +
        where +
        '。再路过时，看看灯穗上系着什么。',
    };
  }
  if (e.at !== undefined)
    return {
      art,
      title: '还欠一句回话',
      text: '灯挂在' + place + '的' + where + '。有风吹过，纸面沙沙响。',
      hint:
        (ink
          ? '回到' + place + '的墨池，听听水声。'
          : '找到' + (e.id === 'pool' ? '村里人' : name) + '，也可请邻居转告。先聊一句，再按 T 捎话。') +
        '还可以把话留在这座村子的井里。',
      controls,
      actions:
        (local ? action('answer', '向井水捎话', true) : action('to-well', '去井边')) +
        action('to-voice', ink ? '去墨池回话' : '找人回话', !local),
    };
  return {
    art,
    title: '一盏灯，挂在哪儿好？',
    text:
      e.id === 'pool'
        ? '池底的纸灯浮上来，两根灯穗各指一个方向。'
        : e.joint
          ? '我邀' + name + '一起扎了盏纸灯。我剪个圆，' + name + '剪个方。灯一亮，两片剪纸就挨在了一起。'
          : name + '递来一盏纸灯。「挂在村口，晚归的人认得路。要是挂在井边……我娘从前总挂在井边。」',
    hint: '在' + place + '任一村门旁按 T 挂灯，也可在村井边按 T。只有这一盏，选好就留在那里。',
    controls,
    actions: local
      ? action('hang', '留在这口井边', true) + action('to-gate', '先去门边看看')
      : gate !== undefined && town
        ? action('gate', '挂在' + letterSite(town, gate), true) + action('to-well', '先去井边看看')
        : action('to-gate', '去村门') + action('to-well', '去井边'),
  };
}

function correspondence(f: FieldNotes, place: string, where: string, ending: string, cross: string) {
  const b = f.book,
    e = b.errand!,
    a = b.letter;
  const home = place + '的' + where;
  const request =
    e.id === 'pool'
      ? '我这里的水涨了两寸。你那头，可曾漫过井沿？'
      : e.at === 'well'
        ? '我们这儿的井底多了一盏灯。你们打水的时候，桶里有什么？'
        : '我们这里走夜路的人，看见门边的灯就认得家。你们呢？';
  if (!a && !f.picking) {
    const paintings = f.enclosures('fish'),
      prints = f.enclosures('stone'),
      knots = f.enclosures('knot');
    const fish = FISH_SPECIES.find((s) => s.key === paintings[0]?.fish);
    const add =
      (fish
        ? action(
            'carry-fish',
            paintings.length > 1 ? '挑一幅鱼画' : paintings[0]?.gold ? '夹金边鱼画' : '夹一幅鱼画',
          )
        : '') +
      (prints.length ? action('carry-stone', prints.length > 1 ? '挑一张石拓' : '附一张石拓') : '') +
      (knots.length
        ? action('carry-knot', knots.length > 1 ? '挑一段风绦' : '系一段' + ribbonName(knots[0]!.tie!))
        : '');
    return {
      art: riverPrint(e.at === 'well' ? 'light' : 'gate'),
      title: '灯穗上系着一封信',
      text: '「' + request + '」',
      controls: '<div class="tj-mail-memory">' + ending + cross + '</div>',
      fixedHint: true,
      hint:
        '信封没写名字。带到别村，再挑收信人。' +
        (fish && paintings.length === 1 ? '画夹里有一张' + fish.name + '。' : ''),
      actions: action('carry-plain', add ? '只带信' : '捎上这封信', true) + add,
    };
  }
  const choices = f.picking && f.enclosures(f.picking.kind);
  const letter = a ?? choices?.[f.picking!.index] ?? {};
  const fish = FISH_SPECIES.find((s) => s.key === letter.fish);
  const site = letter.stone && f.site(letter.stone);
  const spec = site && rubbingFor(site.template);
  const tie = letter.tie;
  const enclosure = fish
    ? fish.name + (letter.gold ? ' · 灯下描金' : '小绘')
    : spec
      ? '石拓「' + spec.both.title + '」'
      : tie !== undefined
        ? '笺上系着' + ribbonName(tie)
        : letter.stone
          ? '石拓「日月合印」'
          : '素笺一纸';
  const art = fish
    ? fishPrint(fish.key, letter.gold)
    : spec
      ? stonePrint(spec, 'both')
      : tie !== undefined
        ? kitePlate(tie === BRAID ? weave(b)[0]! : Math.floor(tie / 2), tie === BRAID ? weave(b) : [])
        : riverPrint(letter.stone ? 'stone' : 'post');
  if (!a) {
    const pick = f.picking!;
    const title = fish ? '哪一尾鱼替我捎信？' : tie !== undefined ? '把哪阵风系在信上？' : '挑一张日月合印';
    const memory = fish && b.glints?.find((g) => g.fish === fish.key);
    const breeze = tie !== undefined && b.winds.find((w) => windId(w) === tie);
    const detail = memory
      ? escapeText(memory.place) +
        '，' +
        SEASONS[memory.season]!.name +
        (memory.night ? '夜' : '日') +
        '的荷灯下。'
      : fish
        ? fishNotes[fish.key]
        : spec
          ? spec.both.finding
          : letter.stone
            ? '纸上两层墨，一层深，一层浅。'
            : breeze
              ? escapeText(breeze.place) + ' · 风往' + COMPASS[breeze.direction] + '。'
              : '四道颜色，照着遇见它们的次序编在一起。';
    return {
      title,
      art,
      caption: `<div class="tj-index tj-picker">
       <button data-act="previous-slip" aria-label="上一件">‹</button>
       <span aria-live="polite">${enclosure}　${pick.index + 1} / ${choices!.length}</span>
       <button data-act="next-slip" aria-label="下一件">›</button></div>`,
      text: detail,
      hint:
        '封好信，就带这件出发。' +
        (fish ? '领路的纸鱼照旧。' : tie !== undefined ? '身上的风绦照旧。' : '拓片的底稿还在手记里。'),
      fixedHint: true,
      actions: action('seal-slip', '封好信', true) + action('leave-slip', '换件别的'),
    };
  }
  const to = a.to;
  const history =
    '<details class="tj-history"><summary>当时的灯</summary><p>' +
    (e.joint ? '和' + escapeText(e.name) + '合扎的灯，一方一圆。' : '') +
    ending +
    '</p></details>';
  if (!to) {
    const next = f.recipient;
    const invitation =
      next?.id === 'pool'
        ? '一缕细流缠住了信角。'
        : next?.id === 'well'
          ? '水面空出一小块，恰好放得下一封信。'
          : next
            ? escapeText(next.name) + '停下来，把手在衣襟上擦了擦。'
            : '';
    return {
      art,
      title: next ? '把信留在' + escapeText(next.village) + '？' : '一封没写去处的信',
      caption: enclosure + '　·　来自' + home,
      text: '「' + request + '」' + (invitation ? '<br>' + invitation : ''),
      controls: cross,
      hint: next
        ? '只有这一封。若想再走走，合上手记就好。'
        : '到另一座村子按 T，把信交给' +
          (f.who === 'ink' ? '墨池' : '路过的村民') +
          '，或托给井水。纸鱼只认得一条近路，你也可以选别的村子。',
      actions: next
        ? action(
            'deliver',
            next.id === 'pool'
              ? '留给墨池'
              : next.id === 'well'
                ? '托给井水'
                : '交给' + escapeText(next.name),
            true,
          ) + action('close', '先收起来')
        : '',
    };
  }
  const name = to.id === 'well' ? '井水' : to.id === 'pool' ? '墨池' : escapeText(to.name);
  const recipient = escapeText(to.village) + '的' + name;
  const onWater = to.id === 'well' || to.id === 'pool';
  const time = SEASONS[to.season]!.name + (to.night ? '夜' : '昼');
  const passage = f.letterPassage;
  if (!a.opened)
    return {
      art: riverPrint('post'),
      title: '带回一封信',
      text:
        recipient +
        '收下了信。' +
        (onWater ? '纸沉了下去，浮上来时，已经换了另一道折痕。' : '「先别拆。回去，把信纸对着那盏灯。」'),
      caption: time + '　·　' + enclosure,
      hint: f.byLetter
        ? '把纸举到灯前，折痕里隐隐透出几行字。'
        : '回到' + home + '，借挂灯的光拆信。' + (passage ? '井水还记得回去的路。' : ''),
      controls: cross,
      actions: f.byLetter
        ? action('unfold', '对着灯拆信', true)
        : (passage
            ? f.well
              ? action(passage, '循井回' + place, true)
              : action('reply-well', '去井边走水路', true)
            : '') + action('reply-road', passage ? '沿路走回去' : '寻路回灯下', !passage),
    };
  const opening = fish
    ? a.gold
      ? '你画的' + fish.name + '，金边蹭在信纸上了。我沿着金线折了一条小鱼。'
      : '你画的' + fish.name + '，游到纸背去了。我照着折了一条小的。'
    : letter.stone
      ? '你送来的石拓，翻个面，还有石头的凹痕。我沿着凹痕折了一条鱼。'
      : tie !== undefined
        ? '拆信时，风从结里跑了出来。我把它系在一条纸鱼的尾巴上，托它回去找你。'
        : '我把空出来的半幅纸折成了鱼。';
  const answer =
    e.id === 'pool'
      ? to.id === 'pool'
        ? '这里也涨了两寸。两处水，竟用得上同一把尺。'
        : to.id === 'well'
          ? '还差一指。水面一晃，刚好碰到井沿的缺口。'
          : '离井沿还差一掌。今早我把井绳打的结往上挪了两寸。'
      : to.id === 'well'
        ? e.at === 'well'
          ? '桶里有个弯月亮。有人来打水，它就碎成了一捧。'
          : '过门时我只能听见脚步。今夜多了一片摇摇晃晃的灯影。'
        : to.id === 'pool'
          ? e.at === 'well'
            ? '池心也亮了一下。水纹散到岸边，亮光还在。'
            : '从前只认得脚步，今晚多认得了一盏灯。'
          : e.at === 'well'
            ? to.night
              ? '那晚我提起来一颗星星。刚要给你看，桶一晃，就成了一百颗。'
              : '我打上来半棵树。风一吹，叶子就铺满了水面。'
            : to.night
              ? '我听脚步。我们家门口有一块松砖，每个回来的人都会踩上去。'
              : '我们认晒衣绳。别人家的衣裳收了，我们家总要留件白的。';
  return {
    art: riverPrint('paired'),
    title: '回信要对着灯看',
    caption:
      time +
      '　·　' +
      (to.id === 'well' ? '从' + escapeText(to.village) + '井里捎来的回信' : recipient + '的回信'),
    text: '「' + answer + opening + '」',
    hint: '再循一条线索，看看纸鱼身边。',
    controls: history + cross,
    actions: action('pair', a.paired ? '收起小纸鱼' : '让小纸鱼同行', true) + action('close', '收好信'),
  };
}

function waterway(f: FieldNotes) {
  const marks = f.marks;
  if (!marks.length) return '';
  const well = f.well;
  const stations = marks
    .map((m) => {
      const here = well?.id === m.city;
      const ready = well && !here && f.canAnchor && canReturn(f.ctx.state, well.id, m.city);
      const name = escapeText(m.village);
      const caption = here
        ? '脚下的井'
        : !well
          ? REALMS[m.realm]!.name
          : !f.canAnchor
            ? '待点灯'
            : ready
              ? '循井回去'
              : '水路不通';
      const stamp = `<i>${printRelic(m.realm, 2)}</i><strong>${name}</strong><small>${caption}</small>`;
      return ready
        ? `<button type="button" data-act="sail-${m.realm}" aria-label="循井回${name}">${stamp}</button>`
        : `<span${here ? ' aria-current="location"' : ''}>${stamp}</span>`;
    })
    .join('');
  return `<div class="tj-waterway" role="group" aria-label="留过水痕的村井">
    <svg viewBox="0 0 600 50" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 30Q28 38 76 28C198 3 201 45 292 26S435 7 510 27T600 17" />
      <path d="M47 37Q77 29 123 28T235 36M272 34Q309 25 328 23T398 15M489 29q35 16 87 7" />
    </svg>${stations}</div>`;
}

function echoes(f: FieldNotes) {
  const records = f.memories,
    marks = f.marks,
    well = f.well,
    state = f.ctx.state;
  const known = REALMS.map((_, i) => i).filter((i) => records[i] || f.book.realms.includes(i));
  const here = marks.find((m) => m.city === well?.id);
  // An earlier world checkpoint can temporarily lack a milestone that is
  // already in the personal notebook. Preserve its seal without naming it.
  const occupied = well && !here && f.book.marks.some((m) => m.city === well.id);
  const coda = marks.length === 3;
  const open =
    f.unreadSight ??
    (coda ? undefined : (here?.realm ?? f.lastEcho ?? known.find((i) => !knowsRealm(state, i)) ?? known[0]));
  const entries = known
    .map((i) => {
      const r = REALMS[i]!,
        rec = records[i],
        mask = knownRelics(rec);
      const notes = stories[i]!.map((s, j) =>
        mask & (1 << j) ? `<p>${printRelic(i, j)}<span><b>${names[i]![j]}</b>　${s}</span></p>` : '',
      ).join('');
      const mark = marks.find((m) => m.realm === i);
      let details = '';
      let buttons = well ? action('hear-' + i, '听这一境') : '';
      if (!knowsRealm(state, i)) {
        if (rec?.relics && !mask) details = '旧纸上的字迹漫漶了。再见一次，才能描出原样。';
        else if (rec?.relics === 3) details = '三件残忆都在。再点亮三灯，带它们走过归门。';
        else if (!notes) details = '这里还没有留下拓印。';
      } else {
        if (mark) {
          const role = { traveller: '旅人', villager: '明澜', ink: '玄墨' }[mark.who];
          details = `${SEASONS[mark.season]!.name}${mark.night ? '夜' : '昼'}，以${role}之身在${escapeText(mark.village)}留下的水痕。`;
          const first = f.book.firstMarks?.find((m) => m.realm === i);
          if (first && first.city !== mark.city && state.cities.has(first.city))
            details += '最初，这道水痕在' + escapeText(first.village) + '。';
          if (well && well.id !== mark.city && f.canAnchor && !canReturn(state, well.id, mark.city))
            details += '有一处村井已不在同伴手中。';
        } else
          details = here ? '这口井已经有记号了。另选一座村庄吧。' : '在任一村井边，能为这一境留一道水痕。';
        if (well && !here && !occupied)
          buttons += action('etch-' + i, mark ? '将水痕移来此井' : '在此井留痕');
      }
      const count = rec?.relics ?? 0;
      const scene = f.book.sights?.includes(i) ? SIGHTS[i] : undefined;
      if (scene && mark) details += scene.water;
      const line = mark ? escapeText(mark.village) : rec?.cleared ? '三灯已明' : '';
      return `<details name="tj-realms" data-realm="${i}"${open === i ? ' open' : ''}>
      <summary><strong>${r.name}</strong><small>${line ? line + ' · ' : ''}${count} / 3</small></summary>
      ${scene ? '<blockquote class="tj-sight"><b>' + scene.name + '</b>　' + scene.line + '</blockquote>' : ''}${notes}
      ${details ? '<div class="tj-date">' + details + '</div>' : ''}
      ${buttons ? '<div class="tj-echo-buttons">' + buttons + '</div>' : ''}</details>`;
    })
    .join('');
  let end = '';
  if (coda) {
    const trace = f.book.firstMarks;
    const original = trace?.length === 3 && trace.every((m) => state.cities.has(m.city)) ? trace : marks;
    const first = original[0]!,
      last = original[2]!;
    const image = [
      '水下传来一声铃响。洞里那只铜铃，明明连铃舌也没有。',
      '日轮上没刻完的那一刀，竟在水里接上了。',
      '水面上多了一双湿脚印，踮着脚尖，走过了三口井。',
    ][first.realm];
    end =
      '第一道水痕，留在' +
      escapeText(first.village) +
      '的' +
      SEASONS[first.season]!.name +
      (first.night ? '夜' : '日') +
      '。在' +
      escapeText(last.village) +
      '刻下第三道时，' +
      image;
  }
  const hint = occupied
    ? '这口井上已有一道暂时辨不出的旧痕。去另一口空井留痕吧。'
    : f.fullRealm
      ? f.canAnchor
        ? '一井一痕。站在另一座村子的井边，可以循水痕回去。'
        : '水痕留在石上，井灯才能照出回去的路。'
      : '在村井边按 E 听井，深井用 F。再听可换一处回声，H 收起罗盘。' +
        (entries ? '同一境的残忆可以分几趟找。三灯齐明后，从归门出来。' : '');
  return {
    title: coda ? '三口井，同一条河' : '井里还有回声',
    art: entries ? '' : riverPrint('echo'),
    text: coda ? end : entries ? '' : '石子落了很久。传回来的声音却像是从远处来的。',
    hint,
    controls: waterway(f) + '<div class="tj-memories">' + entries + '</div>',
    actions: well
      ? action('listen', '听井寻境', true) + action('see-tide', f.book.solved ? '照看井灯' : '细看井沿')
      : '',
  };
}

const textForStone = (f: FieldNotes) => {
  const current = f.stone;
  const archive = f.book.stones;
  const rubbed =
    archive.find((r) => r.id === f.reading) ?? archive.find((r) => r.id === current?.id) ?? archive.at(-1);
  const site = rubbed && f.site(rubbed.id);
  if (!site || !rubbed)
    return {
      art: riverPrint('stone'),
      title: '石上的浅纹',
      text: '路边有些青石，日头越好，越看不清上头刻了什么。',
      hint: '在遗迹里找一块低矮的青石板。靠近后停下，按 T 拓印。',
    };
  const name = RUINS[site.template]!.name;
  const spec = rubbingFor(site.template);
  const { title, detail } = spec[rubbed.light];
  const here = current?.id === rubbed.id;
  const done = rubbed.light === 'both';
  const [realm, memory] = spec.match;
  const connected = done && !!(knownRelics(f.memories[realm]) & (1 << memory));
  let actions = '';
  let hint = done
    ? connected
      ? '「' + names[realm]![memory] + '」　' + spec.postscript
      : '同一块石头，日光和月光各拓下一半。'
    : here && !f.waiting
      ? '光线变了，现在可以再拓一张。'
      : '等到' + (rubbed.light === 'sun' ? '日落后' : '天亮后') + '再看这块石头，按 T 拓下另一半。';
  if (here && f.waiting && !f.ctx.net) {
    actions = action('rest', f.night ? '歇到日出' : '歇到日落', true);
    hint += ' 也可留在这里歇脚。';
  }
  if (!here) actions += action('revisit-' + rubbed.id, '重访此处', true);
  if (f.canDrift) actions += action('seek', '去别处寻迹', !actions);
  const label =
    (rubbed.light === 'both' ? '日月合印' : rubbed.light === 'sun' ? '日拓' : '夜拓') + ' · ' + name;
  const caption =
    archive.length > 1
      ? `<div class="tj-index">
    <button data-act="older" aria-label="上一张石拓">‹</button>
    <span>${label}　${archive.indexOf(rubbed) + 1} / ${archive.length}</span>
    <button data-act="newer" aria-label="下一张石拓">›</button>
  </div>`
      : label;
  return { art: stonePrint(spec, rubbed.light), title, text: detail, hint, caption, actions };
};

function reportDate(row: { season?: number; night?: boolean }) {
  return row.season === undefined ? '那时' : SEASONS[row.season]!.name + (row.night ? '夜' : '昼');
}

function returnLine(row: FieldReport) {
  const after = row.after;
  if (!after) return '';
  const same = row.owner === after.owner;
  const ink = after.owner === 'ink';
  if (row.vigil && same)
    return (
      reportDate(after) + (after.revisited ? '重访，' : '再看时，') + '池沿的金漆还在。数了一遍，正好八点。'
    );
  if (!after.revisited && same)
    return ink ? '俯身细看，水面映着自己的脸。' : '俯身细看，鱼眼里映着一点灯火。';
  return (
    reportDate(after) +
    (after.revisited ? '重访，' : '再看时，') +
    (ink
      ? same
        ? '指尖碰了碰水，墨莲跟着晃了两下。'
        : '莲叶铺满了原来落脚的石阶。'
      : same
        ? after.night
          ? '隔着几条巷子，仍能看见坛上的光。'
          : '手挡住日头，才看清坛上的那点光。'
        : '墨池不见了。又能走上那几级石阶了。')
  );
}

function villageHistory(f: FieldNotes) {
  const { state, player, wilderness, cities } = f.ctx;
  const reports = [...f.book.entries].reverse();
  if (!reports.length) return '';
  const seen = new Set<string>();
  const p = player.position;
  const rows = reports
    .map((row) => {
      const { city, village, owner, outcome } = row;
      const known = state.cities.get(city);
      const changed = known && (known.completed || known.peaceful) !== (owner === 'villager');
      const first = !seen.has(city);
      seen.add(city);
      const e = first && cities.entranceOf(city);
      const local = e && (!wilderness.planet || chartAt(e.x, e.z) === chartAt(p.x, p.z));
      const status = known
        ? (changed ? '已易主 · ' : '') + (known.completed || known.peaceful ? '明澜驻守' : '玄墨驻守')
        : '待重访';
      const label = owner === 'ink' ? '祭坛沉入墨池' : '祭坛重燃';
      const from =
        outcome === 'observed'
          ? '途经'
          : outcome === 'victory'
            ? row.vigil
              ? '静守'
              : owner === 'ink'
                ? '接脉'
                : '修坛'
            : '失守';
      const old = reportDate(row) + ' · ' + from + '　' + label;
      const link = !first
        ? ''
        : local
          ? '<button data-act="go-visit-' +
            city +
            '" aria-pressed="' +
            (f.book.crossing?.aim === 'visit' && f.book.crossing.city === city) +
            '">' +
            (f.city?.layout.id === city ? '到坛边对照' : '重访' + escapeText(village)) +
            ' ↗</button>'
          : e
            ? '<small>需先跨洲</small>'
            : '';
      return (
        '<div class="tj-record"><section><strong>' +
        escapeText(village) +
        '</strong>　' +
        old +
        (row.after ? '<p>' + returnLine(row) + '</p>' : '') +
        (first ? '<small>如今　' + status + '</small>' : '') +
        '</section>' +
        link +
        '</div>'
      );
    })
    .join('');
  return (
    '<div class="tj-memories"><details' +
    (f.readingReport ? ' open' : '') +
    '><summary>村庄旧记<small>近 ' +
    reports.length +
    ' 则</small></summary>' +
    rows +
    '</details></div>'
  );
}

function frontier(f: FieldNotes) {
  const ink = f.who === 'ink';
  const { state, wilderness, player, cities } = f.ctx;
  const counts = continentCounts(state, wilderness.planet, loadInkCaptures(f.key));
  const region = wilderness.planet?.region(player.position.x, player.position.z);
  const recent = [...f.book.entries].reverse();
  const report = f.readingReport && recent.find((row) => row.city === f.readingReport);
  const held = region ? (counts.get(region.name) ?? 0) : 0;
  const pin = f.focus === 'front' ? f.book.crossing : undefined;
  const here = f.city?.layout.id;
  const story = recent.find((row) => row.city === here);
  const ferry = !pin && f.ctx.scenes.ferry;
  const lead = pin?.aim === 'contest' ? pin.city : here;
  const saved = lead && state.cities.get(lead);
  const layout = lead && cities.byId(lead);
  const battle = layout && saved && !saved.peaceful && !saved.completed && !ink && liberation(layout, saved);
  const inkStep =
    '在坛边 ' +
    INFECTION_RADIUS +
    ' 米内击倒本村守卫，墨痕能留 ' +
    CAPTURE_SECONDS +
    ' 秒。四周无人，墨就会漫开。也可以等街上安静，站上祭坛长按 T 静守 ' +
    QUIET_ALTAR_SECONDS +
    ' 秒。不必追进屋里。';
  const brightStep = battle
    ? escapeText(layout.name) +
      ' · ' +
      (!battle.unlocked
        ? '街巷里还要打退 ' + (battle.required - battle.defeated) + ' 只墨怪，才轮到守坛的那一队。'
        : !battle.captured
          ? '守坛的墨怪还剩 ' + battle.remaining + ' 只。'
          : '守坛的都退了。留意街上的墨怪，站上祭坛长按 E ' + ALTAR_REPAIR_SECONDS + ' 秒。')
    : '先打退村里一半的墨怪，再清掉守坛的三只。站上祭坛长按 E 修好它。';
  const all = region && CONTINENTS.every(({ name }) => (counts.get(name) ?? 0) >= CONTINENT_GOAL);
  const progress =
    held >= CONTINENT_GOAL && !pin && !battle
      ? all
        ? ink
          ? '四洲的脉都应了一声。哪一处，你还想再听听？'
          : '四洲都亮起了灶火。想回哪一户吃碗热饭？'
        : (ink ? '这一带的脉连上了。' : '这一带已有三处灶火亮着。') + '从大城传送阵可以去别洲看看。'
      : '';
  const entries = frontChoices(f)
    .map((o) => {
      const chosen = pin?.city === o.city && pin?.aim === o.aim;
      const label = o.aim === 'gate' ? '跨洲' : ink ? '接脉' : '修坛';
      const known = state.cities.get(o.city);
      const resume =
        !ink && o.aim === 'contest' && known && (known.altarGuards || known.defeated.includes(1));
      const purpose = chosen
        ? here === o.city
          ? '已抵达'
          : '正前往'
        : resume
          ? '接着打'
          : o.large
            ? '大城'
            : '村镇';
      return (
        '<button data-act="go-' +
        o.aim +
        '-' +
        o.city +
        '" aria-pressed="' +
        chosen +
        '"><small>' +
        label +
        '　' +
        o.distance +
        '</small><b><span data-town="' +
        o.city +
        '">' +
        escapeText(o.name) +
        '</span> ↗</b><small>' +
        purpose +
        '</small></button>'
      );
    })
    .join('');
  const lesson = battle && !battle.captured ? '已打退的算数，没倒下的歇够了会回血。' : '';
  const settled =
    story && !pin && story.owner === f.who && saved && (saved.completed || saved.peaceful) === !ink;
  const other = settled
    ? '<div class="tj-cross">' +
      action('see-light', ink ? '听听池底' : '去巷里看看') +
      action('see-spring', '去村外巡泉') +
      (f.book.well || f.book.realms.length || Object.keys(f.memories).length
        ? action('see-echo', '去井边听回声')
        : '') +
      '</div>'
    : '';
  const controls =
    other +
    (entries ? '<div class="tj-roads" role="group" aria-label="选择去处">' + entries + '</div>' : '') +
    paperLinks(f, false) +
    villageHistory(f);
  // No generic pin here. Without a specific place a pin could silently
  // fall through to the nearest unrelated suggestion (for example a well).
  const actions =
    (entries ? action('pick-road', pin ? '换个去处' : '选个去处', !pin) : '') +
    (f.focus === 'front'
      ? action('auto', pin ? '收起路线' : '随行指引')
      : !entries
        ? action('close', '收好洲图')
        : '');
  const visit = pin?.aim === 'visit' && recent.find((row) => row.city === pin.city);
  const rest = settled
    ? ink
      ? story.vigil
        ? story.listened
          ? '石台沉下去，金漆却留了下来。下次路过，数数还在不在。'
          : '池沿一圈金漆，按 T 碰一碰。'
        : story.listened
          ? '脚步声散了。去看看附近的墨泉，或留在这里等一阵。'
          : '在墨池边俯下身，听听水里有没有人应声。'
      : f.night
        ? '今夜留在井边，等一等第一缕炊烟。'
        : '走进巷子，和回来的人打个招呼吧。'
    : '';
  const instruction = visit
    ? (visit.city === here ? '走到坛边' : '回' + escapeText(visit.village) + '的坛边') + '，按 T 对照旧记。'
    : pin?.aim === 'gate'
      ? pin.city === here
        ? '走上高柱围成的石台，长按 E 看看渡口。'
        : '到高柱下的传送阵长按 E，自己选一处落脚。'
      : ferry
        ? '渡灯还亮着，附近的' + (ink ? '守卫' : '墨怪') + '不会追你。灯边长按 E 换乘。出手或走远，灯就熄了。'
        : progress || rest || (ink ? inkStep : brightStep);
  return {
    actions,
    art: region ? chartPrint(wilderness.planet!, player.position, counts, region.name) : riverPrint('front'),
    title: report
      ? (report.after?.revisited ? '再到' : '此刻的') + escapeText(report.village)
      : ferry
        ? escapeText(ferry.name) + '外的渡灯'
        : pin?.aim === 'gate'
          ? '高柱下的路通向远方'
          : settled
            ? escapeText(story.village) + (ink ? '有了回应' : '又亮了灯')
            : ink
              ? '一条脉，要有回音'
              : '让村里人有路回家',
    text: report
      ? reportDate(report) +
        '，这里的' +
        (report.owner === 'ink' ? '祭坛沉进了墨池。' : '祭坛重新亮了。') +
        returnLine(report)
      : instruction,
    hint:
      lesson +
      (region
        ? (ink ? '只记我见过接通、如今仍有回应的村庄。' : '只记修好且仍亮着的祭坛。') +
          '每洲三处，易主后会变。'
        : '村庄易主，潮线也会跟着移。') +
      (entries ? '图上量到村界，纸鱼带你走的是街巷。' : ''),
    controls,
  };
}

function springPage(f: FieldNotes) {
  const walk = f.spring,
    selected = f.focus === 'spring';
  const notes = [...f.book.springs].reverse();
  const preview = notes.find((row) => row.well === walk.preview);
  const saved = preview ?? walk.record ?? (!selected ? notes[0] : undefined);
  const browsing = !!preview && preview.well !== walk.target?.id;
  const current = walk.local;
  const ink = f.who === 'ink',
    visitor = f.who === 'traveller';
  const state = walk.reading;
  const same = !browsing && saved && saved.reading === state;
  const p = f.ctx.player.position;
  const live = walk.target && !f.city && Math.hypot(p.x - walk.target.x, p.z - walk.target.z) < 30;
  const memory =
    saved &&
    reportDate(saved) +
      ' · ' +
      escapeText(saved.place) +
      '　' +
      (saved.first ? descriptions[saved.first] + ' → ' : '') +
      descriptions[saved.reading];
  const arrival = !browsing && selected && live && !same;
  const quiet = !browsing && selected && !walk.searching && !walk.target;
  const title = quiet
    ? '只听见风声'
    : saved
      ? { seeping: '石缝里有墨', clear: '花开过石缝', dry: '水退到哪里去了', held: '岸上多了一圈脚印' }[
          saved.reading
        ]
      : '风里夹着一点水声';
  const lead = ink
    ? '从水声最闷的地方找起。若是岸上有人把守，等他们散了，再听泉底。'
    : visitor
      ? '顺着水声找一圈深色的石头。站在岸上就能看清，不必涉水。'
      : '只要墨泉还在涌，附近的墨怪就可能再回来。出去看看，也可以先留在村里。';
  const collected =
    saved?.reading === 'clear'
      ? '还是那块石头，石缝里却挤出了一朵花。弯腰再看，花已经围了岸边一圈。'
      : saved?.reading === 'held'
        ? '脚印从水边一直延伸到路上，有几串还沾着湿泥。'
        : saved?.reading === 'dry'
          ? '泥底裂成一片片，像谁把一捧旧瓦摔在这里。'
          : saved?.reading === 'seeping'
            ? '黑水从石缝里挤出来，细细地分成几股，往草根底下钻。'
            : '';
  const text = arrival
    ? '就在眼前了。绕到岸上，按 T 把这一刻记下来。'
    : quiet
      ? f.book.stream?.well
        ? '这条水路走不到旧泉。看看自己是不是换了洲。'
        : f.book.stream?.avoid
          ? '除了刚才那一口，这一带暂时听不到别的水声。'
          : current
            ? '村边这会儿很静。去更远的地方试试，也可以回井边。'
            : '换一处地方，再听一听。'
      : collected || lead;
  let caption =
    memory ?? (walk.searching ? '正听水声…' : selected && walk.target ? '沿这条线索走到岸边' : '');
  if (current && !visitor && !browsing) {
    const rest = current.guarded ? ' · 两次出动至少相隔 ' + current.minutes + ' 分钟' : '';
    caption +=
      (caption ? '<br>' : '') + escapeText(current.name) + '周围　' + current.alive + ' 口泉在涌' + rest;
  }
  const how = browsing
    ? '纸上记的是上次落笔时的样子。重访才能知道今天的水色。'
    : quiet
      ? '换个地方再寻。想看走过的那一口，也可以从泉记里重访。'
      : same && state === 'clear'
        ? saved.first
          ? '在两张泉记里找找石鱼。水色变了，鱼头还朝着原来的方向。'
          : '泉记里画着一尾小鱼，回头找一找它蹲在哪块石头上。'
        : same && state === 'dry'
          ? '泉水受附近村庄影响，眼下已经干涸。以后可以再来。'
          : same && state === 'held' && !ink
            ? '岸边有人看守，暂时无法净化。换一口泉看看吧。'
            : visitor
              ? '在岸边按 T 拓墨纹或留泉记。站进泉心前，先看看水边的字。'
              : ink
                ? '安静时在岸上按 T 留泉记。若有人守泉，击倒所有守泉人可解围。'
                : '岸上按 T 留泉记。守泉的墨怪都退了，靠近水边按 E 可以净化。走入泉心长按 E 会转入玄墨。';
  const hint =
    how +
    (current?.guarded && !visitor && !browsing ? '村庄周围的涌泉越少，下次出动的间隔越长，最多算三口。' : '');
  const another = selected && walk.target && walk.record && !browsing;
  const actions =
    (f.city && !current ? action('spring-village', '查村边的泉', !selected) : '') +
    (another ? action('spring-next', '另寻一口', true) : '') +
    (!selected || !walk.target || current
      ? action('spring-wild', '去野外寻泉', !!quiet || (!selected && !f.city))
      : '') +
    (selected ? action('auto', '收起这条线索') : '');
  const rows = notes
    .map(
      (n) =>
        '<div class="tj-record"><section><strong>' +
        escapeText(n.place) +
        '</strong>　' +
        reportDate(n) +
        '<small>' +
        (n.first ? descriptions[n.first] + ' → ' : '') +
        descriptions[n.reading] +
        '</small></section>' +
        (n !== saved ? '<button data-act="spring-view-' + n.well + '">看岸形</button>' : '') +
        (walk.target?.id === n.well
          ? '<small>正在寻访</small>'
          : !walk.reachable(n.well)
            ? '<small>需先跨洲</small>'
            : '<button data-act="spring-return-' + n.well + '">重访 ↗</button>') +
        '</div>',
    )
    .join('');
  const drawing = saved
    ? '<div class="tj-banks">' +
      (saved.first
        ? '<figure>' +
          springPrint(saved.seed, saved.first) +
          '<figcaption>初见 · ' +
          descriptions[saved.first] +
          '</figcaption></figure>'
        : '') +
      '<figure>' +
      springPrint(saved.seed, saved.reading) +
      '<figcaption>上次落笔 · ' +
      descriptions[saved.reading] +
      '</figcaption></figure></div>'
    : '';
  const clue =
    !f.book.solved && f.book.rubbings.some((n) => n.source === 'spring')
      ? '<div class="tj-cross">' +
        action('see-tide', f.book.rubbings.length === 2 ? '去井边比对鱼纹' : '细看石鱼拓片') +
        '</div>'
      : '';
  const controls =
    clue +
    (rows
      ? '<div class="tj-memories"><details' +
        (preview ? ' open' : '') +
        '><summary>泉记' +
        (drawing ? ' · 对照岸形' : '') +
        '<small>近 ' +
        notes.length +
        ' 处</small></summary>' +
        drawing +
        rows +
        '</details></div>'
      : '');
  return { title, text, hint, caption, art: springPlate(saved?.reading), actions, controls };
}
function paperLinks(f: FieldNotes, byWater = true) {
  const lotus =
    byWater && f.knowsLotus
      ? action('lotus', !f.inWild ? '荷灯怎么放？' : f.lanternOut ? '换个地方放灯' : '折一盏荷灯')
      : '';
  const prompt = f.book.winds?.length ? '鱼鸢与风绦' : '风正好，去放鱼鸢';
  const kite = f.wind && (f.book.winds.length || f.wind.face >= 0) ? action('wind-open', prompt + ' ↗') : '';
  return lotus || kite ? '<div class="tj-cross tj-kite-link">' + lotus + kite + '</div>' : '';
}

function winds(f: FieldNotes): Page {
  const { book: b, wind } = f;
  const face = wind.face;
  const air = face >= 0 ? wind.air() : undefined;
  const dates = weave(b);
  const braid = wind.braid && (wind.last === undefined || wind.last === BRAID);
  const current = braid ? undefined : (b.winds.find((row) => windId(row) === wind.last) ?? b.winds.at(-1));
  const wearing = b.ribbon;
  const open = braid ? BRAID : current && windId(current);
  const title = braid ? '一尾鱼，借了四处的风' : !current ? '把水里的鱼放上天' : current.place + '的风';
  const trail = dates.map((i) => CONTINENTS[i]!.name).join('　·　');
  function row(id: number, label: string, place: string, detail: string, mark = '') {
    return (
      '<div class="tj-record tj-wind-record">' +
      mark +
      '<section><strong>' +
      label +
      '</strong>　' +
      escapeText(place) +
      '<small>' +
      detail +
      '</small></section>' +
      '<button data-act="wind-read-' +
      id +
      '" aria-label="翻看' +
      label +
      '的题记" aria-current="' +
      (id === open) +
      '">' +
      (id === open ? '正读' : '翻看') +
      '</button><button data-act="ribbon-' +
      id +
      '" aria-label="' +
      (wearing === id ? '解下' : '系上') +
      label +
      '" aria-pressed="' +
      (wearing === id) +
      '">' +
      (wearing === id ? '解下来' : '系上去') +
      '</button></div>'
    );
  }
  const combined = wind.braid ? row(BRAID, '合色绦', '', trail) : '';
  const records = [...b.winds]
    .reverse()
    .map((n) => {
      const paint = WINDS[n.face]!;
      const mark =
        '<svg width="34" height="38" viewBox="-21 -21 42 42" stroke="' +
        paint.ink +
        '" aria-hidden="true">' +
        windMark(n.face) +
        '</svg>';
      return row(
        windId(n),
        paint.name + (n.high ? '长绦' : '短穗'),
        n.place,
        CONTINENTS[n.face]!.name +
          '　' +
          reportDate(n) +
          '　' +
          SKIES[n.sky] +
          '　风往' +
          COMPASS[n.direction],
        mark,
      );
    })
    .join('');
  const text = braid
    ? '把线一圈圈绕回掌心，最里面那道颜色来自' + CONTINENTS[dates[0]!]!.name + '。'
    : current
      ? WINDS[current.face]!.verse[current.high ? 1 : 0]
      : '竹篾撑起两片纸鳍。才放出一尺线，鱼尾就摇了起来。';
  const design = current?.face ?? (braid ? dates[0]! : Math.max(0, face));
  const caption = braid
    ? trail
    : current
      ? CONTINENTS[design]!.name + '　' + reportDate(current) + '　' + WINDS[design]!.name + '纹'
      : air
        ? CONTINENTS[face]!.name + '　风往' + COMPASS[air.direction] + '　' + WINDS[face]!.name + '纹'
        : '去岸上找一块空地';
  const breeze = air && (braid || current) ? '此地风往' + COMPASS[air.direction] + '。' : '';
  const how = breeze + '按住 T 牵线。青段松手，低飞留短穗。朱段松手，高飞留长绦。';
  const detail = '风绦可以系在引路的纸鱼和灯下。每一洲、每种放法，只记头一次。';
  return {
    art: kitePlate(design, braid ? dates : []),
    title: escapeText(title),
    caption,
    text,
    controls: '<p class="tj-hint">' + how + '</p>' + combined + records,
    hint: detail,
    actions: (air ? action('wind-fly', '迎风放鸢', true) : '') + action('wind-back', '翻回前页'),
  };
}

export type Page = {
  title: string;
  text: string;
  hint: string;
  /** Consequences belong next to the choice, even if the illustration scrolls. */
  fixedHint?: boolean;
  art: string;
  actions?: string;
  controls?: string;
  caption?: string;
  puzzle?: boolean;
};
export function pageFor(f: FieldNotes, id: Thread, offsets: readonly number[], help = false): Page {
  if (f.wind?.reading) return winds(f);
  switch (id) {
    case 'tide':
      return tide(f, offsets, help);
    case 'light':
      return paperLight(f);
    case 'friend':
      return companyPage(f);
    case 'stone':
      return textForStone(f);
    case 'echo':
      return echoes(f);
    case 'front':
      return frontier(f);
    case 'spring':
      return springPage(f);
    case 'fish': {
      const entries = f.book.fish
        .map((key) => {
          const s = FISH_SPECIES.find((s) => s.key === key)!;
          const on = key === f.book.paper;
          const light = f.book.glints?.find((g) => g.fish === key);
          const margin = light
            ? '<small>' +
              escapeText(light.place) +
              ' · ' +
              SEASONS[light.season]!.name +
              (light.night ? '夜' : '日') +
              '，荷灯下见。</small>'
            : '';
          return `<div class="tj-species"><p><button class="tj-specimen" data-act="study-${key}" aria-label="翻看${s.name}写生">${s.name}</button>　${fishNotes[key]}${margin}</p>
          <button aria-pressed="${on}" data-act="fold-${key}" aria-label="${on ? '换回朱红纸鱼' : '照着' + s.name + '折纸鱼'}">${on ? '换回原样' : '折成纸鱼'}</button></div>`;
        })
        .join('');
      const portrait = f.portrait ?? f.book.paper ?? f.book.fish.at(-1);
      const gold = f.book.glints?.some((g) => g.fish === portrait);
      const searching = f.book.fishAim === 'new';
      const options = !!entries && f.book.fish.length < FISH_SPECIES.length;
      const following = f.book.focus === 'fish';
      const raining = f.inWild && f.ctx.renderer?.atmosphere?.weather?.rain > 0.22;
      return {
        art: fishPrint(portrait, gold),
        title: entries ? '我画过的鱼' : '水面一串碎银',
        caption: portrait
          ? FISH_SPECIES.find((s) => s.key === portrait)!.name +
            (gold ? ' · 灯下描金' : '') +
            (f.book.paper === portrait ? ' · 纸鱼的样子' : ' · 水边写生')
          : '',
        text: entries ? '' : '追上去，它们就散。离远一点，静一静，几片银光又在水底拢到一起。',
        hint: entries
          ? (raining ? '落灯的灯芯，雨里也亮。' : '折一尾纸鱼跟着走。') +
            '把荷灯放在鱼群边上。按住 T 细看，松手落笔。'
          : '面朝鱼群，隔十来步停住两秒，再按 T 描下鱼影。按住能细看，船停稳了也能画。',
        controls: paperLinks(f) + '<div class="tj-fish-list">' + entries + '</div>',
        actions: options
          ? (searching ? action('pin', '看附近的鱼', true) : action('fish-new', '找没画过的鱼', true)) +
            (following ? action('auto', '收起这条线索') : action('pin', '去看鱼群'))
          : undefined,
      };
    }
  }
}

export function today(f: FieldNotes) {
  const { state, net, player, wilderness } = f.ctx;
  const c = calendarAt(calendarClock(state, !!net));
  const p = player.position;
  const place = f.city?.name ?? wildernessPlaceAt(wilderness, p.x, p.z).name;
  return escapeText(place) + '　' + SEASONS[c.season]!.name + ' · ' + (f.night ? '夜' : '昼');
}

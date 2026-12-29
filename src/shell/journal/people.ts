import { FISH_SPECIES, type FishKind } from '@/content/fish';
import { laneNames, laneStory, giftNames, leaveWords, thanks } from '@/content/lane-stories';
import { SEASONS } from '@/content/seasons';
import { SOUVENIRS, canMake, type Impression, type Souvenir } from '@/world/company';
import { rubbingFor } from '@/content/rubbings';
import { RUINS } from '@/content/templates';
import { action, escapeText } from './markup';
import { riverPrint, inkCut } from './print';
import type { FieldNotes } from './field';
import type { Page } from './pages';

function token(key: Souvenir, fish?: FishKind, stamp?: Impression) {
  const spec = stamp && rubbingFor(stamp.template);
  const colour = FISH_SPECIES.find((f) => f.key === fish);
  const body = colour ? 'rgb(' + colour.flank.join(',') + ')' : '#e7b068';
  const fin = colour ? 'rgb(' + colour.fin.join(',') + ')' : '#b45139';
  const print = {
    knot: `<g fill="none" stroke-width="6"><path stroke="#7f8f4b" d="M24 83Q50 46 45 27Q43 15 38 26Q31 43 67 78M44 51Q70 51 71 32T44 50"/><path stroke="#38614d" d="M48 47Q29 18 20 33Q10 55 49 50"/><path stroke="#b34229" stroke-width="4" d="M38 48L52 50M39 53L51 54"/></g><path fill="#cb9f41" d="M43 57l-3 16 4-2 3 2 1-16"/> `,
    fish: `<path fill="${fin}" d="M28 46L6 33 14 49 6 64 28 53M33 39L29 28 57 37M39 54L31 66 54 54"/>
      <path fill="${body}" d="M23 49Q56 18 83 49Q55 81 23 49Z"/><path fill="#fff3cb" d="M24 50H81Q54 73 24 50Z"/>
      <circle cx="70" cy="47" r="3" fill="#292921"/><path fill="none" d="M61 39Q55 46 62 58M48 45L32 50 46 55"/> `,
    stone: `<g transform="rotate(-7 46 48)"><path fill="#f8e3b2" d="M26 21L66 23 63 81 52 78 48 81 25 77Z"/>
      <path fill="#305957" d="M31 32L61 31 58 71 31 72Z"/>
      <g transform="translate(45 51) scale(.28)" stroke="none">
       ${spec && stamp?.light !== 'moon' ? inkCut(spec.sun, '#f3ce8c') : ''}${spec && stamp?.light !== 'sun' ? inkCut(spec.moon, '#bfede3') : ''}
      </g>
      <path stroke="#bd5734" stroke-width="3" d="M25 27H66"/></g>`,
    kite: `<path stroke="#975436" fill="none" stroke-width="2" d="M45 68Q34 79 55 86M17 40Q10 57 20 59M72 43Q64 53 78 58"/>
      <path fill="#e6bb6d" d="M45 19L76 40 45 69 14 40Z"/><path fill="#cf4b37" d="M45 19V42L14 40ZM76 40L45 69V42Z"/>
      <path fill="#e7dec3" d="M45 29L61 42 45 56 29 42Z"/><path fill="#326663" d="M45 33L55 42 45 51 35 42Z"/>
      <path fill="#b64936" d="M50 79L45 75 41 79 37 74 41 70 45 74 51 70Z"/>`,
  };
  return `<svg viewBox="0 0 90 90" aria-hidden="true"><g stroke="#654931" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M45 8Q52 1 51 10T45 9Q37 0 38 9Q39 18 45 9V${key === 'fish' ? 35 : 22}" stroke="#aa4129" stroke-width="2"/>
    ${print[key]}</g></svg>`;
}

export function companyPage(f: FieldNotes): Page {
  const c = f.company,
    w = c.current;
  if (!w) return { title: '同路人', text: '', art: '', hint: '', actions: action('close', '合上手记') };
  const { name, village, season, night, kind, face, gift } = w;
  const dates = SEASONS[season]!.name + (night ? '夜' : '昼');
  const theme = night
    ? season === 3
      ? 'winterNight'
      : 'moonWalk'
    : season === 0
      ? 'springDay'
      : season === 1
        ? 'summerDay'
        : season === 2
          ? 'autumnDay'
          : 'winterDay';
  const art = riverPrint(theme);
  const count = c.people.length;
  const subtitle = escapeText(village) + ' · ' + dates + ' · ' + laneNames[kind];
  const caption =
    count === 1
      ? subtitle
      : `<div class="tj-index"><button data-act="person-${(c.index + count - 1) % count}" aria-label="上一位同路人">‹</button>
    <span>${subtitle}　${c.index + 1} / ${count}</span><button data-act="person-${(c.index + 1) % count}" aria-label="下一位同路人">›</button></div>`;
  const label = escapeText(name);
  const title = '和' + label + '走了一段';
  const text = '「' + laneStory(face, kind).join('') + '」';
  const home = c.atDoor(w);
  const gone = f.city?.layout.id === w.city && !c.address(w);
  const pinned = c.visiting === w;
  const fish = w.specimen ?? f.book.paper ?? f.book.fish.at(-1);
  const detail = fish ? FISH_SPECIES.find((s) => s.key === fish)?.name : '';
  let controls = '';
  let actions = pinned
    ? action('auto', '收起路线')
    : gone || f.who === 'ink'
      ? action('close', '合上手记')
      : action('visit', '去门前看看', true);
  let hint = '在' + label + '门前，可以系一件随手做的小物。';
  if (gift) {
    const wording = gift === 'fish' ? '照着' + detail + '折的纸鱼' : giftNames[gift];
    controls = '<p class="tj-token">那天，在门前系下了' + wording + '。</p>';
    hint = w.thanked
      ? '后来又碰见了' + label + '。　「' + thanks[gift] + '」'
      : '下次在街上碰到' + label + '，可以停下来聊几句。';
    if (home) actions = pinned ? action('auto', '收起路线') : action('close', '合上手记');
  } else if (home) {
    const stamp = c.impression;
    const choices = SOUVENIRS.filter((k) => canMake(f.book, k) && (k !== 'stone' || stamp));
    const chosen = choices.find((k) => k === c.making);
    controls =
      '<div class="tj-souvenirs" role="group" aria-label="选一件门前小物">' +
      choices
        .map(
          (k) =>
            `<button data-act="make-${k}" aria-pressed="${chosen === k}">${token(k, fish, stamp)}<span>${giftNames[k]}</span></button>`,
        )
        .join('') +
      '</div>';
    hint = chosen
      ? (chosen === 'fish'
          ? '照着' + detail + '折。'
          : chosen === 'stone' && stamp
            ? '取自' + RUINS[stamp.template]!.name + '。'
            : '') + leaveWords[chosen]
      : '挑一件留在这里。手记里的画和拓片都还在，系好的物件就不再换了。';
    actions = chosen
      ? action('close', '改日再来') + action('leave', '系好' + giftNames[chosen], true)
      : action('close', '改日再来');
  }
  if (gone) hint = '循着旧路回来，没寻到' + label + '的住处。那段闲话还留在这儿。';
  else if (f.who === 'ink' && !gift) hint = '水声里，还能听见脚步一前一后。';
  return { title, art, caption, text, controls, hint, actions };
}

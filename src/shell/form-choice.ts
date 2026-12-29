import type { Identity } from '@/world/wording';

/** The picker saves a pair of appearances. Only joining a side or a
 * baptism changes which half of that pair the player actually inhabits. */
export function formChoice(
  human: string,
  beast: string,
  who: Identity,
  previewInk: boolean,
  starting: boolean,
  arena: boolean,
) {
  const inInk = who === 'ink' && !arena;
  const standard = starting && who === 'traveller' ? '确认并开始' : '确认选择';
  const label =
    inInk === previewInk
      ? standard
      : starting && who === 'traveller'
        ? '以' + human + '启程'
        : '选用' + (inInk ? beast : human);
  const hint = arena
    ? previewInk
      ? '竞技场内使用人形'
      : ''
    : who === 'traveller'
      ? previewInk
        ? '按 J 加入玄墨后化为' + beast
        : '旅人暂不参战，按 J 选身份'
      : previewInk === inInk
        ? ''
        : inInk
          ? '加入明澜后恢复人形'
          : '墨池洗礼后化为' + beast;
  return { label, hint };
}

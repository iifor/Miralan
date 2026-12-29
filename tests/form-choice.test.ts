import { it, expect } from 'vitest';
import { formChoice } from '@/shell/form-choice';
import { PLAYER_MODEL_ROSTER } from '@/content/player-model-roster';

it.each(PLAYER_MODEL_ROSTER.human)('shows both promises of the $look pairing before embarking', (hero) => {
  const beast = PLAYER_MODEL_ROSTER.ink.find((m) => m.key === hero.ink)!.name;
  const choice = formChoice(hero.name, beast, 'traveller', true, true, false);
  expect(choice.label).toContain(hero.name);
  expect(choice.hint).toContain('J');
  expect(choice.hint).toContain(beast);
  const human = formChoice(hero.name, beast, 'traveller', false, true, false);
  expect(human.label).toBe('确认并开始');
  expect(human.hint).toContain('暂不参战');
});

it('does not promise that J switches an existing faction or that a preview changes the current body', () => {
  const active = formChoice('砚舟', '涌潮', 'ink', false, false, false);
  expect(active.label).toBe('选用涌潮');
  expect(active.hint).not.toContain('J');
  const human = formChoice('朱棠', '绯翎', 'villager', true, false, false);
  expect(human.label).toBe('选用朱棠');
  expect(human.hint).toContain('洗礼');
  expect(human.hint).not.toContain('J');
  expect(formChoice('砚舟', '涌潮', 'ink', true, true, false)).toEqual({ label: '确认选择', hint: '' });
  expect(formChoice('砚舟', '涌潮', 'ink', true, false, true).hint).toContain('竞技场');
});

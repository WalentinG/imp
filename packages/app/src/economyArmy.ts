// «Хозяйство», раздел «Армия»: наём полков. Вид, который сменился новым того же рода, движок не нанимает — его карточки нет.
import { REGIMENTS, REGIMENT_KINDS } from '@imp/rules/content';
import { TECHNOLOGY, regimentOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { card, counter, picture, recipe, type Scene } from './economyCards.ts';
import { more } from './economyOrders.ts';
import { word } from './words.ts';

export function army(scene: Scene): HTMLElement[] {
  const { seen, me, draft } = scene;
  const fresh = (kind: string): boolean => {
    const verdict = more(seen, draft, me, { order: 'enlist', of: kind });
    return verdict.ok || verdict.reason !== 'вид устарел';
  };
  return REGIMENT_KINDS.filter((kind) => regimentOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, kind) && fresh(kind)).map((kind) =>
    card(picture('regiments', kind, `arm:${REGIMENTS[kind].arm}`), word('regiment', kind), recipe({ peasant: 1, ...REGIMENTS[kind].cost }), ...counter(scene, { order: 'enlist', of: kind })));
}

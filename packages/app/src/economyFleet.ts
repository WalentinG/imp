// «Хозяйство», раздел «Флот»: постройка кораблей.
import { SHIPS, SHIP_KINDS } from '@imp/rules/content';
import { TECHNOLOGY, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { card, counter, picture, recipe, type Scene } from './economyCards.ts';
import { word } from './words.ts';

export const fleet = (scene: Scene): HTMLElement[] =>
  SHIP_KINDS.filter((kind) => shipOpen(scene.seen.state.modules[TECHNOLOGY] as TechnologyState, scene.me, kind)).map((kind) =>
    card(picture('ships', kind, `ship:${SHIPS[kind].class}`), word('ship', kind),
      el('p', { className: 'fact', textContent: `трюмов ${SHIPS[kind].holds}` }), recipe({ peasant: 1, ...SHIPS[kind].cost }), ...counter(scene, { order: 'build', of: kind })));

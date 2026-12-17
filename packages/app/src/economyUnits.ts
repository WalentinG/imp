// «Хозяйство», раздел «Отряды»: наём строителя, инженера, старателя, путейца и купца.
import { UNIT_COST, UNIT_KINDS } from '@imp/rules/content';
import { TECHNOLOGY, merchantsOpen, railTerrain, type TechnologyState } from '@imp/rules/modules/technology';
import { card, counter, locked, picture, recipe, type Scene } from './economyCards.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function units(scene: Scene): HTMLElement[] {
  const science = scene.seen.state.modules[TECHNOLOGY] as TechnologyState;
  return UNIT_KINDS.map((kind) => {
    const shut = kind === 'merchant' ? !merchantsOpen(science, scene.me) : kind === 'railBuilder' && !railTerrain(science, scene.me).length;
    return card(picture('units', kind), word('unit', kind), recipe({ ...UNIT_COST }), ...(shut ? [locked(techThat((t) => (kind === 'merchant' ? !!t.merchants : !!t.rails)))] : counter(scene, { order: 'hire', of: kind })));
  });
}

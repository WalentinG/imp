// Путь к науке: что изучить прежде и что она откроет; ряд картинок со стрелками. Полного древа нет.
import { TECHS, TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { el } from './dom.ts';
import { techCoin, type ScienceScene } from './scienceParts.ts';

/** Без чего науку не начать; знания Нового Света — только где он есть. */
export const needsOf = (id: TechId, overseas: boolean): readonly TechId[] => [...TECHS[id].needs, ...(overseas ? TECHS[id].newWorldNeeds ?? [] : [])];

/** Что нужно до выбранной и что она откроет. */
export function pathAround(chosen: TechId, known: readonly TechId[], overseas: boolean): { before: TechId[]; after: TechId[] } {
  const before = new Set<TechId>();
  const up = (id: TechId): void => needsOf(id, overseas).forEach((n) => !before.has(n) && !known.includes(n) && (before.add(n), up(n)));
  up(chosen);
  const after = TECH_IDS.filter((id) => (overseas || !isNewWorldTech(id)) && needsOf(id, overseas).includes(chosen));
  return { before: [...before].sort((a, b) => TECHS[a].tier - TECHS[b].tier), after };
}

/** Шаги к цели по порядку, последней — сама цель; что не влезло в `room` картинок, становится «+n». */
export function goalPath(scene: ScienceScene, goal: TechId, room: number): HTMLElement {
  const { before } = pathAround(goal, scene.known, scene.overseas);
  const shown = before.length < room ? before : before.slice(0, room - 2);
  const rest = before.length - shown.length;
  return el('div', { className: 'sci-path' }, ...shown.map((id) => techCoin(scene, id, true)), rest > 0 && el('b', { textContent: `+${rest}`, title: `Ещё ${rest} до цели` }), techCoin(scene, goal, true));
}

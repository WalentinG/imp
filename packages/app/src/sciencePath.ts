// Путь к науке: что изучить прежде и что она откроет; ряд картинок со стрелками. Полного древа нет.
import { TECHS, TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { pathTo } from './autoStudy.ts';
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

/** Ведёт ли наука к цели и ещё не изучена: её имя подчёркнуто и в местах, и в списке. */
export const onWay = (scene: ScienceScene, id: TechId): boolean => !!scene.goal && scene.goal !== id && pathAround(scene.goal, scene.known, scene.overseas).before.includes(id);

/** Что показать из пути, если влезает `room` картинок вместе с целью: сперва то, что осталось, на свободное — ближайшее изученное. `done` и `rest` — сколько не влезло. */
export function goalSteps(goal: TechId, known: readonly TechId[], overseas: boolean, room: number): { learned: TechId[]; done: number; left: TechId[]; rest: number } {
  const { before } = pathAround(goal, known, overseas);
  const left = before.length < room ? before : before.slice(0, room - 2);
  const past = pathTo(goal, overseas).filter((id) => id !== goal && known.includes(id)).sort((a, b) => TECHS[a].tier - TECHS[b].tier);
  const free = Math.max(0, room - 1 - left.length - (before.length > left.length ? 1 : 0));
  // Не влезло — одно место уходит под «✓ n».
  const learned = past.length <= free ? past : past.slice(past.length - Math.max(0, free - 1));
  return { learned, done: past.length - learned.length, left, rest: before.length - left.length };
}

/** Путь к цели по порядку, последней — сама цель: изученное с галочкой, изучаемое с циркулем. */
export function goalPath(scene: ScienceScene, goal: TechId, room: number): HTMLElement | null {
  const { learned, done, left, rest } = goalSteps(goal, scene.known, scene.overseas, room);
  if (!learned.length && !left.length) return null;
  return el('div', { className: 'sci-path' }, done > 0 && learned.length > 0 && el('b', { className: 'sci-past', textContent: `✓${done}`, title: `Раньше изучено на пути к цели: ${done}` }), ...[...learned, ...left].map((id) => techCoin(scene, id, true)), rest > 0 && el('b', { textContent: `+${rest}`, title: `Ещё ${rest} до цели` }), techCoin(scene, goal, true));
}

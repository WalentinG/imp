// Строки итога хода о Новом Свете: открытия, земля, колонии, прибыль и богатства. DOM нет.
import type { Game } from '@imp/rules';
import type { Discovered } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { bundleText } from './orderWords.ts';
import type { Line, Writer } from './turnReport.ts';
import { realmsOf } from './tribes.ts';
import { powerName, word } from './words.ts';

/** События о колониях: их видят все, кто знает племя. */
export const colonyLine = (me: string, d: { power: string; tribe: string }): Omit<Line, 'rank'> => ({
  text: d.power === me ? `Новая колония: ${powerName(d.tribe)}` : `Племя ${powerName(d.tribe)} — теперь колония, хозяин — ${powerName(d.power)}`,
  tab: 'Страны',
});

/** Свои события: раздел итога и строка. */
export const NEW_WORLD: Readonly<Record<string, readonly [rank: number, write: Writer]>> = {
  'civilians/bought': [1, (d, at) => ({ sign: 'fig:units/merchant', text: `Куплена земля за ${d.price}`, cell: at(d.cell) })],
  'civilians/lotLost': [0, (d, at) => ({ sign: 'fig:units/merchant', text: 'Купленная земля потеряна: у области новый хозяин', bad: true, cell: at(d.cell) })],
  'civilians/returned': [0, (d, at) => ({ sign: `fig:units/${String(d.unit).split('-').at(-2) ?? ''}`, text: `Отряд вернулся домой: ${word('unit', String(d.unit).split('-').at(-2) ?? '')} — на прежней клетке стоять больше нельзя`, bad: true, cell: at(d.cell) })],
  'transport/riches': [3, (d) => ({ sign: 'gold', text: `Богатства привезены: ${bundleText(d.goods)} — казна получила ${d.money}`, tab: 'Хозяйство' })],
  'trade/profit': [4, (d) => ({ sign: 'money', text: `Прибыль с купленной земли: ${powerName(d.country)} — ${d.money}`, tab: 'Рынок' })],
};

/** Открытые за ход земли; найденная столица племени — отдельной строкой: с ней начинаются дела (Й14). */
export function discoveries(seen: Game, { cells }: Discovered): Line[] {
  const { board, state } = seen;
  const found = cells.map((id) => board.cells[id]!);
  const land = found.filter((c) => !c.terrain?.water);
  const sea = found.length - land.length;
  const first = land[0] ?? found[0]!;
  const { capitals } = state.modules[POLITICS] as PoliticsState;
  const { tribes, colonies } = realmsOf(seen);
  return [
    { rank: 2, sign: 'fig:units/explorer', text: `Открыты новые земли: клеток суши ${land.length}${sea ? `, моря ${sea}` : ''}`, cell: { x: first.x, y: first.y } },
    ...[...tribes, ...colonies.map((c) => c.tribe)].filter((tribe) => cells.includes(capitals[tribe]!)).map((tribe) => ({ rank: 2, sign: 'capital', text: `Найдена столица племени: ${powerName(tribe)}`, tab: 'Страны' })),
  ];
}

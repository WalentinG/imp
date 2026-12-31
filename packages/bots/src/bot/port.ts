// Порт острова (Ъ56): своей земли мало, и расти больше некуда, — еду даёт рыба у берега. Возят её трюмы, поэтому портов не больше, чем еды увезут.
import type { Game, Order, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { FOODS, NO_PORT_TERRAIN, PORT_WORK, SHIPS } from '@imp/rules/content';
import { type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { young } from './growth.ts';
import { waiting } from './haul.ts';
import { affords, civ, isMerchant, islander, overland, pol, shipsOf } from './parts.ts';

/** Меньше рыбы за ход порта не стоит. */
const CATCH = 3;

/** Г21: порт встанет — на клетке река или рядом море, и это не холмы и не горы. Реки рядом мало: рыбу они дают (К7), а берега у клетки нет. */
export function portFits(game: Game, c: CellId): boolean {
  const { cells } = game.board;
  return !cells[c]!.terrain!.water && !NO_PORT_TERRAIN.includes(cells[c]!.code) && (cells[c]!.river || cells[c]!.neighbors.some((n) => cells[n]!.terrain!.water));
}

/** Инженер ставит порт там, где больше рыбы, если трюмам есть место под неё; пусто — порт не нужен, негде или не из чего. Малой державе порт рано: пять досок и пять чугуна — это пять полей. */
export function homePort(game: Game, power: PowerId, engineer: Unit): Order[] {
  if (!islander(game, power) || young(game, power)) return [];
  const room = Math.floor(shipsOf(game, power).filter(isMerchant).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0) / 2);
  const cargo = waiting(game, power);
  if (FOODS.reduce((sum, food) => sum + (cargo[food] ?? 0), 0) + CATCH > room || !affords(game, power, PORT_WORK.cost)) return [];
  const { cells } = game.board;
  const near = overland(game, power);
  const capital = capitalOf(pol(game), power);
  const fish = (c: number): number => [c, ...cells[c]!.neighbors].filter((n) => cells[n]!.terrain!.water || cells[n]!.river).length;
  const site = cellsOf(game.board, pol(game), power)
    .filter((c) => c !== capital && !civ(game).ports.includes(c) && near.has(cells[c]!.province) && portFits(game, c) && fish(c) >= CATCH && !civ(game).works.some((w) => w.cell === c && w.kind !== 'survey'))
    .sort((a, b) => fish(b) - fish(a) || Number(b === engineer.cell) - Number(a === engineer.cell) || a - b)[0];
  if (site === undefined) return [];
  return site === engineer.cell ? [{ power, order: 'port', unit: engineer.id }] : [{ power, order: 'move', unit: engineer.id, x: cells[site]!.x, y: cells[site]!.y }];
}

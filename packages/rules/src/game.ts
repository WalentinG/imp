// Корень сборки: какие модули входят в партию и открытый API движка.
// Только здесь модули перечисляются вместе; друг о друге они не знают.

import type { Answer, GameEvent, ModuleId, Order, PowerId, Question, Verdict } from './core/index.ts';
import { buildBoard, type Board, type Grid } from './board/index.ts';
import {
  answerQuestions,
  buildRegistry,
  deepFreeze,
  initialState,
  resolveTurn as resolve,
  validateOrder,
  type GameState,
  type Registry,
  type RulesModule,
  type Settings,
  type TurnOutcome,
} from './engine/index.ts';
import { army } from './modules/army/index.ts';
import { civilians } from './modules/civilians/index.ts';
import { credit } from './modules/credit/index.ts';
import { diplomacy } from './modules/diplomacy/index.ts';
import { industry } from './modules/industry/index.ts';
import { navy } from './modules/navy/index.ts';
import { politics } from './modules/politics/index.ts';
import { stock } from './modules/stock/index.ts';
import { technology } from './modules/technology/index.ts';
import { trade } from './modules/trade/index.ts';
import { transport } from './modules/transport/index.ts';
import { seenBy as seen, shipCell as berth, viewFor as view, type BoardView } from './view/index.ts';

/**
 * Модули партии в порядке работы внутри фазы. Порядок важен там, где в одной фазе
 * несколько модулей (фаза 3: trade → navy → treasury). Новые модули добавляются сюда
 * по этапам из «Архитектуры игрового движка».
 *
 * navy первый: корабли платят и едят раньше полков (Щ3, Щ6), трюмы хода объявляет он;
 * army вторым: полки оплачиваются раньше строек и промышленности (Ш3);
 * civilians раньше industry: стройки и отряды оплачиваются раньше промышленности (Х1);
 * industry после transport: рабочие едят и привезённое в этот ход (Е3).
 * technology после industry: наука платит после промышленности (У6);
 * diplomacy после technology: представительства и помощь оплачиваются последними;
 * trade после transport и до stock: ему нужны свободные трюмы, а склад списывает проданное в той же фазе;
 * credit до stock: казну и предел долга меняет склад по его просьбе в той же фазе;
 * stock стоит последним: в фазе 0 он списывает то, что запросили модули перед ним,
 * в фазе поступления принимает то, что они привезли.
 */
export const MODULES: readonly RulesModule<any>[] = [navy, army, politics, civilians, transport, industry, technology, diplomacy, trade, credit, stock];

export interface GameOptions {
  readonly powers: readonly PowerId[];
  readonly startYear?: number;
  /** Настройки модулей по id модуля. */
  readonly modules?: Readonly<Record<ModuleId, unknown>>;
}

export interface Game {
  readonly grid: Grid;
  readonly board: Board;
  readonly registry: Registry;
  readonly state: GameState;
}

export interface TurnResult {
  readonly game: Game;
  readonly status: TurnOutcome['status'];
  readonly questions: readonly Question[];
  readonly events: readonly GameEvent[];
}

export function createGame(grid: Grid, options: GameOptions, seed: number, modules: readonly RulesModule<any>[] = MODULES): Game {
  const board = buildBoard(grid);
  const registry = buildRegistry(modules);
  const settings: Settings = { powers: [...options.powers], startYear: options.startYear ?? 1500, modules: { ...options.modules } };
  return { grid: deepFreeze(structuredClone(grid)), board, registry, state: initialState(board, registry, settings, seed) };
}

export function validate(game: Game, order: Order): Verdict {
  return validateOrder(game.board, game.registry, game.state, order);
}

const wrap = (game: Game, outcome: TurnOutcome): TurnResult => ({
  game: { ...game, state: outcome.state },
  status: outcome.status,
  questions: outcome.questions,
  events: outcome.events,
});

export function resolveTurn(game: Game, orders: readonly Order[]): TurnResult {
  return wrap(game, resolve(game.board, game.registry, game.state, orders));
}

export function answer(game: Game, answers: readonly Answer[]): TurnResult {
  return wrap(game, answerQuestions(game.board, game.registry, game.state, answers));
}

/** `board` контракта с миром: что держава видит на карте после последнего посчитанного хода. */
export function viewFor(game: Game, power: PowerId): BoardView {
  return view(game.board, game.state, power);
}

/** Щ53: клетка, на которой держава видит корабль в море; дома — null. Та же, что у `fleets` снимка. */
export function shipCell({ board, state }: Game, power: PowerId): ReturnType<typeof berth> {
  return berth(board, state, power);
}

/** Партия глазами державы: карта и всё открытое как есть, чужое скрытое пусто (свод «Соперники», Ъ4–Ъ6). Для ботов и подсказок, не для расчёта хода. */
export function seenBy(game: Game, power: PowerId): Game {
  return { ...game, state: deepFreeze(seen(game.board, game.state, power)) };
}

/** Растёт, когда меняется состояние модулей; сохранение другой версии отклоняется. */
const SAVE_VERSION = 16;

interface SaveFile {
  readonly format: 'imp-save';
  readonly version: number;
  readonly modules: readonly ModuleId[];
  readonly grid: Grid;
  readonly state: GameState;
}

/** Сохранение — JSON с сеткой и состоянием. Можно и посреди хода, пока он ждёт ответов. */
export function saveGame(game: Game): string {
  const file: SaveFile = { format: 'imp-save', version: SAVE_VERSION, modules: game.registry.modules.map((m) => m.id), grid: game.grid, state: game.state };
  return JSON.stringify(file);
}

export function loadGame(text: string, modules: readonly RulesModule<any>[] = MODULES): Game {
  const file = JSON.parse(text) as SaveFile;
  if (file.format !== 'imp-save') throw new Error('Не сохранение imp');
  if (file.version !== SAVE_VERSION) throw new Error(`Сохранение версии ${file.version}, а движок читает только версию ${SAVE_VERSION}`);
  const ids = modules.map((m) => m.id);
  if (ids.join() !== file.modules.join()) throw new Error(`Модули сохранения ${file.modules.join()} не совпадают с ${ids.join()}`);
  return { grid: deepFreeze(file.grid), board: buildBoard(file.grid), registry: buildRegistry(modules), state: deepFreeze(file.state) };
}

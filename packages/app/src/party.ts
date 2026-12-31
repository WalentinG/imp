// Партия без экрана: начало, ход с ботами, запись и чтение сохранения. DOM здесь нет.
import { bot, planned } from '@imp/bots';
import { createGame, loadGame, resolveTurn, saveGame, seenBy, type Game, type GameEvent, type Order, type PowerId } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { makeWorld, type World } from '@imp/worlds';
import { NO_STUDY, autoPlan, studied, type Study } from './autoStudy.ts';
import { firstAsleep, homeForces, nextAsleep } from './forceSleep.ts';
import { seenOf } from './draft.ts';
import { fitted } from './economyLimits.ts';
import { filled } from './holdFill.ts';
import { pointOf, type Point } from './mightHistory.ts';
import { nextRhythm } from './rhythm.ts';
import type { Told } from './told.ts';

export interface Party {
  readonly game: Game;
  /** Держава игрока. */
  readonly me: PowerId;
  /** Номер мира `@imp/worlds`. */
  readonly world: number;
  /** События последнего хода. */
  readonly events: readonly GameEvent[];
  /** Черновик: приказы игрока на этот ход, см. `draft.ts`. */
  readonly draft: readonly Order[];
  /** «Пусть стоит»: отряды, полки и корабли, которых в этот ход очередь не предлагает. */
  readonly resting: readonly string[];
  /** Спящие полки и корабли, см. `forceSleep.ts`: живут, пока игрок их не разбудит; дома засыпают сами. */
  readonly asleep: readonly string[];
  /** В каком порядке игрок ходил: имена отрядов, полков и кораблей, см. `rhythm.ts`. */
  readonly rhythm: readonly string[];
  /** Что лист «Перед концом хода» уже говорил, см. `told.ts`. */
  readonly told: Told;
  /** Цель науки и «Авто», см. `autoStudy.ts`; живут вместе с черновиком и после хода остаются. */
  readonly study: Study;
  /** Игрок сдался: партия окончена, ходить больше нельзя. */
  readonly resigned: boolean;
  /** Показатели держав по ходам, последняя точка — этот ход; см. `mightHistory.ts`. */
  readonly history: readonly Point[];
  /** Имя журнала партии, см. `journal.ts`; его даёт `main.ts`, без него журнал не пишется. */
  readonly journal?: string;
}

export interface Found {
  /** Номер, на котором мир получился: не меньше запрошенного. */
  readonly number: number;
  readonly made: World;
}

const known = new Map<number, Found>();

/** Уже посчитанный мир; `undefined` — его ещё не считали. */
export const knownWorld = (number: number): Found | undefined => known.get(number);

/** Мир по номеру; не вышел — `makeWorld` берёт следующий. Один мир считается один раз, пока открыта страница. */
export function findWorld(number: number): Found {
  const ready = known.get(number);
  if (ready) return ready;
  const made = makeWorld(number);
  const found = known.get(made.report.world) ?? { number: made.report.world, made };
  known.set(number, found).set(found.number, found);
  return found;
}

export function begin({ number, made }: Found, me: PowerId): Party {
  if (!made.options.powers.includes(me)) throw new Error(`В мире ${number} нет державы ${me}`);
  const game = createGame(made.grid, made.options, made.seed);
  return { game, me, world: number, events: [], draft: [], resting: [], asleep: firstAsleep(game, me), rhythm: [], told: {}, study: NO_STUDY, resigned: false, history: [pointOf({ game, me, events: [] })] };
}

export const politics = (game: Game): PoliticsState => game.state.modules[POLITICS] as PoliticsState;

/** Приказы соперников на этот ход. */
export function rivalOrders({ game, me, world }: Party): Order[] {
  const cast = planned(game.state.settings.powers, world);
  return playing(game.board, game.state.settings, politics(game)).filter((p) => p !== me).flatMap((p) => bot(seenBy(game, p), p, cast[p]));
}

/** Приказы игрока, как они уйдут в движок: при «Авто» план наук в них от бота. */
export const ordersOf = (party: Party, given: readonly Order[] = party.draft): readonly Order[] => (party.study.auto ? autoPlan({ ...party, draft: given }).draft : given);

/** Ход: черновик игрока и приказы ботов остальных держав считаются разом; черновик и «Пусть стоит» после хода пусты, спящие войска остаются (дома засыпают сами), только при «Авто» в нём сразу новый план наук. Характеры — «по стране», план каждого на партию — по номеру мира (Ъ86). */
export function endTurn(party: Party, given: readonly Order[] = party.draft, rivals: readonly Order[] = rivalOrders(party)): Party {
  const { game, me } = party;
  if (party.resigned) throw new Error('Партия окончена: игрок сдался');
  const orders = ordersOf(party, given);
  const result = resolveTurn(game, [...orders, ...rivals]);
  if (result.status !== 'done') throw new Error(`Ход ${game.state.turn} ждёт ответов, а экрана для вопросов ещё нет`);
  const next: Party = { ...party, game: result.game, events: result.events, draft: [], resting: [], asleep: nextAsleep(game, result.game, me, party.asleep, orders), rhythm: nextRhythm(party, orders), history: [...party.history, pointOf({ game: result.game, me, events: result.events })] };
  // План производства прошлого хода может не влезть в новый склад: шкалы сразу без минуса. Свободные трюмы добирают ждущий груз.
  const seen = seenOf(next);
  return studied({ ...next, draft: filled(seen, fitted(seen, [], me), me) }, party.study);
}

interface SaveRecord {
  readonly game: string;
  readonly me: PowerId;
  readonly world: number;
  readonly events: readonly GameEvent[];
  /** В записях до части 5 черновика нет. */
  readonly draft?: readonly Order[];
  /** В записях до 17.12.2026 его нет. */
  readonly resting?: readonly string[];
  /** В записях до 21.12.2026 его нет: тогда спят те, кто дома. */
  readonly asleep?: readonly string[];
  readonly rhythm?: readonly string[];
  /** В записях до 29.12.2026 его нет. */
  readonly told?: Told;
  /** В записях до 21.12.2026 его нет. */
  readonly study?: Study;
  /** В записях до 21.12.2026 его нет. */
  readonly resigned?: boolean;
  /** В записях до 31.12.2026 его нет: история начинается с текущего хода. */
  readonly history?: readonly Point[];
  /** В записях до 31.12.2026 его нет: журнал начинается с текущего хода. */
  readonly journal?: string;
}

/** Одна запись: сохранение движка, страна игрока, номер мира, события последнего хода, черновик, «Пусть стоит», спящие войска, порядок ходов, сказанное листом конца хода, цель науки и «Авто», сдался ли игрок, история показателей держав, имя журнала. */
export const saveParty = (party: Party): string =>
  JSON.stringify({ game: saveGame(party.game), me: party.me, world: party.world, events: party.events, draft: party.draft, resting: party.resting, asleep: party.asleep, rhythm: party.rhythm, told: party.told, study: party.study, resigned: party.resigned, history: party.history, journal: party.journal } satisfies SaveRecord);

/** Бросает ошибку с причиной, если запись не читается или у движка другая версия сохранения. */
export function loadParty(text: string): Party {
  const record = JSON.parse(text) as SaveRecord;
  const game = loadGame(record.game);
  const party: Party = { game, me: record.me, world: record.world, events: record.events, draft: record.draft ?? [], resting: record.resting ?? [], asleep: record.asleep ?? homeForces(game, record.me), rhythm: record.rhythm ?? [], told: record.told ?? {}, study: record.study ?? NO_STUDY, resigned: record.resigned ?? false, history: record.history ?? [pointOf({ game, me: record.me, events: record.events })], ...(record.journal && { journal: record.journal }) };
  // Записи до 21.12.2026: план прошлого хода мог остаться больше склада.
  return { ...party, draft: fitted(seenOf(party), party.draft, party.me) };
}

/** «Сдаться»: партия кончается сразу, черновик уходит, ход не считается. */
export const resign = (party: Party): Party => ({ ...party, draft: [], resting: [], resigned: true });

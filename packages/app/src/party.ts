// Партия без экрана: начало, ход с ботами, запись и чтение сохранения. DOM здесь нет.
import { bot, byCountry } from '@imp/bots';
import { createGame, loadGame, resolveTurn, saveGame, seenBy, type Game, type GameEvent, type Order, type PowerId } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { makeWorld, type World } from '@imp/worlds';
import { NO_STUDY, autoPlan, studied, type Study } from './autoStudy.ts';
import { nextRhythm } from './rhythm.ts';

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
  /** В каком порядке игрок ходил: имена отрядов, полков и кораблей, см. `rhythm.ts`. */
  readonly rhythm: readonly string[];
  /** Цель науки и «Авто», см. `autoStudy.ts`; живут вместе с черновиком и после хода остаются. */
  readonly study: Study;
  /** Игрок сдался: партия окончена, ходить больше нельзя. */
  readonly resigned: boolean;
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
  return { game: createGame(made.grid, made.options, made.seed), me, world: number, events: [], draft: [], resting: [], rhythm: [], study: NO_STUDY, resigned: false };
}

export const politics = (game: Game): PoliticsState => game.state.modules[POLITICS] as PoliticsState;

/** Ход: черновик игрока и приказы ботов остальных держав считаются разом; черновик и «Пусть стоит» после хода пусты, только при «Авто» в нём сразу новый план наук. Характеры — «по стране». */
export function endTurn(party: Party, given: readonly Order[] = party.draft): Party {
  const { game, me } = party;
  if (party.resigned) throw new Error('Партия окончена: игрок сдался');
  const orders = party.study.auto ? autoPlan({ ...party, draft: given }).draft : given;
  const cast = byCountry(game.state.settings.powers);
  const others = playing(game.board, game.state.settings, politics(game)).filter((p) => p !== me);
  const all = [...orders, ...others.flatMap((p) => bot(seenBy(game, p), p, cast[p]))];
  const result = resolveTurn(game, all);
  if (result.status !== 'done') throw new Error(`Ход ${game.state.turn} ждёт ответов, а экрана для вопросов ещё нет`);
  return studied({ ...party, game: result.game, events: result.events, draft: [], resting: [], rhythm: nextRhythm(party, orders) }, party.study);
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
  readonly rhythm?: readonly string[];
  /** В записях до 21.12.2026 его нет. */
  readonly study?: Study;
  /** В записях до 21.12.2026 его нет. */
  readonly resigned?: boolean;
}

/** Одна запись: сохранение движка, страна игрока, номер мира, события последнего хода, черновик, «Пусть стоит», порядок ходов, цель науки и «Авто», сдался ли игрок. */
export const saveParty = (party: Party): string =>
  JSON.stringify({ game: saveGame(party.game), me: party.me, world: party.world, events: party.events, draft: party.draft, resting: party.resting, rhythm: party.rhythm, study: party.study, resigned: party.resigned } satisfies SaveRecord);

/** Бросает ошибку с причиной, если запись не читается или у движка другая версия сохранения. */
export function loadParty(text: string): Party {
  const record = JSON.parse(text) as SaveRecord;
  return { game: loadGame(record.game), me: record.me, world: record.world, events: record.events, draft: record.draft ?? [], resting: record.resting ?? [], rhythm: record.rhythm ?? [], study: record.study ?? NO_STUDY, resigned: record.resigned ?? false };
}

/** «Сдаться»: партия кончается сразу, черновик уходит, ход не считается. */
export const resign = (party: Party): Party => ({ ...party, draft: [], resting: [], resigned: true });

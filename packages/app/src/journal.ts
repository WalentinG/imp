// Журнал партии для работы над ботами: полное состояние до каждого хода, приказы игрока и соперников, события. DOM и хранилища здесь нет.
// Файл — JSONL: строка `head` на партию, строка `turn` на ход и последней `now` — где партия стоит сейчас. Читает его `packages/bots/tournament/human.ts`.
import { saveGame, type GameEvent, type Order } from '@imp/rules';
import { endingOf } from './ending.ts';
import { ordersOf, type Party } from './party.ts';

/** Имя журнала: страна, мир, когда начат. */
export const nameOf = ({ me, world }: Party, at: Date): string => `imp-${me}-${world}-${at.toISOString().slice(0, 19).replace(/\D/g, '')}`;

/** Что у партии одно на все ходы. `save` — сохранение движка без состояния: с состоянием любого хода его читает `loadGame`. */
export function headOf(party: Party, at: Date): string {
  const { state: _, ...save } = JSON.parse(saveGame(party.game)) as Record<string, unknown>;
  return JSON.stringify({ line: 'head', journal: party.journal, at: at.toISOString(), me: party.me, world: party.world, save });
}

/** Ход, который кончает игрок: `party` — до хода. Состояние пишется целиком: правила меняются, и пересчитать старую партию с начала уже нельзя. */
export const turnOf = (party: Party, rivals: readonly Order[], events: readonly GameEvent[]): string =>
  JSON.stringify({ line: 'turn', journal: party.journal, turn: party.game.state.turn, state: party.game.state, mine: ordersOf(party), rivals, events });

/** Где партия стоит сейчас: чем кончился последний ход и конец, если он есть. */
export const nowOf = (party: Party): string =>
  JSON.stringify({ line: 'now', journal: party.journal, turn: party.game.state.turn, state: party.game.state, ending: endingOf(party)?.kind ?? null });

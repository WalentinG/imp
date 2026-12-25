// Открытый API @imp/rules. Всё остальное — внутреннее устройство.
export { MODULES, answer, createGame, loadGame, resolveTurn, saveGame, seenBy, shipCell, validate, viewFor } from './game.ts';
export { applyChanges, boardChanges, type BoardView, type Change } from './view/index.ts';
export type { Game, GameOptions, TurnResult } from './game.ts';
export type { Answer, GameEvent, Order, PowerId, Question, Verdict } from './core/index.ts';
export type { Board, Cell, Grid } from './board/index.ts';
export { PHASES, defineModule, nextYear, type GameState, type PhaseId, type RulesModule } from './engine/index.ts';

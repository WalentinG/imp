// Экран партии: строка сверху, вкладки, карта, карточка клетки, «Закончить ход».
import { seenBy } from '@imp/rules';
import { playing, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { cellCard } from './cellCard.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { economyScreen } from './economyScreen.ts';
import { mapView } from './mapView.ts';
import { powerName } from './names.ts';
import { politics, type Party } from './party.ts';

/** Вкладки первой версии; у каждой, кроме карты, — номер части плана, где она появится. */
const TABS: readonly (readonly [name: string, part: number])[] = [['Карта', 0], ['Хозяйство', 6], ['Рынок', 7], ['Наука', 7], ['Страны', 8]];

export interface GameActions {
  /** Считает ход и возвращает новую партию. */
  endTurn(): Party;
  /** Записывает черновик приказов и возвращает партию с ним. */
  setDraft(draft: Draft): Party;
  toStart(): void;
}

/** Чем кончилась партия для игрока или null, если она идёт. */
function ending({ game, me }: Party): string | null {
  const state = politics(game);
  if (state.winner) return state.winner === me ? 'Победа!' : `Победила ${powerName(state.winner)}.`;
  return playing(game.board, game.state.settings, state).includes(me) ? null : 'Ваша держава пала.';
}

export function gameScreen(party: Party, actions: GameActions): HTMLElement {
  const top = el('header');
  const map = mapView(party.game, (x, y) => card.pick(x, y));
  const card = cellCard(party, { draft: (next) => show(actions.setDraft(next)), hint: map.hint });
  const economy = economyScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const stub = el('p', { className: 'stub' });
  const end = button('Закончить ход', () => show(actions.endTurn()), 'wide main');

  const tabs = el('nav');
  const open = (index: number): void => {
    const [name, part] = TABS[index]!;
    [...tabs.children].forEach((tab, i) => tab.classList.toggle('on', i === index));
    map.root.hidden = card.root.hidden = part !== 0;
    economy.root.hidden = part !== 6;
    stub.hidden = part === 0 || part === 6;
    stub.textContent = `«${name}» появится в части ${part} плана экрана.`;
  };
  TABS.forEach(([name], i) => tabs.append(button(name, () => open(i))));

  let shown: Party['game'] | null = null;
  function show(now: Party): void {
    const { game, me } = now;
    const money = (seenBy(game, me).state.modules[STOCK] as StockState)[me]?.money ?? 0;
    const over = ending(now);
    top.replaceChildren(
      button('☰', actions.toStart),
      el('span', { textContent: `${powerName(me)} · ${game.state.year} · ход ${game.state.turn}` }),
      el('span', { textContent: `казна ${money} · области ${provincesHeld(game.state.settings, politics(game), me)} / ${provincesToWin(game.board, game.state.settings)}` }),
    );
    end.disabled = over !== null;
    end.textContent = over ? `Партия окончена. ${over}` : `Закончить ход${now.draft.length ? ` · приказов: ${now.draft.length}` : ''}`;
    // Черновик карту не меняет: она перерисовывается только с новым ходом.
    if (game !== shown) map.show((shown = game), me);
    card.show(now);
    economy.show(now);
  }

  const root = el('main', { className: 'game' }, top, tabs, map.root, economy.root, stub, card.root, end);
  open(0);
  show(party);
  return root;
}

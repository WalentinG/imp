// Экран партии: строка сверху, вкладки, карта, клетка под пальцем, «Закончить ход».
import { seenBy } from '@imp/rules';
import { playing, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { button, el } from './dom.ts';
import { mapView } from './mapView.ts';
import { powerName } from './names.ts';
import { politics, type Party } from './party.ts';

/** Вкладки первой версии; у каждой, кроме карты, — номер части плана, где она появится. */
const TABS: readonly (readonly [name: string, part: number])[] = [['Карта', 0], ['Хозяйство', 6], ['Рынок', 7], ['Наука', 7], ['Страны', 8]];

export interface GameActions {
  /** Считает ход и возвращает новую партию. */
  endTurn(): Party;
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
  const cellLine = el('p', { className: 'cell', textContent: 'Коснитесь клетки.' });
  const map = mapView(party.game, (_x, _y, about) => (cellLine.textContent = about));
  const stub = el('p', { className: 'stub' });
  const end = button('Закончить ход', () => show(actions.endTurn()), 'wide main');

  const tabs = el('nav');
  const open = (index: number): void => {
    const [name, part] = TABS[index]!;
    [...tabs.children].forEach((tab, i) => tab.classList.toggle('on', i === index));
    map.root.hidden = cellLine.hidden = part !== 0;
    stub.hidden = part === 0;
    stub.textContent = `«${name}» появится в части ${part} плана экрана.`;
  };
  TABS.forEach(([name], i) => tabs.append(button(name, () => open(i))));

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
    if (over) end.textContent = `Партия окончена. ${over}`;
    map.show(game, me);
  }

  const root = el('main', { className: 'game' }, top, tabs, map.root, stub, cellLine, end);
  open(0);
  show(party);
  return root;
}

// Итог хода: открывается сам после «Закончить ход». Листы — «Бои» (`fightPage.ts`, если игрок бился или где-то взяли область) и «Торговля» (`tradePage.ts`); «Дальше» ведёт на следующий.
// В конце партии первым лист «Конец»: чем кончилась и власть над Старым Светом. Кнопка боя на карте открывает тот же лист «Бои» на нужном бое.
import { atlasView } from './atlasView.ts';
import { autoPlan } from './autoStudy.ts';
import { el, fill } from './dom.ts';
import { seenOf } from './draft.ts';
import type { Ending } from './ending.ts';
import { fightPage } from './fightPage.ts';
import { fightsOf, type Fight } from './fights.ts';
import { politics, type Party } from './party.ts';
import { researchPlanOf } from './researchOrders.ts';
import { shell, type ShellParts } from './shell.ts';
import { flagImg } from './signView.ts';
import { play } from './soundPlayer.ts';
import { standingView } from './standingView.ts';
import { tradePage } from './tradePage.ts';
import { studiesOf } from './turnAhead.ts';
import { report, type Line } from './turnReport.ts';

export interface ReportActions {
  /** Строка ведёт на свою клетку или вкладку; экран итога перед этим закрывается. */
  go(line: Line): void;
  toStart(): void;
}

export interface ReportScreen {
  readonly root: HTMLElement;
  /** Показать итог последнего хода; `done` — итог закрыт: прочитан или, с `go`, покинут по строке — `go` ведёт на её место. */
  open(party: Party, done?: (go?: () => void) => void): void;
  /** Только лист «Бои», на бое за эту область. */
  fight(party: Party, province: number): void;
}

type Sheet = 'Конец' | 'Бои' | 'Торговля';
const SIGN: Readonly<Record<Sheet, string>> = { Конец: 'capital', Бои: 'arm:lineInfantry', Торговля: 'Рынок' };

/** Конец партии крупно: «Ваша держава пала» и ниже остальное. */
function endPage(party: Party, ending: Ending): HTMLElement {
  const flag = ending.kind === 'lost' || ending.kind === 'won' ? (politics(party.game).winner ?? party.me) : party.me;
  const cut = ending.text.search(/[!:.]/);
  const said = ending.text.slice(0, cut + (ending.text[cut] === '!' ? 1 : 0));
  const after = ending.text.slice(cut + 1).trim();
  return el('div', { className: `rp-end ${ending.kind}` }, el('div', { className: 'rp-fin' }, flagImg(flag), el('h2', { textContent: said }), after && el('p', { textContent: after[0]!.toUpperCase() + after.slice(1) })), standingView(party, seenOf(party)));
}

export function reportScreen(actions: ReportActions): ReportScreen {
  const view = shell('report sh-premium', null);
  const { root } = view;
  root.hidden = true;
  const next = el('div', { className: 'sh-next' });
  root.firstElementChild!.append(next);
  const atlas = atlasView();
  const close = (): void => void (root.hidden = true);
  const act = (text: string, onclick: () => void, className = 'sh-step'): HTMLElement => el('button', { type: 'button', className, textContent: text, onclick });

  function run(party: Party, only: number | null, done?: (go?: () => void) => void): void {
    const said = report(party);
    const { ending } = said;
    const fights: readonly Fight[] = fightsOf(party);
    const sheets: Sheet[] = only !== null ? ['Бои'] : [...(ending ? ['Конец' as const] : []), ...(fights.length ? ['Бои' as const] : []), 'Торговля'];
    let sheet = sheets[0]!;
    let at = Math.max(0, fights.findIndex((f) => f.id === String(only)));
    const leave = (line: Line): void => {
      const go = (): void => actions.go(line);
      close();
      if (done) done(go);
      else go();
    };
    const seen = seenOf(party);
    const studies = studiesOf(seen, party.me, researchPlanOf(seen, party.study.auto ? autoPlan(party).draft : party.draft, party.me));
    const turn = party.game.state.turn - 1;

    const show = (): void => {
      const name = turn > 0 ? `Итог хода ${turn}` : 'Первый ход';
      const parts: ShellParts = {
        title: name, hot: '', brief: sheets.length > 1 ? `Ход ${turn}` : '',
        ...(sheets.length > 1 ? { sections: sheets.map((s) => ({ name: s, sign: SIGN[s], on: s === sheet, go: () => (play('page'), (sheet = s), show()) })) } : {}),
        ...(sheet === 'Конец' ? { page: endPage(party, ending!) } : sheet === 'Бои' ? fightPage(party, atlas, { fights, at, go: (to) => (play('tick'), (at = to), show()) }) : tradePage(said, studies, leave)),
      };
      root.classList.toggle('rp-war', sheet === 'Бои');
      root.classList.toggle('rp-fin-on', sheet === 'Конец');
      view.show(party, parts);
      const after = sheets[sheets.indexOf(sheet) + 1];
      const buttons = ending ? [act('Новая партия', actions.toStart), act('Посмотреть карту', close, 'sh-label')]
        : [act(only !== null ? 'На карту' : 'Дальше', () => { if (after) return play('page'), (sheet = after), show(); close(); done?.(); }, only !== null ? 'sh-label' : 'sh-step')];
      next.classList.toggle('two', buttons.length > 1);
      fill(next, ...buttons);
    };
    root.hidden = false;
    show();
  }
  return { root, open: (party, done) => run(party, null, done), fight: (party, province) => run(party, province) };
}

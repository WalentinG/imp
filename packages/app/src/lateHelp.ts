// Что из приказов хода усилит область, но не поспеет к бою: новые полки (Ш6), улучшение (Ш12) и форт (Г26) — после боёв. Переброшенные полки уже защищают (Ш11), о них здесь нет. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { regimentsWord } from './battleView.ts';
import type { Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { forcesAt } from './forceOrders.ts';

/** «к бою не поспеют: 2 полка, форт»; нечему опоздать — пусто. */
export function lateHelp(seen: Game, me: PowerId, draft: Draft, province: number): string {
  const { board, state } = seen;
  const own = draft.filter((o) => o.power === me);
  const { town, cells } = board.provinces.get(province)!;
  const city = board.cells[town ?? cells[0]!]!;
  const home = board.cells[capitalOf(state.modules[POLITICS] as PoliticsState, me)]?.province === province;
  const hired = home ? own.filter((o) => o.order === 'enlist').reduce((n, o) => n + Number(o.count), 0) : 0;
  const here = new Set(forcesAt(seen, me, city, draft).regiments.map((r) => r.id));
  const better = own.some((o) => o.order === 'upgrade' && (o.regiments as string[]).some((id) => here.has(id)));
  const fort = (state.modules[CIVILIANS] as CiviliansState).works.some((w) => w.kind === 'fort' && w.power === me && w.cell === town) ||
    draftMarks(seen, me, draft).some(({ work, to }) => work?.kind === 'fort' && to.x === city.x && to.y === city.y);
  const late = [hired > 0 && regimentsWord(hired).replace(' ', '\u00a0'), better && 'улучшение', fort && 'форт'].filter(Boolean);
  return late.length ? `к бою не поспеют: ${late.join(', ')}` : '';
}

// Расчёт атаки строкой: шанс, наши полки против форта и гарнизона. Стоит у клетки перед приказом и под отданным приказом.
import { attackForecast, attackersOf } from './attackForecast.ts';
import { battleSheet } from './battleSheet.ts';
import { button, el } from './dom.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';

/** Ч3, Ч17: чем кончится бой, если пойдут все посланные туда полки и `more`, а защита останется как сейчас. Касание — лист с обеими сторонами. */
export function forecastRow(party: Party, to: number, more: readonly string[] = []): HTMLElement[] {
  const plan = attackForecast(party, to, [...new Set([...attackersOf(party.draft, party.me, to), ...more])]);
  if (!plan) return [];
  const { view, mood, why, chance } = plan;
  const army = view.attacker.troops.length;
  const odds = view.verdict;
  const say = `${odds}${why ? `: ${why}` : ''}`;
  const guards = chance === null ? '?' : String(view.defender.troops.length);
  const open = (): void => {
    const sheet = battleSheet(view, () => sheet.remove(), null, `Расчёт боя: идут все ${army} посланных сюда · так бой пойдёт скорее всего`);
    document.body.append(sheet);
  };
  const row = button('', open, `forecast ${mood}`);
  row.title = row.ariaLabel = `${say}. В бою полков ${army}; защита: ${view.fort.from ? `форт уровня ${view.fort.from}, ` : ''}полков ${guards}. Расчёт боя`;
  const count = (sign: string, n: string): HTMLElement => el('span', {}, icon(sign), el('b', { textContent: n }));
  row.append(el('b', { textContent: odds }), ...(why ? [el('small', { textContent: why })] : []),
    el('span', { className: 'fc-sides' }, count('arm:lineInfantry', String(army)), el('i', { textContent: 'против' }), view.fort.from > 0 && count('fort', String(view.fort.from)), count('arm:lineInfantry', guards), el('i', { textContent: '›' })));
  return [row];
}

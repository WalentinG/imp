// Расчёт атаки строкой: шанс, наши полки против форта и гарнизона. Стоит у клетки перед приказом и под отданным приказом.
import { attackForecast, attackersOf } from './attackForecast.ts';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { battleSheet, fighting } from './battleSheet.ts';
import { button, el } from './dom.ts';
import { seenOf } from './draft.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { attackPrice } from './turnCosts.ts';

/** Ч3, Ч17: чем кончится бой, если пойдут все посланные туда полки и `more`, а защита останется как сейчас. Касание — лист с обеими сторонами. */
export function forecastRow(party: Party, to: number, more: readonly string[] = []): HTMLElement[] {
  const plan = attackForecast(party, to, [...new Set([...attackersOf(party.draft, party.me, to), ...more])]);
  if (!plan) return [];
  const { view, mood, why, chance } = plan;
  const army = view.attacker.troops.length;
  const odds = view.verdict;
  const say = `${odds}${why ? `: ${why}` : ''}`;
  const names = new Set(view.attacker.troops.map((t) => t.id));
  const seen = seenOf(party);
  const price = attackPrice(seen, party.me, (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => names.has(r.id)));
  const [mine, guards] = [fighting(view.attacker.troops), chance === null ? '?' : fighting(view.defender.troops)];
  const open = (): void => {
    const sheet = battleSheet(view, () => sheet.remove(), null, `Расчёт боя: ${mine === String(army) ? `идут все ${army}` : `бьются ${mine}`} посланных сюда · так бой пойдёт скорее всего`);
    document.body.append(sheet);
  };
  const row = button('', open, `forecast ${mood}`);
  row.title = row.ariaLabel = `${say}. В бою полков ${mine}; защита: ${view.fort.from ? `форт уровня ${view.fort.from}, ` : ''}полков ${guards}. Поход стоит ${price}. Расчёт боя`;
  const count = (sign: string, n: string): HTMLElement => el('span', {}, icon(sign), el('b', { textContent: n }));
  row.append(el('b', { textContent: odds }), ...(why ? [el('small', { textContent: why })] : []),
    el('span', { className: 'fc-sides' }, count('arm:lineInfantry', mine), el('i', { textContent: 'против' }), view.fort.from > 0 && count('fort', String(view.fort.from)), count('arm:lineInfantry', guards), count('money', String(price)), el('i', { textContent: '›' })));
  return [row];
}

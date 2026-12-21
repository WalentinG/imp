// Расчёт боя до хода: бой без случайностей (Ч17), поэтому движок по тому, что видно сейчас, скажет итог заранее.
// Армия — все полки игрока, посланные в эту область (Ч3); защита — видимые чужие полки там и форт с его пушками. DOM нет.
import type { PowerId } from '@imp/rules';
import { GUNS, REGIMENTS } from '@imp/rules/content';
import { ARMY, battle, medalsOf, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, fortOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, hostOf, rulerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, gunsOf, type TechnologyState } from '@imp/rules/modules/technology';
import { sideName, sideOf, troopOf, verdictFor, type BattleView, type Side } from './battleView.ts';
import { seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { knowledge } from './unknown.ts';

export interface Forecast {
  readonly view: BattleView;
  readonly won: boolean;
  /** Почему не взять, одной фразой; нечего сказать — null. */
  readonly why: string | null;
}

/** Какие полки игрока черновик шлёт атаковать область `to`. */
export const attackersOf = (draft: Draft, me: PowerId, to: number): string[] =>
  draft.filter((o) => o.power === me && o.order === 'attack' && Number(o.to) === to).flatMap((o) => o.regiments as string[]);

/** Итог атаки на область по тому, что игрок видит сейчас; полков в ней нет — null. */
export function attackForecast(party: Party, to: number, names: readonly string[] = attackersOf(party.draft, party.me, to)): Forecast | null {
  const seen = seenOf(party);
  const { me } = party;
  const all = (seen.state.modules[ARMY] as ArmyState | undefined)?.regiments ?? [];
  const ours = all.filter((r) => names.includes(r.id));
  if (!ours.length) return null;
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const owner = rulerOf(politics, to);
  const theirs = all.filter((r) => r.province === to && r.owner !== me);
  const town = seen.board.provinces.get(to)?.town ?? null;
  const fort = town === null ? 0 : fortOf(seen.state.modules[CIVILIANS] as CiviliansState, town);
  const guns = gunsOf(seen.state.modules[TECHNOLOGY] as TechnologyState, owner === null ? null : hostOf(politics, owner));
  const result = battle(ours, theirs, fort, guns);
  const after = new Map(result.losses.map((l) => [l.regiment, l]));
  const known = knowledge(party);
  // Как в отчёте о бое: сила до и после, свойства вида; судьба — если бой пойдёт так (Ч19, Ч20).
  const side = (who: string | null, won: boolean, attacking: boolean, list: readonly Regiment[]): Side => sideOf(who, sideName(who, list.map((r) => r.owner), known.name), won, list.map((r) => {
    const loss = after.get(r.id);
    const [from, to] = [loss?.from ?? r.losses, loss?.to ?? r.losses];
    const medals = medalsOf(r.points);
    const gone = to >= 100;
    return troopOf(r.id, r.kind, from, to, gone, medals, 0, gone ? 'dead' : attacking ? (result.won ? 'entered' : 'fled') : result.won ? 'fled' : 'held');
  }));
  const [attacker, defender] = [side(me, result.won, true, ours), side(owner, !result.won, false, theirs)];
  const cell = provinceCell(seen, me, to);
  const view: BattleView = {
    place: provinceName(seen, me, to),
    ...(cell ? { cell } : {}),
    rounds: result.rounds,
    fort: { from: fort, to: result.silenced ? fort - 1 : fort },
    attacker,
    defender,
    ...verdictFor(me, attacker, defender, result.won),
    verdict: result.won ? 'Возьмёте' : 'Не возьмёте',
    after: [],
  };
  return { view, won: result.won, why: result.won ? null : whyNot(ours, fort, GUNS[guns].range) };
}

/** Ч10, Г28: форт не замечает полков без ружей и луков, а пушка форта бьёт дальше на 1. */
function whyNot(ours: readonly Regiment[], fort: number, gunRange: number): string | null {
  if (!fort) return null;
  const reach = Math.max(0, ...ours.filter((r) => REGIMENTS[r.kind].fire > 0).map((r) => REGIMENTS[r.kind].range));
  if (!reach) return 'без ружей, луков и пушек форт не взять';
  return reach < gunRange ? `пушка форта бьёт с ${gunRange}, ваши — с ${reach}` : null;
}

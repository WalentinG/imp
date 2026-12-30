// Войска племён: кто стоит на старте (Й15, Й56), рост (Й52), кони (Й53), лечение (Й54) и кто переходит хозяину колонии (Й41).

import { coastTouches, seaZones, type Board, type ProvinceId } from '../../board/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { PLAIN_TRIBE, REST, SETTLED, TRIBE_ARMIES, TRIBE_EDGE, TRIBE_GROWTH, TRIBE_HORSES, TRIBE_JOINS, isTribal, landWorth, type RegimentKind, type TribeArmy } from '../../content/index.ts';
import { capitalOf, type PoliticsState } from '../politics/api.ts';
import type { Regiment } from './api.ts';
import { newRegiment } from './enlist.ts';

type Politics = DeepReadonly<PoliticsState>;

const armyOf = (tribe: string): TribeArmy => TRIBE_ARMIES[tribe] ?? PLAIN_TRIBE;
const landsOf = (board: Board, politics: Politics, tribe: string): ProvinceId[] => [...board.provinces.keys()].filter((p) => politics.owners[p] === tribe);
const seat = (board: Board, politics: Politics, tribe: string): ProvinceId => board.cells[capitalOf(politics, tribe)]!.province;
/** Богатство — то, что видно по карте: что под горами на самом деле, гарнизон не выдаёт. */
const worthOf = (board: Board, province: ProvinceId): number => board.provinces.get(province)!.cells.reduce((sum, cell) => sum + landWorth(board.cells[cell]!.code), 0);

const coastal = (board: Board, province: ProvinceId): boolean => seaZones(board).cells.some((_, i) => coastTouches(board, province, i + 1));

/** Сколько полков в области на старте: столица, твердыня — самая богатая из прочих, окраина (Й56) — самая бедная из прочих у моря, обычная. */
function sizes(board: Board, politics: Politics, tribe: string): Map<ProvinceId, number> {
  const [plain, strong, main] = armyOf(tribe).sizes;
  const capital = seat(board, politics, tribe);
  const rest = landsOf(board, politics, tribe).filter((p) => p !== capital);
  const [top, ...others] = [...rest].sort((a, b) => worthOf(board, b) - worthOf(board, a) || a - b);
  const edge = others.reverse().find((p) => coastal(board, p));
  return new Map([[capital, main], ...rest.map((p): [ProvinceId, number] => [p, p === top ? strong : p === edge ? Math.min(TRIBE_EDGE, plain - 1) : plain])]);
}

/** Й53: до нужной доли на коней садятся те, кто раньше в списке; потери и медали остаются. */
function mount(regiments: readonly Regiment[], tribe: string, provinces: readonly ProvinceId[], percent: number): Regiment[] {
  const chosen = new Set(provinces.flatMap((p) => {
    const here = regiments.filter((r) => r.owner === tribe && r.province === p);
    const need = Math.floor((here.length * armyOf(tribe).riders * percent) / 10_000) - here.filter((r) => r.kind === 'horseWarriors').length;
    return here.filter((r) => r.kind !== 'horseWarriors').slice(0, Math.max(0, need)).map((r) => r.id);
  }));
  // Имя новое: по нему отчёт о бое узнаёт вид погибшего.
  return regiments.reduce((out: Regiment[], r) => [...out, chosen.has(r.id) ? { ...newRegiment([...regiments, ...out], tribe, 'horseWarriors', r.province), losses: r.losses, points: r.points } : r], []);
}

/** Й15: полки во всех областях племени; `turn` — освобождённое племя (Й44) сразу такое, каким выросло бы к этому ходу. */
export function settleTribe(regiments: readonly Regiment[], board: Board, politics: Politics, tribe: string, turn = 1): Regiment[] {
  const { foot } = armyOf(tribe);
  const out = [...regiments];
  const grown = TRIBE_GROWTH.filter((t) => t <= turn).length;
  const posts = sizes(board, politics, tribe);
  for (const [province, size] of posts) for (let i = 0; i < size + grown; i++) out.push(newRegiment(out, tribe, foot[i % foot.length]!, province));
  return mount(out, tribe, [...posts.keys()], Math.max(0, ...TRIBE_HORSES.filter(([t]) => t <= turn).map(([, percent]) => percent)));
}

/** Й52–Й54: ход независимого племени: кто не дрался, лечится; в свой срок в каждой области ещё полк, и часть садится на коней. */
export function tendTribe(regiments: readonly Regiment[], board: Board, politics: Politics, tribe: string, turn: number, fought: ReadonlySet<string>): Regiment[] {
  const { foot, sizes: [plain] } = armyOf(tribe);
  const lands = landsOf(board, politics, tribe);
  const out = regiments.map((r) => (r.owner === tribe && r.losses && !fought.has(r.id) && lands.includes(r.province) ? { ...r, losses: Math.max(0, r.losses - REST) } : r));
  const wave = TRIBE_GROWTH.indexOf(turn);
  if (wave >= 0) for (const province of lands) out.push(newRegiment(out, tribe, foot[(plain + wave) % foot.length]!, province));
  const horses = TRIBE_HORSES.find(([t]) => t === turn);
  return horses ? mount(out, tribe, lands, horses[1]) : out;
}

/** Й41: полки племени, которые переходят хозяину, уже войсками Старого Света; остальные расходятся по домам — даром армия не достаётся, и кормить её не надо. */
export function joining(guards: readonly Regiment[], capital: ProvinceId): Regiment[] {
  const taken = new Map<ProvinceId, number>();
  return guards
    .filter(({ province }) => {
      taken.set(province, (taken.get(province) ?? 0) + 1);
      return taken.get(province)! <= TRIBE_JOINS[province === capital ? 'capital' : 'province'];
    })
    .map((r) => ({ ...r, kind: settled(r.kind) }));
}
const settled = (kind: RegimentKind): RegimentKind => (isTribal(kind) ? SETTLED[kind] : kind);

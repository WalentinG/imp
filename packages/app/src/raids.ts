// Перехват и погоня для листа «Бои»: кто чей груз поймал, что взял и что утонуло (Щ38), как обстреляли суда порта (Щ40) и кто ушёл от погони (Щ25). Только дела игрока. DOM нет.
import type { Good } from '@imp/rules/content';
import { NAVY, type Caught, type Evaded, type Hit, type NavyState, type Raided } from '@imp/rules/modules/navy';
import { readRegiment } from './battleView.ts';
import { seenOf } from './draft.ts';
import { crewsOf, tollOf, type Camp, type Fight } from './fights.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';

type Name = (id: string) => string;

/** Корабли стороны под огнём; `n` потопленных. */
function side(who: string, name: Name, role: string, hits: readonly Hit[], toll: string): Camp & { dead: number } {
  const ships = hits.filter((h) => h.owner === who).map((h) => ({ kind: readRegiment(h.id).kind, before: 100 - h.before, after: Math.max(0, 100 - h.after), fate: h.after >= 100 ? 'dead' as const : 'held' as const, medal: 0 }));
  return { who, name: name(who), role, toll: ships.length ? tollOf(ships, 'потоплено') : toll, crews: crewsOf('ships', ships), dead: ships.filter((s) => s.fate === 'dead').length };
}

const add = (to: Partial<Record<Good, number>>, goods: object): void => {
  for (const [good, n] of Object.entries(goods) as [Good, number][]) to[good] = (to[good] ?? 0) + n;
};

/** По листу на охотника и порт: перевозка и торговля вместе. */
function raids(party: Party, name: Name): Fight[] {
  const { me, events } = party;
  const seen = seenOf(party);
  const groups = new Map<string, Caught[]>();
  for (const { type, data } of events) {
    const d = data as Caught;
    if (type !== 'navy/caught' || (d.hunter !== me && d.power !== me)) continue;
    const key = `${d.hunter}|${d.power}|${d.port}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups].map(([key, all]): Fight => {
    const { hunter, power, port } = all[0]!;
    const goods: Partial<Record<Good, number>> = {};
    const prize: Partial<Record<Good, number>> = {};
    for (const c of all) (add(goods, c.goods), add(prize, c.prize));
    const sum = (t: object): number => (Object.values(t) as number[]).reduce((a, b) => a + b, 0);
    const [caught, took] = [sum(goods), sum(prize)];
    // Обстрел один на охоту; порт у него — столица или порт блокады.
    const hits = events.filter((e) => e.type === 'navy/raided').map((e) => e.data as Raided).find((r) => r.hunter === hunter && r.power === power)?.ships ?? [];
    const [a, b] = [side(hunter, name, 'перехватывает', hits, 'без боя'), side(power, name, 'везёт груз', hits, 'без боя')];
    const cell = seen.board.cells[port]!;
    const mine = hunter === me;
    return {
      id: `raid:${key}`, place: provinceName(seen, me, cell.province), verdict: `${mine ? 'Мы перехватили груз' : 'Наш груз перехвачен'}`, tone: mine ? 'good' : 'bad', cell: { x: cell.x, y: cell.y }, overseas: false, camps: [a, b],
      goods, note: took >= caught ? `${mine ? 'всё наше' : 'всё досталось врагу'}` : took ? `${mine ? 'нам' : 'врагу'} — ${took}, утонуло — ${caught - took}` : 'всё утонуло: в трюмах нет места',
      lost: { mine: (mine ? a : b).dead, theirs: (mine ? b : a).dead },
    };
  });
}

/** Погоня: догоняли мы или нас, и враг ушёл под залпом. */
const chases = ({ me, events }: Party, name: Name): Fight[] => events.filter((e) => e.type === 'navy/evaded').map((e) => e.data as Evaded).filter((d) => d.seeker === me || d.evader === me).map((d): Fight => {
  const mine = d.evader === me;
  const [a, b] = [side(d.seeker, name, 'догоняет', [], ''), side(d.evader, name, 'уходит', d.hits ?? [], 'без потерь')];
  return { id: `chase:${d.zone}:${d.seeker}:${d.evader}`, place: 'Погоня в море', verdict: mine ? 'Мы ушли' : 'Враг ушёл', tone: mine ? 'good' : 'bad', overseas: false, camps: [a, b], lost: mine ? { mine: b.dead, theirs: 0 } : { mine: 0, theirs: b.dead } };
});

export const seaRaids = (party: Party, name: Name): Fight[] => [...raids(party, name), ...chases(party, name)];

/** Порты, которые флот игрока запер, но за ход никого не поймал и ни с кем не встретился. */
export function emptyBlockades(party: Party): { port: number; name: string }[] {
  const { me, events } = party;
  const seen = seenOf(party);
  // Встреча или улов хода уже рассказаны на листе «Бои».
  if (events.some((e) => ['navy/caught', 'navy/battle', 'navy/evaded'].includes(e.type) && Object.values(e.data as object).includes(me))) return [];
  const ports = new Set((seen.state.modules[NAVY] as NavyState).ships.flatMap((s) => (s.owner === me && s.mission?.kind === 'blockade' && s.mission.port !== undefined ? [s.mission.port] : [])));
  return [...ports].map((port) => ({ port, name: provinceName(seen, me, seen.board.cells[port]!.province) }));
}

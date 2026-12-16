// Замер 10д, пункт 1: шесть ботов с характерами «по стране» на карте с Новым Светом. В npm test не входит.
//   node tournament/colonies.ts --games 1-12 [--turns 200]
import { parseArgs } from 'node:util';
import type { PowerId } from '@imp/rules';
import { newWorld } from '../../rules/test/newWorld.ts';
import { bot, byCountry } from '../src/index.ts';
import { SIX } from './maps.ts';
import { raids } from './newWorld.ts';
import { play } from './play.ts';

const { values } = parseArgs({ options: { games: { type: 'string', default: '1-12' }, turns: { type: 'string', default: '200' } } });
const [from, to = from] = values.games!.split('-').map(Number) as [number, number?];
const cast = byCountry(SIX);
const total = { colonies: {} as Record<PowerId, number>, bought: {} as Record<PowerId, number>, raided: {} as Record<PowerId, number>, wins: {} as Record<PowerId, number>, refused: {} as Record<string, number> };
const add = (to: Record<string, number>, key: string): void => void (to[key] = (to[key] ?? 0) + 1);

console.log('| Партия | Победил | Ход | Колоний | Куплено клеток | Областей племён с моря | Отказов приказам |\n|' + ' --- |'.repeat(7));
for (let n = from; n <= to!; n++) {
  const sum = { colonies: 0, bought: 0, raided: 0, refused: 0 };
  const played = play(newWorld(n), (power) => (game, p) => bot(game, p, cast[power]), Number(values.turns), (events, before) => {
    for (const { type, data } of events) {
      const d = data as { power?: PowerId; host?: PowerId; reason?: string; order?: { order: string } };
      if (type === 'politics/colonized') (sum.colonies++, add(total.colonies, String(d.host ?? d.power)));
      if (type === 'civilians/bought') (sum.bought++, add(total.bought, d.power!));
      if (type === 'stock/refused') (sum.refused++, add(total.refused, `склад: ${d.reason}`));
      if (type === 'engine/orderRejected' || type.endsWith('/orderDropped')) (sum.refused++, add(total.refused, `${d.order?.order}: ${d.reason}${d.reason === "высадка сорвана" ? ` (${(d.order as { power?: string } | undefined)?.power})` : ""}`));
    }
    for (const c of raids(events, before)) (sum.raided++, add(total.raided, c.power));
  });
  if (played.winner) add(total.wins, played.winner);
  console.log(`| ${[n, played.winner ?? 'никто', played.turns, sum.colonies, sum.bought, sum.raided, sum.refused].join(' | ')} |`);
}
console.log('\nКолонии:', total.colonies, '\nКуплено клеток:', total.bought, '\nОбласти племён:', total.raided, '\nПобеды:', total.wins, '\nОтказы:', total.refused);

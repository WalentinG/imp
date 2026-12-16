// Замер части 9д: npm run balance:newworld. 24 партии, минуты две-три; в npm test не входит.
//   --games 1-12   номера партий: прогон можно разделить на части и пустить рядом
import { parseArgs } from 'node:util';
import { GAMES, balanced, colonists, duel, type Duel } from './newWorld.ts';

const { values } = parseArgs({ options: { games: { type: 'string', default: `1-${GAMES}` } } });
const [from, to = from] = values.games!.split('-').map(Number) as [number, number?];
if (!(from >= 1 && to! >= from)) throw new Error(`Не понял: ${values.games}`);

const TITLE = { colonist: 'колонизатор', warrior: 'воин' } as const;
const duels: Duel[] = [];
console.log('| Партия | Колонизаторы | Победил | Ход | Колоний | Клеток куплено | Богатства колонизаторов | Областей племён с моря |\n|' + ' --- |'.repeat(8));
for (let n = from; n <= to!; n++) {
  const { played: _, ...d } = duel(n);
  duels.push(d);
  console.log(`| ${[n, colonists(n).join(', '), d.won ? `${TITLE[d.won]} (${d.winner})` : 'никто', d.turns, d.colonies, d.bought, `$${d.riches}`, d.raided].join(' | ')} |`);
}
const count = (who: Duel['won']): number => duels.filter((d) => d.won === who).length;
console.log(`\nКолонизатор — воин: ${count('colonist')} — ${count('warrior')}, без победителя ${count(null)} из ${duels.length}. Условие 9д: ${balanced(duels) ? 'выполнено' : 'не выполнено'}`);

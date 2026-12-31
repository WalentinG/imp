// Партия человека для работы над ботами. Файл — из меню игры, «Скачать журнал».
//   npm run journal:human -- файл.jsonl.gz                 партии: силы по ходам, чем приказы человека не похожи на бота
//   … --turn 24          один ход: приказы человека и бота рядом
//   … --drill 24 --for 30   бот садится на место человека с хода 24 и играет 30 ходов: у кого вышло лучше
//   … --party имя        одна партия из файла (иначе — все)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { FIELDS, botOrders, drifted, drill, forceOf, forces, habits, type Force } from './human/compare.ts';
import { gameAt, readJournals, type Journal, type Turn } from './human/read.ts';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { turn: { type: 'string' }, drill: { type: 'string' }, for: { type: 'string', default: '30' }, party: { type: 'string' } } });
if (!positionals[0]) throw new Error('Нужен файл журнала: npm run journal:human -- файл.jsonl.gz');

const HEAD = `${'ход'.padEnd(6)}${'кто'.padEnd(12)}${['области', 'полки', 'боевые', 'купцы', 'рабочие', 'науки', 'казна'].map((n) => n.padStart(9)).join('')}`;
const row = (turn: number, who: string, force: Force): string => `${String(turn).padEnd(6)}${who.padEnd(12)}${FIELDS.map((f) => String(force[f]).padStart(9)).join('')}`;
const at = (journal: Journal, asked: string): Turn => {
  const turn = journal.turns.find((t) => t.turn === Number(asked));
  if (!turn) throw new Error(`В журнале ${journal.name} нет хода ${asked}`);
  return turn;
};

function overview(journal: Journal): void {
  const { me, turns, now } = journal;
  console.log(HEAD);
  for (const point of [...turns.filter(({ turn }, i) => i === 0 || turn % 10 === 0), ...(now ? [now] : [])]) {
    const table = forces(gameAt(journal, point));
    const [best] = Object.entries(table).filter(([p]) => p !== me).sort(([, a], [, b]) => b.held - a.held || b.regiments - a.regiments);
    if (table[me]) console.log(row(point.turn, `${me} *`, table[me]));
    if (best) console.log(row(point.turn, ...best));
  }
  const drift = drifted(journal);
  console.log(drift.length ? `\nНынешние правила считают иначе ходов: ${drift.length} (первый — ${drift[0]})` : '\nНынешние правила считают все ходы так же');
  console.log(`\n${'приказ'.padEnd(20)}${'человек'.padStart(9)}${'бот'.padStart(9)}`);
  for (const [order, n] of Object.entries(habits(journal)).sort(([, a], [, b]) => Math.abs(b.human - b.bot) - Math.abs(a.human - a.bot))) console.log(`${order.padEnd(20)}${String(n.human).padStart(9)}${String(n.bot).padStart(9)}`);
}

// npm запускает из папки пакета, а путь дают оттуда, где стоят.
for (const journal of readJournals(readFileSync(resolve(process.env.INIT_CWD ?? '.', positionals[0])))) {
  if (values.party && journal.name !== values.party) continue;
  const { turns, now, me } = journal;
  console.log(`\n${journal.name}: мир ${journal.world}, ходы ${turns[0]?.turn ?? '—'}–${turns.at(-1)?.turn ?? '—'}${now?.ending ? `, конец: ${now.ending}` : ''}`);
  try {
    if (values.turn) {
      const turn = at(journal, values.turn);
      for (const [who, orders] of [['человек', turn.mine], ['бот', botOrders(journal, turn)]] as const) console.log(`${who}:\n${orders.map((o) => `  ${JSON.stringify(o)}`).join('\n') || '  —'}`);
    } else if (values.drill) {
      const from = at(journal, values.drill);
      const end = drill(journal, from, Number(values.for));
      const real = [...turns, ...(now ? [now] : [])].find(({ turn }) => turn === end.state.turn);
      console.log(HEAD);
      console.log(row(from.turn, 'было', forceOf(gameAt(journal, from), me)));
      if (real) console.log(row(real.turn, 'человек', forceOf(gameAt(journal, real), me)));
      console.log(row(end.state.turn, 'бот', forceOf(end, me)));
    } else overview(journal);
  } catch (error) {
    // Чужая партия файла другой версии остальным не мешает.
    console.log(error instanceof Error ? error.message : error);
  }
}

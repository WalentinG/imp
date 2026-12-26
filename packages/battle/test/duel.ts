// Прогоны «компьютер против компьютера»: кто побеждает, за сколько ходов, сколько осталось. Запуск: npm run duel
import { PRESETS, act, autoplay, green, makeBattle, type Plan } from '../src/core/index.ts';

export function run(a: string, d: string, extra: Partial<Plan> = {}, games = Number(process.env.GAMES ?? 40)): string {
  let wins = 0, turns = 0, left = [0, 0], why: Record<string, number> = {};
  for (let seed = 1; seed <= games; seed++) {
    const b = makeBattle({ land: 'plain', fort: 0, guns: 'royal', seed, armies: [PRESETS[a]!, PRESETS[d]!], ...extra });
    autoplay(b, (action) => act(b, action));
    if (!b.over) throw new Error(`бой ${a}–${d} №${seed} не кончился`);
    wins += b.over.winner === 0 ? 1 : 0;
    turns += b.turn;
    why[b.over.why] = (why[b.over.why] ?? 0) + 1;
    for (const side of [0, 1] as const) left[side]! += b.units.filter((u) => u.side === side && u.fate === 'ok').reduce((s, u) => s + green(u), 0) / b.units.filter((u) => u.side === side).length;
  }
  return `${a} → ${d}${extra.fort ? ` форт ${extra.fort}` : ''}${extra.land && extra.land !== 'plain' ? ` ${extra.land}` : ''}: атака взяла ${Math.round((100 * wins) / games)}%, ходов ${(turns / games).toFixed(1)}, осталось сил ${Math.round(left[0]! / games)} и ${Math.round(left[1]! / games)}, ${JSON.stringify(why)}`;
}

if (process.argv[1]?.endsWith('duel.ts')) {
  const only = process.argv[2];
  const t = Date.now();
  for (const [a, d, extra] of [
    ['era1', 'era1'], ['era2', 'era2'], ['era3', 'era3'], ['era4', 'era4'], ['era2', 'era1'], ['era1', 'era2'], ['era3', 'era2'],
    ['era2', 'tribe'], ['era1', 'horde'], ['cav2', 'era2'], ['era2', 'era2', { land: 'woods' }], ['era2', 'era2', { land: 'hills' }],
    ['siege2', 'era1', { fort: 1 }], ['era2', 'era1', { fort: 1 }], ['siege2', 'era2', { fort: 2 }], ['era3', 'era2', { fort: 2 }], ['era4', 'era3', { fort: 3, guns: 'heavy' }], ['cav2', 'era1', { fort: 1 }],
  ] as [string, string, Partial<Plan>?][]) if (!only || (only === 'mirror' ? a === d && !extra : false)) console.log(run(a, d, extra));
  console.log(`${Date.now() - t} мс`);
}

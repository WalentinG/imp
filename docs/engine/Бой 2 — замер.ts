import { battle2, type Opt } from './Бой 2 — черновик.ts';
const R = new URL('../../packages/rules/src/', import.meta.url).pathname;
const { battle } = await import(R + 'modules/army/battle.ts');
let s = 7; const rnd = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; };
const roll = (b: number) => { if (!b) return 0; const c = rnd(10); return Math.max(1, Math.round((b * (c === 0 ? 50 : c === 1 ? 150 : 70 + rnd(61))) / 100)); };
const N: any = { P: 'pikemen', B: 'bowmen', K: 'knights', S: 'squires', L: 'levies', A: 'arquebusiers', C: 'culverin', s: 'spearmen', c: 'clubmen', a: 'archers', H: 'horseArtillery', M: 'musketeers', h: 'halberdiers', l: 'lancers' };
const army = (t: string) => [...t.replace(/(\d+)(\D)/g, (_, n, k) => k.repeat(+n))].map((k, i) => ({ id: k + i, kind: N[k], losses: 0, points: 0 }));
const T = 300;
function row(name: string, a: string, d: string, fort = 0, opt: Opt = {}) {
  let ow = 0, ob = 0, nw = 0, nb = 0;
  for (let i = 0; i < T; i++) { const o = battle(army(a), army(d), fort, 'royal', roll); ow += +o.won; ob += o.losses.slice(0, army(a).length).filter((l: any) => l.to >= 50).length; const n = battle2(army(a), army(d), fort, roll, opt); nw += +n.won; nb += n.broken; }
  console.log(`${name.padEnd(46)} ${a.padEnd(8)} → ${(d || '—').padEnd(6)} ф${fort} | было ${String(Math.round(ow / 3)).padStart(3)}% разб ${(ob / T).toFixed(1)} | стало ${String(Math.round(nw / 3)).padStart(3)}% разб ${(nb / T).toFixed(1)}`);
}
console.log('— ФОРТ');
row('СКРИН: пики, 2 улан, 2 кон. арт.', 'P2l2H', '', 1); row('то же + 2 пикинёра в форте', 'P2l2H', '2P', 1); row('2 кон. арт. + каливермены (пример свода)', '2H' + 'P', '', 1);
for (const a of ['1P', '2P', '3P', '2PB', '3B', '5B', '2P2B', '3K']) row('форт 1 без полков', a, '', 1);
for (const a of ['3P', '4P', '4P2B', '6P', '3P2C', '3P3C', '5B', '8B', '4P2H']) row('форт 1 + 2 пикинёра', a, '2P', 1);
for (const a of ['6P', '8P', '6P3B', '4P4A', '6P2C', '11B', '9A']) row('столица малой: форт 1 + 2P 2A', a, '2P2A', 1);
for (const a of ['4P', '6P', '4P2C', '6P2C']) row('форт 2 без полков', a, '', 2);
for (const a of ['6P', '6P2C', '8P3C']) row('форт 2 + 2P 2A', a, '2P2A', 2);
console.log('— РОДА ВОЙСК, поле');
row('рыцари на лучников', '3K', '3B'); row('рыцари на лучников, лес', '3K', '3B', 0, { ground: 'forest' });
row('рыцари на пики', '3K', '3P'); row('пики на рыцарей', '3P', '3K'); row('пики на пики', '3P', '3P'); row('4 пики на 3', '4P', '3P');
row('рыцари на пушки без заслона', '3K', '3C'); row('рыцари на пушки за пиками', '3K', '2P2C'); row('4 рыцаря на пушки за пиками', '4K', '2P2C');
row('смешанные на пики', '2P2B2K', '6P'); row('пики на смешанных', '6P', '2P2B2K'); row('рыцари на смешанных', '6K', '2P2B2K'); row('лучники на пики', '6B', '4P'); row('пики на лучников', '4P', '6B');
row('казаки на кон. арт. за алебардами', '4'.replace('4','') + '3SH'.replace('S','S'), '2h2H'); row('уланы на мушкетёров', '3l', '3M'); row('мушкетёры на улан', '3M', '3l'); row('алебарды на мушкетёров', '4h', '3M'); row('мушкетёры на алебарды', '3M', '4h'); row('2h2M2l на 6h', '2h2M2l', '6h'); row('6h на 2h2M2l', '6h', '2h2M2l');
row('аркебузиры на рыцарей', '3A', '3K'); row('рыцари на аркебузиров', '3K', '3A'); row('ополчение на пики', '5L', '3P');
console.log('— ЗЕМЛЯ: 4 пики на 3 пики; 2P2B2K на 2P2B');
for (const ground of ['open', 'forest', 'hills', 'mountains', 'swamp'] as const) { row(ground, '4P', '3P', 0, { ground }); row(ground, '2P2B2K', '2P2B', 0, { ground }); row(ground + ' 5P на 3P', '5P', '3P', 0, { ground }); }
row('высадка с моря', '4P', '3P', 0, { landing: true }); row('высадка с моря 5P', '5P', '3P', 0, { landing: true });
console.log('— ПЛЕМЕНА: окраина (3 полка) и обычная (5), стартовые 2P+B');
for (const [n, d] of [['ацтеки 3', 'scs'], ['тупи 3', '3a'], ['ирокезы 3', '3c'], ['чибча 2', '2s'], ['сиу 3', 'aca'], ['ацтеки 5', 'scscs'], ['тупи 5', '5a']] as const) { row(n, '2PB', d); row(n + ' лес', '2PB', d, 0, { ground: 'forest' }); row(n + ' высадка', '2PB', d, 0, { landing: true }); }

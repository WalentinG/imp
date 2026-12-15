// Время расчёта по этапам и число предметов. Запуск: npm run bench [-- номер тип]
import { WORLD_KINDS, WorldBuilder } from '../dist/index.js';
const seed = +(process.argv[2] || 4), kinds = process.argv[3] ? [process.argv[3]] : WORLD_KINDS;
for (const kind of kinds) {
  const b = new WorldBuilder({ seed, kind }); const t0 = performance.now(); const w = b.world(); const total = performance.now() - t0;
  const st = b.stats(), by = {};
  for (const it of w.items) by[it.role] = (by[it.role] || 0) + 1;
  console.log(`\n${kind} ${seed}: ${w.cols}×${w.rows} клеток, всего ${total.toFixed(0)} мс, предметов ${w.items.length} ${JSON.stringify(by)}`);
  for (const n of b.stages) console.log(`  ${String(n).padEnd(12)} ${st[n].ms.toFixed(1).padStart(8)} мс`);
  // частичная перегенерация: только свет леса, затем только расстановка
  for (const [name, patch] of [['свет леса', { forest: { light: { innerDark: 0.4 } } }], ['расстановка леса', { forest: { placement: { groupAt: 0.55 } } }], ['рельеф', { relief: { broad: 0.4 } }]]) {
    const dirty = b.update({ config: patch }); const t = performance.now(); b.world();
    console.log(`  смена «${name}»: пересчитано ${dirty.length} из ${b.stages.length} этапов (${dirty.join(', ')}), ${(performance.now() - t).toFixed(0)} мс`);
  }
}

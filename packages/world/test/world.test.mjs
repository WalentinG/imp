import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as dmath from '../dist/core/dmath.js';
import { DEFAULT_TREE_CATALOG, generate, registerTreeCatalog, WorldBuilder } from '../dist/index.js';
import { caseName, digest, GOLDEN_CASES } from '../scripts/digest.mjs';

const golden = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));

test('повторяемость: один номер и тип дают один и тот же мир', () => {
  for (const kind of ['ref', 'islands']) assert.equal(digest(generate({ seed: 12, kind })), digest(generate({ seed: 12, kind })));
  assert.notEqual(digest(generate({ seed: 12, kind: 'ref' })), digest(generate({ seed: 13, kind: 'ref' })));
});

test('эталонные миры не изменились', () => {
  for (const c of GOLDEN_CASES) {
    const w = generate(c), g = golden[caseName(c)];
    assert.ok(g, 'нет эталона для ' + caseName(c));
    assert.equal(w.items.length, g.items, caseName(c) + ': число предметов');
    assert.equal(digest(w), g.digest, caseName(c) + ': мир изменился. Если это намеренно, запусти npm run golden');
  }
});

test('своя математика совпадает со штатной', () => {
  let m = 0;
  const rel = (a, b) => Math.abs(a - b) / Math.max(1e-300, Math.abs(b));
  for (let i = 0; i < 4000; i++) {
    const x = (i - 2000) / 37.3;
    m = Math.max(m, rel(dmath.exp(x / 3), Math.exp(x / 3)), Math.abs(dmath.sin(x) - Math.sin(x)), Math.abs(dmath.cos(x) - Math.cos(x)));
    if (i > 0) m = Math.max(m, rel(dmath.pow(i / 4000, 1.7), Math.pow(i / 4000, 1.7)), Math.abs(dmath.log(i / 7) - Math.log(i / 7)));
  }
  assert.ok(m < 1e-13, 'наибольшее отклонение ' + m);
  assert.equal(dmath.exp(0), 1); assert.equal(dmath.pow(0, 1.7), 0); assert.equal(dmath.pow(1, 1.7), 1); assert.equal(dmath.exp(-1e6), 0);
});

test('частичная перегенерация: пересчитывается только затронутое', () => {
  const b = new WorldBuilder({ seed: 4, kind: 'ref' });
  b.world();
  const keep = { ridges: b.get('ridges'), rivers: b.get('rivers'), settlement: b.get('settlement'), height: b.get('height'), forest: b.get('forest'), coast: b.get('coast') };
  // свет леса: деревья остаются на местах
  assert.deepEqual(b.update({ config: { forest: { light: { innerDark: 0.5 } } } }), ['plantTint', 'items']);
  b.world();
  assert.equal(b.get('forest'), keep.forest);
  // расстановка леса: рельеф, реки и поселения не трогаются
  assert.deepEqual(b.update({ config: { forest: { placement: { groupAt: 0.6 } } } }), ['forest', 'undergrowth', 'rocks', 'coastRocks', 'plantTint', 'items']);
  b.world();
  for (const k of ['ridges', 'rivers', 'settlement', 'height', 'coast']) assert.equal(b.get(k), keep[k], k);
  assert.notEqual(b.get('forest'), keep.forest);
  // где растёт лес
  assert.deepEqual(b.update({ config: { forest: { distribution: { density: 0.6 } } } }), ['forestField', 'forest', 'undergrowth', 'rocks', 'coastRocks', 'plantTint', 'items']);
  // рельеф: берег, хребты, реки и поселения остаются
  const dirty = b.update({ config: { relief: { broad: 0.4 } } });
  assert.ok(dirty.includes('height') && !dirty.some((n) => ['coast', 'ridges', 'massifs', 'rivers', 'settlement'].includes(n)));
  // береговые скалы стоят последними: лес не пересчитывается
  b.world();
  assert.deepEqual(b.update({ config: { coastRocks: { clusterTh: 0.4 } } }), ['coastRocks', 'items']);
  // те же настройки ничего не сбрасывают
  assert.deepEqual(b.update({ config: { coastRocks: { clusterTh: 0.4 } } }), []);
  // другой номер мира сбрасывает всё
  b.world();
  assert.equal(b.update({ seed: 5 }).length, b.stages.length);
});

test('изоляция: настройки леса не меняют горы, реки, поселения и высоты', () => {
  const a = generate({ seed: 7, kind: 'continent' });
  const b = generate({ seed: 7, kind: 'continent', config: { forest: { eco: { attempts: 6000 }, placement: { treeAttempts: 9000, groupAttempts: 1000 }, distribution: { density: 1 } }, undergrowth: { clutter: 50 } } });
  assert.deepEqual(b.ridges, a.ridges); assert.deepEqual(b.rivers, a.rivers); assert.deepEqual(b.placements, a.placements); assert.deepEqual(b.massifs, a.massifs);
  for (let i = 0; i < 400; i++) { const x = (i % 20) * 1.1, z = Math.floor(i / 20) * 1.1; assert.equal(b.heightAt(x, z), a.heightAt(x, z)); }
  assert.notEqual(b.items.filter((i) => i.role === 'plant').length, a.items.filter((i) => i.role === 'plant').length);
});

test('каталог деревьев меняется без изменения расстановки', () => {
  const one = DEFAULT_TREE_CATALOG.assets['trees2/0'];
  const pools = {};
  for (const k of Object.keys(DEFAULT_TREE_CATALOG.pools)) pools[k] = { parts: [{ share: 1, assets: [one.id] }], scale: DEFAULT_TREE_CATALOG.pools[k].scale };
  registerTreeCatalog({ id: 'only-oak', assets: { [one.id]: one }, pools });
  const a = new WorldBuilder({ seed: 4, kind: 'ref', config: { forest: { model: 'classic' } } }), b = new WorldBuilder({ seed: 4, kind: 'ref', config: { forest: { model: 'classic', catalog: 'only-oak' } } });
  const fa = a.get('forest').items, fb = b.get('forest').items;
  assert.equal(fa.length, fb.length);
  fa.forEach((it, i) => { assert.equal(fb[i].x, it.x); assert.equal(fb[i].z, it.z); });
  assert.ok(fb.every((it) => it.asset === 'trees2/0'));
  assert.ok(fa.some((it) => it.asset !== 'trees2/0'));
  assert.throws(() => registerTreeCatalog({ id: 'broken', assets: {}, pools: {} }));
});

test('лес: деревья стоят на суше, не в русле, не на дороге и не на постройках', () => {
  for (const c of [{ seed: 4, kind: 'ref' }, { seed: 7, kind: 'coast' }]) {
    const b = new WorldBuilder(c), w = b.world(), trees = b.get('forest').items;
    assert.ok(trees.length > 50, 'деревьев ' + trees.length);
    const near = (lines, x, z) => { let m = 99; for (const L of lines) for (const p of L) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z)); return m; };
    for (const t of trees) {
      assert.ok(w.shore.at(t.x, t.z) > 0, 'дерево в воде');
      assert.ok(w.heightAt(t.x, t.z) >= 0.07);
      assert.ok(near(w.rivers, t.x, t.z) > 0.15, 'дерево в русле');
      assert.ok(t.density > 0 && t.density <= 1 && t.asset);
      for (const p of w.placements) if (p.solid) assert.ok(Math.hypot(t.x - p.x, (t.z - p.z + 0.2) * 1.4) > 0.3, 'дерево на постройке');
    }
  }
});

test('подмена этапа: лес на ровной земле без остального мира', () => {
  const b = new WorldBuilder({ seed: 4, kind: 'ref' });
  const real = b.get('forest').items.length;
  const dirty = b.pin('height', () => 0.4);
  assert.ok(dirty.includes('forest') && !dirty.includes('coast'));
  const flat = b.get('forest').items;
  assert.ok(flat.length > 0 && flat.length !== real);
  b.unpin('height');
  assert.equal(b.get('forest').items.length, real);
  // обёртка: этап считается сам, но результат проходит через функцию
  b.wrap('forestField', (f) => ({ ...f, sample: (x, z) => ({ ...f.sample(x, z), density: 0 }), density: () => 0 }));
  assert.equal(b.get('forest').items.length, 0);
  b.wrap('forestField', null);
  assert.equal(b.get('forest').items.length, real);
  // размер мира
  assert.equal(new WorldBuilder({ seed: 4, kind: 'ref', size: 8 }).world().cols, 8);
});

test('слои просмотра не меняют географию', () => {
  const a = generate({ seed: 4, kind: 'ref' }), b = generate({ seed: 4, kind: 'ref', layers: { relief: false, rivers: false, coast: false, erosion: false } });
  assert.deepEqual(b.ridges, a.ridges); assert.deepEqual(b.rivers, a.rivers); assert.deepEqual(b.placements, a.placements);
});

test('сцена по чертежу: размер, постройки и пруд на месте, результат не зависит от запуска', () => {
  const a = generate({ seed: 1, kind: 'town' }), b = generate({ seed: 1, kind: 'town' });
  assert.equal(a.cols, 15);
  assert.equal(a.rows, 14);
  assert.equal(digest(a), digest(b));
  assert.equal(a.placements.filter((p) => p.set === 'capitals').length, 1);
  assert.equal(a.ponds.length, 1);
  assert.equal(a.rivers.length, 1);
  // столица стоит на суше, корабли в море
  for (const p of a.placements) {
    if (p.set === 'capitals') assert.ok(a.shore.at(p.x, p.z) > 1);
    if (p.set === 'ships') assert.ok(a.shore.at(p.x, p.z) < -0.5);
  }
  assert.ok(a.items.filter((i) => i.role === 'plant').length > 500);
});

test('benchmark: расположение сцены по чертежу не менялось', async () => {
  // Сцена town это постоянный benchmark графики (benchmark). Отрисовку и спрайты менять можно,
  // расположение нельзя: отпечаток считается по берегу, хребтам, реке, дорогам, пруду и постройкам.
  const { createHash } = await import('node:crypto');
  const w = generate({ seed: 1, kind: 'town' }), r = (v) => Math.round(v * 1000) / 1000;
  let mask = '';
  for (let z = 0.25; z < w.rows; z += 0.5) for (let x = 0.25; x < w.cols; x += 0.5) mask += w.shore.at(x, z) > 0 ? '1' : '0';
  const data = {
    size: [w.cols, w.rows],
    // природное убранство (отроги, холмы, скальные выходы, низкий берег) это графика, в расположение не входит
    placements: w.placements.filter((p) => p.set !== 'foothills' && p.set !== 'lowcoast').map((p) => [p.set, p.index, r(p.x), r(p.z), r(p.scale)]),
    patches: w.patches.map((p) => [p.index, r(p.x), r(p.z), r(p.scale)]),
    ponds: w.ponds.map((p) => [r(p.x), r(p.z), r(p.rx), r(p.rz)]),
    lines: [w.ridges, w.rivers, w.roads].map((L) => L.map((l) => l.map((p) => [r(p[0]), r(p[1])]))),
    mask,
  };
  assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16), '821a1e1ead3267de');
});

test('сцена «Остров»: benchmark вложен без изменений, четыре больших города стоят на суше', () => {
  const t = generate({ seed: 1, kind: 'town' }), w = generate({ seed: 1, kind: 'island' });
  assert.equal(w.cols, 34);
  assert.equal(w.rows, 30);
  const caps = w.placements.filter((p) => p.set === 'capitals');
  assert.equal(caps.length, 4);
  for (const p of caps) assert.ok(w.shore.at(p.x, p.z) > 1);
  // каждый объект benchmark стоит в острове с одним и тем же сдвигом
  const a = t.placements[0], b = w.placements[0], dx = b.x - a.x, dz = b.z - a.z;
  t.placements.forEach((p, n) => {
    const q = w.placements[n];
    assert.equal(q.set, p.set);
    assert.ok(Math.abs(q.x - p.x - dx) < 1e-9 && Math.abs(q.z - p.z - dz) < 1e-9);
  });
});

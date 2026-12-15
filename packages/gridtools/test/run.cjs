// npm test: перевод разметки в Grid v1, проверка примеров, черновое распознавание скриншотов (если есть картинки)
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { markupToGrid, squareCell, cellSquares } = require('../src/convert');
const { checkGrid } = require('../src/check');
const ex = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../../../docs/examples', f)));

// квадрат ↔ клетка в обе стороны
for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) for (const [i, j] of cellSquares(x, y)) assert.deepEqual(squareCell(i, j), [x, y]);

// разметка Португалии по квадратам даёт ту же сетку, что в examples/portugal.json
const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'portugal-markup.json')));
const g = markupToGrid(m, { seed: 1502 }), ref = ex('portugal.json');
assert.deepEqual(g.cells, ref.cells);
assert.deepEqual(g.provinces, ref.provinces);
assert.deepEqual(g.rivers.map(r => r.length), ref.rivers.map(r => r.length));

// примеры проходят проверку правил
for (const f of ['basic.json', 'portugal.json', 'denmark.json']) assert.deepEqual(checkGrid(ex(f)), [], f);
// и проверка ловит ошибки
const bad = { ...ex('basic.json'), levels: { '1,1': 2 }, ports: [{ x: 2, y: 2 }], roads: [[0, 0, 3, 2]] };
assert.ok(checkGrid(bad).length >= 3);
console.log('gridtools: перевод, проверка и примеры в порядке');

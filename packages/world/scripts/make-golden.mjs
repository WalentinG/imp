// Записывает отпечатки эталонных миров в test/golden.json. Запускать только когда мир изменён намеренно:
// npm run golden. В описании изменения указать, почему миры стали другими.
import { writeFileSync } from 'node:fs';
import { generate } from '../dist/index.js';
import { caseName, digest, GOLDEN_CASES } from './digest.mjs';
const out = {};
for (const c of GOLDEN_CASES) { const w = generate(c); out[caseName(c)] = { digest: digest(w), items: w.items.length, ridges: w.ridges.length, rivers: w.rivers.length, placements: w.placements.length }; }
writeFileSync(new URL('../test/golden.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(out);

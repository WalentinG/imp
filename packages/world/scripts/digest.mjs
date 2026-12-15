import { createHash } from 'node:crypto';
import { snapshot } from './legacy.mjs';

/** Отпечаток мира: sha256 по всем числам и строкам снимка. Меняется при любом изменении мира, даже в последнем знаке. */
export function digest(world) {
  const h = createHash('sha256');
  const f = new Float64Array(1), b = Buffer.from(f.buffer);
  const walk = (v) => {
    if (typeof v === 'number') { f[0] = v; h.update(b); }
    else if (v === null || typeof v !== 'object') h.update(String(v) + '|');
    else for (const k of Object.keys(v)) { if (!Array.isArray(v)) h.update(k + ':'); walk(v[k]); }
  };
  walk(snapshot(world));
  return h.digest('hex').slice(0, 16);
}

export const GOLDEN_CASES = [];
for (const kind of ['ref', 'continent', 'islands', 'coast']) for (const seed of [1, 4, 7]) GOLDEN_CASES.push({ seed, kind });
GOLDEN_CASES.push({ seed: 4, kind: 'ref', layers: { rivers: false } }, { seed: 7, kind: 'continent', layers: { relief: false, erosion: false } });
export const caseName = (c) => `${c.kind} ${c.seed}` + (c.layers ? ' ' + JSON.stringify(c.layers) : '');

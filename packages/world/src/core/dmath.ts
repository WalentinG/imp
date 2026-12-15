// Повторяемая математика.
// Math.exp, Math.sin, Math.cos, Math.pow и Math.hypot в разных браузерах могут отличаться в последних знаках,
// и тогда один номер мира дал бы разные миры на разных устройствах. Здесь те же функции собраны только из
// сложения, умножения, деления и Math.sqrt: их результат стандарт IEEE 754 задаёт однозначно.
// Точность около 1e-16, для генератора с запасом.

const view = new DataView(new ArrayBuffer(8));

/** 2 в целой степени k, k от -1022 до 1023. */
function pow2(k: number): number {
  view.setUint32(0, (k + 1023) << 20);
  view.setUint32(4, 0);
  return view.getFloat64(0);
}

const LN2_HI = 6.93147180369123816490e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INV_LN2 = 1.44269504088896338700;
const LN2 = 0.6931471805599453;

export function exp(x: number): number {
  if (x !== x) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -745.2) return 0;
  const k = Math.round(x * INV_LN2);
  const r = (x - k * LN2_HI) - k * LN2_LO;
  let p = 1;
  for (let n = 14; n >= 1; n--) p = 1 + (r * p) / n;
  if (k > 1023) return p * pow2(1023) * pow2(k - 1023);
  if (k < -1022) return p * pow2(k + 1000) * pow2(-1000);
  return p * pow2(k);
}

export function log(x: number): number {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  view.setFloat64(0, x);
  let hi = view.getUint32(0);
  let e = (hi >>> 20) - 1023;
  if (e === -1023) {
    view.setFloat64(0, x * pow2(54));
    hi = view.getUint32(0);
    e = (hi >>> 20) - 1023 - 54;
  }
  view.setUint32(0, (hi & 0xfffff) | (1023 << 20));
  let m = view.getFloat64(0);
  if (m > 1.4142135623730951) {
    m *= 0.5;
    e++;
  }
  const s = (m - 1) / (m + 1);
  const z = s * s;
  let p = 0;
  for (let n = 25; n >= 1; n -= 2) p = 1 / n + z * p;
  return 2 * s * p + e * LN2;
}

/** Степень для неотрицательного основания. */
export function pow(x: number, y: number): number {
  if (x !== x || y !== y) return NaN;
  if (y === 0) return 1;
  if (x < 0) return NaN;
  if (x === 0) return y > 0 ? 0 : Infinity;
  return exp(y * log(x));
}

const PIO2_1 = 1.57079632673412561417;
const PIO2_2 = 6.07710050630396597660e-11;
const PIO2_2T = 2.02226624879595063154e-21;
const INV_PIO2 = 6.36619772367581382433e-1;

// коэффициенты рядов: 1/(2k+1)! и 1/(2k)! с чередованием знака
const SIN_C: number[] = [];
const COS_C: number[] = [];
{
  let f = 1;
  for (let k = 0; k <= 9; k++) {
    if (k > 0) f *= 2 * k * (2 * k - 1);
    COS_C.push((k % 2 ? -1 : 1) / f);
    SIN_C.push((k % 2 ? -1 : 1) / (f * (2 * k + 1)));
  }
}
function sinK(r: number): number {
  const z = r * r;
  let p = 0;
  for (let k = 9; k >= 0; k--) p = SIN_C[k] + z * p;
  return r * p;
}
function cosK(r: number): number {
  const z = r * r;
  let p = 0;
  for (let k = 9; k >= 0; k--) p = COS_C[k] + z * p;
  return p;
}
/** Приведение к отрезку ±π/4. Годится для |x| до ста тысяч, генератору больше не нужно. */
function reduce(x: number): [number, number] {
  const n = Math.round(x * INV_PIO2);
  const r = ((x - n * PIO2_1) - n * PIO2_2) - n * PIO2_2T;
  return [r, ((n % 4) + 4) % 4];
}
export function sin(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  const [r, q] = reduce(x);
  return q === 0 ? sinK(r) : q === 1 ? cosK(r) : q === 2 ? -sinK(r) : -cosK(r);
}
export function cos(x: number): number {
  if (x !== x || x === Infinity || x === -Infinity) return NaN;
  const [r, q] = reduce(x);
  return q === 0 ? cosK(r) : q === 1 ? -sinK(r) : q === 2 ? -cosK(r) : sinK(r);
}

export function hypot(a: number, b: number): number {
  return Math.sqrt(a * a + b * b);
}

export const sq = (v: number): number => v * v;

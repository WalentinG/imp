// Все листы стилей грузятся разом, поэтому каждое правило держится за свой экран: в селекторе есть класс, которого нет в других листах, или общий класс, чей хозяин — этот лист.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);

/** Общие классы: описывает их только лист-хозяин, прочие правят лишь у себя (`.food .fig`); `sh-*` — все имена с этим началом. Нужен новый общий — впишите; классу одного экрана здесь не место, дайте ему своё имя. */
const COMMON: Readonly<Record<string, string>> = {
  'index.html': 'game card main danger framed owe gain turn hp acts ico step lit',
  'shell.css': 'shell sh-* dock',
  'economy.css': 'eco fig amt etabs tpic cross',
  'countries.css': 'flag sign soft countries c-map at-name',
  'power.css': 'standing',
  'book.css': 'book tree-veil',
  'science.css': 'art',
  'ledger.css': 'bk-act realm',
  'plan.css': 'tbook tstrip ttab tbody',
};
/** Карточка на карте описана в двух листах: для проверки это один экран. */
const screenOf = (file: string): string => (file === 'garrison.css' ? 'index.html' : file);

interface Rule { readonly file: string; readonly selector: string; readonly parent?: Rule }
interface Sheets { readonly rules: readonly Rule[]; readonly keyframes: readonly { file: string; name: string }[] }

/** Разрезать по запятым вне скобок. */
function parts(text: string): string[] {
  const out = [''];
  let depth = 0;
  for (const c of text) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && !depth) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/** `:is(.a,.b) .c` → `.a .c` и `.b .c`; то же с `:where`. */
function spread(selector: string): string[] {
  const at = /:(?:is|where)\(/.exec(selector);
  if (!at) return [selector];
  const from = at.index + at[0].length;
  let to = from;
  for (let depth = 1; depth; to++) depth += selector[to] === '(' ? 1 : selector[to] === ')' ? -1 : 0;
  return parts(selector.slice(from, to - 1)).flatMap((one) => spread(selector.slice(0, at.index) + one + selector.slice(to)));
}

/** Правила листа вместе со вложенными и с теми, что в `@media`. */
function read(file: string, css: string): Sheets {
  const rules: Rule[] = [];
  const keyframes: { file: string; name: string }[] = [];
  const text = css.replace(/\/\*[^]*?\*\//g, '').replace(/"[^"]*"|url\([^)]*\)/g, '""');
  const walk = (from: number, to: number, parents: readonly Rule[]): void => {
    for (let i = from; i < to; ) {
      let open = i;
      while (open < to && !'{;'.includes(text[open]!)) open++;
      if (open >= to) return;
      const head = text.slice(i, open).trim();
      if (text[open] === ';') { i = open + 1; continue; }
      let end = open + 1;
      for (let depth = 1; depth; end++) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
      if (head.startsWith('@keyframes')) keyframes.push({ file, name: head.slice(10).trim() });
      else if (head.startsWith('@font-face')) { /* имён классов нет */ }
      else if (head.startsWith('@')) walk(open + 1, end - 1, parents);
      else {
        const own = parts(head).flatMap(spread).flatMap((selector) => (parents.length ? parents.map((parent) => ({ file, selector, parent })) : [{ file, selector }]));
        rules.push(...own);
        walk(open + 1, end - 1, own);
      }
      i = end;
    }
  };
  walk(0, text.length, []);
  return { rules, keyframes };
}

const classes = (selector: string): string[] => [...selector.matchAll(/\.(-?[a-z_][\w-]*)/gi)].map((m) => m[1]!);
/** Классы, которых правило требует: из `:not(…)` не в счёт. */
const needs = ({ selector, parent }: Rule): string[] => [...classes(selector.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '')), ...(parent ? needs(parent) : [])];

/** Правила, которые могут задеть чужой экран, и лишние строки `COMMON`. */
function leaks(sheets: Readonly<Record<string, string>>): string[] {
  const all = Object.entries(sheets).map(([file, css]) => read(file, css));
  const rules = all.flatMap((s) => s.rules);
  const homes = new Map<string, Set<string>>();
  for (const { file, selector } of rules) for (const name of classes(selector)) homes.set(name, (homes.get(name) ?? new Set()).add(screenOf(file)));
  const owner = new Map(Object.entries(COMMON).flatMap(([file, names]) => names.split(' ').map((name) => [name, file] as const)));
  const mine = (file: string, name: string): boolean => homes.get(name)!.size === 1 || (owner.get(name) ?? owner.get(name.replace(/-.*/, '-*'))) === screenOf(file);
  // Голые теги и `:root` — дело index.html.
  const loose = rules.filter((r) => !needs(r).some((name) => mine(r.file, name)) && !(r.file === 'index.html' && !needs(r).length));
  const why = (r: Rule): string => needs(r).map((name) => `.${name} — ещё в ${[...homes.get(name)!].filter((f) => f !== screenOf(r.file)).join(', ')}`).join('; ') || 'нет ни одного класса';
  const frames = new Map<string, string>();
  const twice = all.flatMap((s) => s.keyframes).filter(({ name, file }) => frames.has(name) || !frames.set(name, file));
  return [
    ...loose.map((r) => `${r.file}: «${r.selector}» заденет чужой экран (${why(r)})`),
    ...twice.map(({ file, name }) => `${file}: @keyframes ${name} уже есть в ${frames.get(name)}`),
    ...[...owner].filter(([name]) => !name.endsWith('*') && (homes.get(name)?.size ?? 0) < 2).map(([name]) => `COMMON: .${name} больше не общий, уберите`),
  ];
}

const real: Record<string, string> = {};
for (const file of ['index.html', ...readdirSync(root).filter((f) => f.endsWith('.css'))]) {
  const text = readFileSync(new URL(file, root), 'utf8');
  real[file] = file === 'index.html' ? /<style>([^]*?)<\/style>/.exec(text)![1]! : text;
}

test('Стили: правило одного экрана не заденет другой', () => {
  assert.ok(read('index.html', real['index.html']!).rules.length > 300);
  assert.deepEqual(leaks(real), []);
});

test('Стили: проверка видит чужое имя голым, составным, вложенным, в @media и в @keyframes', () => {
  const before = leaks(real).length;
  const caught = (file: string, css: string): number => leaks({ ...real, [file]: real[file] + css }).length - before;
  assert.ok(caught('plan.css', '.mtrack{display:grid}'), 'шкала производства, 21.12');
  assert.ok(caught('economy.css', '@media (max-width:999px){.side{padding:0}}'), 'панель карты, 21.12');
  assert.ok(caught('plan.css', '.sheet .on{color:red}'));
  assert.ok(caught('plan.css', '.sheet{.on{color:red}}'));
  assert.ok(caught('plan.css', ':is(.endturn,.shut) .on{color:red}'));
  assert.ok(caught('plan.css', 'button{color:red}'));
  assert.ok(caught('plan.css', '.fig{width:9px}'));
  assert.ok(caught('plan.css', '@keyframes lay{to{opacity:0}}'));
  assert.equal(caught('plan.css', '.endturn .mtrack2,:where(.endturn) .fig{width:9px}'), 0);
});

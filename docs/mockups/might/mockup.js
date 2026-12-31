// Макет «Сила держав»: рисует лист поверх открытого раздела «Страны» → «Власть» собранной игры. Числа — пример середины партии, не расчёт.
(() => {
  const ICONS = ['grain', 'meat', 'wool', 'horses', 'timber', 'iron', 'coal', 'copper', 'tin', 'fish', 'lumber', 'castIron', 'paper', 'cloth', 'bronze', 'steel', 'cotton', 'sugarCane', 'tobacco', 'furs', 'sugar', 'cigars', 'hats', 'spices', 'silver', 'gold', 'gems', 'diamonds', 'money', 'builder', 'engineer', 'explorer', 'railBuilder', 'merchant', 'ship:merchant', 'ship:fast', 'ship:battle', 'Карта', 'Хозяйство', 'Рынок', 'Наука', 'Страны', 'terrain:M', 'terrain:b', 'terrain:w', 'terrain:d', 'capital', 'town', 'port', 'fort', 'work', 'consulate', 'embassy', 'arm:lightInfantry', 'arm:lineInfantry', 'arm:heavyInfantry', 'arm:archers', 'arm:heavyCavalry'];
  const el = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids.filter(Boolean)); return node; };
  const icon = (name) => { const at = ICONS.indexOf(name); const i = el('i', { className: 'ico' }); i.style.backgroundPosition = `${((at % 7) * 100) / 6}% ${(Math.floor(at / 7) * 100) / 8}%`; return i; };

  const ME = 'england';
  const NAMES = { england: 'Англия', france: 'Франция', holland: 'Голландия', portugal: 'Португалия', spain: 'Испания', sweden: 'Швеция' };
  const COLORS = { england: '#c8102e', france: '#2a52be', holland: '#f28c28', portugal: '#1e8f4e', spain: '#e6bf00', sweden: '#2f95ec' };
  // Показатель: знак, имя, подпись, знак второго числа, числа держав [главное, второе].
  const MEASURES = [
    ['arm:heavyInfantry', 'Военная сила', 'сила всех полков', 'arm:heavyInfantry', { spain: [1040, 11], france: [930, 10], england: [640, 7], sweden: [560, 6], holland: [380, 4], portugal: [290, 3] }],
    ['ship:battle', 'Боевой флот', 'боевые корабли', null, { england: [6], holland: [5], spain: [4], portugal: [3], france: [2], sweden: [1] }],
    ['ship:merchant', 'Торговый флот', 'трюмы', 'ship:merchant', { holland: [26, 6], england: [21, 5], portugal: [18, 4], spain: [15, 3], france: [9, 2], sweden: [6, 2] }],
    ['capital', 'Земля', 'области, отдельно — за морем', 'ship:fast', { spain: [9, 3], france: [8, 0], england: [7, 2], portugal: [6, 3], sweden: [5, 0], holland: [5, 1] }],
    ['builder', 'Труд', 'рабочие', null, { france: [22], england: [19], spain: [18], holland: [16], sweden: [12], portugal: [11] }],
    ['Хозяйство', 'Промышленность', 'выпуск завода за ход', null, { england: [14], holland: [13], france: [11], spain: [7], sweden: [5], portugal: [4] }],
    ['Наука', 'Наука', 'открытые науки', null, { holland: [12], england: [11], france: [9], sweden: [8], spain: [7], portugal: [7] }],
    ['Рынок', 'Вывоз', 'выручка рынка за ход', null, { holland: [2100], england: [1650], france: [900], portugal: [700], spain: [400], sweden: [350] }],
    ['gold', 'Доходы из-за моря', 'колонии и богатства за ход', null, { spain: [1200], portugal: [800], england: [450], holland: [150], france: [0], sweden: [0] }],
  ];
  const NOW = 0;
  const placeOf = (numbers) => 1 + Object.values(numbers).filter(([n]) => n > numbers[ME][0]).length;
  const flag = (id) => el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' });

  const root = document.querySelector('.shell.countries');
  const pc = document.querySelector('.game').classList.contains('is-pc');
  root.classList.add('mt');
  // Лента: шестой знак «Сила» после «Власти».
  const mid = root.querySelector('.sh-mid');
  const power = mid.querySelector('.sh-sign.on');
  power.classList.remove('on');
  const sign = el('button', { className: 'sh-sign on', ariaLabel: 'Сила' }, icon('arm:heavyCavalry'));
  mid.append(sign);
  mid.classList.add('many');
  root.querySelector('.sh-top').hidden = true;

  const [, title, note, moreSign, numbers] = MEASURES[NOW];
  const order = Object.keys(numbers).sort((a, b) => numbers[b][0] - numbers[a][0]);
  const top = Math.max(...order.map((id) => numbers[id][0]));
  const pick = ([name, , , , all], i) => el('button', { className: `mt-pick${i === NOW ? ' on' : ''}${placeOf(all) === 1 ? ' top' : ''}` }, icon(name), el('b', { textContent: `${placeOf(all)}‑е` }));
  const more = (id) => numbers[id][1] !== undefined && moreSign && el('span', { className: 'mt-more' }, icon(moreSign), String(numbers[id][1]));
  const head = [el('h2', { textContent: title }), el('p', { textContent: note })];

  const page = root.querySelector('.sh-page');
  if (pc) {
    const rolls = root.querySelectorAll('.sh-roll .sh-in');
    rolls[0].replaceChildren(el('div', { className: 'mt-roll' }, ...MEASURES.slice(0, 5).map(pick)));
    rolls[1].replaceChildren(el('div', { className: 'mt-roll' }, ...MEASURES.slice(5).map((m, i) => pick(m, i + 5))));
    root.querySelector('.sh-hot .sh-pc').textContent = 'По силе вы третьи из шести';
    page.replaceChildren(el('div', { className: 'mt-sheet' }, ...head, el('div', { className: 'mt-rule' }),
      el('div', { className: 'mt-cols' }, ...order.map((id) => {
        const bar = el('i');
        Object.assign(bar.style, { height: `${Math.round((numbers[id][0] * 330) / top)}px`, backgroundColor: COLORS[id] });
        return el('div', { className: id === ME ? 'mt-col me' : 'mt-col' },
          el('div', { className: 'mt-bar' }, el('b', { textContent: String(numbers[id][0]) }), bar),
          el('div', { className: 'mt-foot' }, flag(id), el('span', { textContent: NAMES[id] }), more(id)));
      }))));
  } else {
    root.querySelector('.sh-hot .sh-ph').replaceChildren(el('b', { textContent: `${placeOf(numbers)}‑е` }));
    page.replaceChildren(el('div', { className: 'mt-sheet' }, el('div', { className: 'mt-signs' }, ...MEASURES.map(pick)), ...head,
      el('ul', { className: 'mt-rows' }, ...order.map((id) => {
        const bar = el('i');
        Object.assign(bar.style, { width: `${(numbers[id][0] * 100) / top}%`, backgroundColor: COLORS[id] });
        return el('li', { className: id === ME ? 'me' : '' }, flag(id), el('span', { className: 'mt-name' }, NAMES[id], more(id)), el('span', { className: 'mt-line' }, bar), el('b', { textContent: String(numbers[id][0]) }));
      }))));
  }
})();

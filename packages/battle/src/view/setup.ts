// Лист «Диспозиция»: кто с кем, какими полками, на каком поле. Выбор помнится до следующего раза.
import { MOST, PRESETS, SPECS, type Land, type Recruit } from '../core/index.ts';
import { artUrl } from './art.ts';
import type { Match } from './game.ts';
import { ARM, KIND, POWER } from './names.ts';
import { wakeSound } from './sound.ts';

const ERAS: readonly (readonly [string, readonly string[]])[] = [
  ['Эпоха I', ['levies', 'pikemen', 'arquebusiers', 'bowmen', 'squires', 'knights', 'culverin']],
  ['Эпоха II', ['calivermen', 'halberdiers', 'musketeers', 'cossacks', 'lancers', 'harquebusiers', 'horseArtillery', 'royalArtillery']],
  ['Эпоха III', ['skirmishers', 'regulars', 'grenadiers', 'hussars', 'cuirassiers', 'lightArtillery', 'heavyArtillery']],
  ['Эпоха IV', ['sharpshooters', 'rifleInfantry', 'guards', 'scouts', 'carbineers', 'fieldArtillery', 'siegeArtillery']],
  ['Племена', ['clubmen', 'spearmen', 'archers', 'horseWarriors']],
];
const LANDS: readonly (readonly [Land, string])[] = [['plain', 'Равнина'], ['crops', 'Пашни'], ['woods', 'Лес'], ['hills', 'Холмы']];
const FORTS = ['Без форта', 'Деревянный', 'Каменный', 'Современный'];
const GUNS: readonly (readonly [string, string])[] = [['royal', 'королевские'], ['heavy', 'тяжёлые'], ['siege', 'осадные']];
const QUICK: readonly (readonly [string, string])[] = [['era1', 'I'], ['era2', 'II'], ['era3', 'III'], ['era4', 'IV'], ['tribe', 'Племя'], ['horde', 'Орда']];

interface SideSetup { power: string; human: boolean; medals: number; kinds: string[]; general: boolean }
interface Setup { sides: [SideSetup, SideSetup]; land: Land; fort: number; guns: string; seed: number; deploy: boolean; active: 0 | 1 }

const KEY = 'imp-battle-setup-1';
const split = (name: string): Pick<SideSetup, 'kinds' | 'general'> => ({ kinds: PRESETS[name]!.map((r) => r.kind).filter((k) => k !== 'general'), general: PRESETS[name]!.some((r) => r.kind === 'general') });
const fresh = (): Setup => ({ sides: [{ power: 'france', human: true, medals: 0, ...split('era2') }, { power: 'spain', human: false, medals: 0, ...split('era2') }], land: 'plain', fort: 0, guns: 'royal', seed: 1 + Math.floor(Math.random() * 9999), deploy: false, active: 0 });

function restore(): Setup {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null;
    if (saved && saved.sides?.length === 2 && saved.sides.every((s) => POWER[s.power] && s.kinds.every((k) => SPECS[k]))) return saved;
  } catch { /* запись испорчена — начнём с чистого листа */ }
  return fresh();
}

const tile = (kind: string, attrs: string, note = ''): string => {
  const s = SPECS[kind]!;
  return `<button class="st-unit" ${attrs} title="${KIND[kind]} — ${ARM[s.arm]}: огонь ${s.fire}, удар ${s.melee}, дальность ${s.range}, броня ${s.armor}, ход ${s.speed}"><img src="${artUrl(kind)}" alt="" loading="lazy"><b>${KIND[kind]}</b>${note}</button>`;
};

export function showSetup(host: HTMLElement, start: (match: Match) => void): void {
  const st = restore();

  const side = (i: 0 | 1): string => {
    const s = st.sides[i];
    const roster = s.kinds.map((k, n) => tile(k, `data-drop="${i}:${n}"`)).join('');
    return `<section class="st-side ${st.active === i ? 'active' : ''}" data-side="${i}">
      <h3>${i === 0 ? 'Атакует' : 'Обороняется'} <small>${s.kinds.length} из ${MOST}</small></h3>
      <div class="st-chips">${Object.entries(POWER).map(([id, p]) => `<button class="st-flag ${s.power === id ? 'on' : ''}" data-power="${i}:${id}" title="${p.name}" style="--c:${p.color}">${id === 'tribe' ? '' : `<img src="art/flags/${id}.svg" alt="">`}</button>`).join('')}</div>
      <div class="st-chips"><button class="st-chip ${s.human ? 'on' : ''}" data-human="${i}:1">Человек</button><button class="st-chip ${s.human ? '' : 'on'}" data-human="${i}:0">Компьютер</button>
        <button class="st-chip ${s.general ? 'on' : ''}" data-general="${i}" title="Генерал возвращает дух соседним полкам">Генерал</button></div>
      <div class="st-chips"><span>Медали</span>${[0, 1, 2, 3, 4].map((m) => `<button class="st-medal ${m <= s.medals && m ? 'on' : ''} ${m ? '' : 'zero'}" data-medals="${i}:${m}" title="${m} — опыт всех полков стороны">${m ? '' : '×'}</button>`).join('')}</div>
      <div class="st-roster">${roster || '<p>Коснитесь полков посередине — они встанут сюда.</p>'}</div>
      <div class="st-chips st-quick"><span>Готовое войско</span>${QUICK.map(([id, label]) => `<button class="st-chip" data-quick="${i}:${id}">${label}</button>`).join('')}<button class="st-chip" data-clear="${i}">Убрать всех</button></div>
    </section>`;
  };

  function render(): void {
    localStorage.setItem(KEY, JSON.stringify(st));
    const pool = ERAS.map(([name, kinds]) => `<div class="st-era"><i>${name}</i>${kinds.map((k) => { const s = SPECS[k]!; return tile(k, `data-add="${k}"`, `<small>${s.fire}·${s.melee}·${s.fire ? s.range : '–'}·${s.armor}·${s.speed}</small>`); }).join('')}</div>`).join('');
    const ok = st.sides.every((s) => s.kinds.length > 0);
    host.innerHTML = `<div class="bt-stage st"><div class="bt-paper st-sheet">
      <h1>Диспозиция</h1><p class="st-lead">Полигон тактического боя. Соберите два войска, выберите поле — и в бой. Числа под полком: огонь · удар · дальность · броня · ход.</p>
      <div class="st-cols">${side(0)}
        <section class="st-pool"><h3>Полки <small>коснитесь — встанет к стороне, обведённой золотом</small></h3>${pool}</section>
      ${side(1)}</div>
      <div class="st-field">
        <span class="st-chips"><span>Поле</span>${LANDS.map(([id, label]) => `<button class="st-chip ${st.land === id ? 'on' : ''}" data-land="${id}">${label}</button>`).join('')}</span>
        <span class="st-chips">${FORTS.map((label, n) => `<button class="st-chip ${st.fort === n ? 'on' : ''}" data-fort="${n}">${label}</button>`).join('')}</span>
        ${st.fort ? `<span class="st-chips"><span>Пушки</span>${GUNS.map(([id, label]) => `<button class="st-chip ${st.guns === id ? 'on' : ''}" data-guns="${id}">${label}</button>`).join('')}</span>` : ''}
        <span class="st-chips"><span>Поле № ${st.seed}</span><button class="st-chip" data-seed="1">Другое</button></span>
        <span class="st-chips"><button class="st-chip ${st.deploy ? 'on' : ''}" data-deploy="1" title="Перед боем вы сами расставите полки в своей зоне">Расставлю сам</button></span>
        <button class="bt-go st-go" data-go="1" ${ok ? '' : 'disabled'}>В бой!</button>
      </div></div></div>`;
  }

  host.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button, [data-side]');
    if (!el || !host.querySelector('.st')) return;
    wakeSound();
    const d = el.dataset;
    const pair = (v: string): [0 | 1, string] => [Number(v[0]) as 0 | 1, v.slice(2)];
    if (d.add) { const s = st.sides[st.active]; if (s.kinds.length < MOST) s.kinds.push(d.add); }
    else if (d.drop) { const [i, n] = pair(d.drop); st.sides[i].kinds.splice(Number(n), 1); st.active = i; }
    else if (d.power) { const [i, id] = pair(d.power); st.sides[i].power = id; st.active = i; }
    else if (d.human) { const [i, v] = pair(d.human); st.sides[i].human = v === '1'; }
    else if (d.general) { const s = st.sides[Number(d.general) as 0 | 1]; s.general = !s.general; }
    else if (d.medals) { const [i, m] = pair(d.medals); st.sides[i].medals = Number(m); }
    else if (d.quick) { const [i, id] = pair(d.quick); Object.assign(st.sides[i], split(id)); st.active = i; }
    else if (d.clear) { st.sides[Number(d.clear) as 0 | 1].kinds = []; st.active = Number(d.clear) as 0 | 1; }
    else if (d.land) st.land = d.land as Land;
    else if (d.fort) st.fort = Number(d.fort);
    else if (d.guns) st.guns = d.guns;
    else if (d.seed) st.seed = 1 + Math.floor(Math.random() * 9999);
    else if (d.deploy) st.deploy = !st.deploy;
    else if (d.go) {
      const troops = (s: SideSetup): Recruit[] => [...s.kinds, ...(s.general ? ['general'] : [])].map((kind) => ({ kind, medals: s.medals }));
      localStorage.setItem(KEY, JSON.stringify(st));
      host.onclick = null;
      return start({ plan: { land: st.land, fort: st.fort, guns: st.guns as 'royal', seed: st.seed, armies: [troops(st.sides[0]), troops(st.sides[1])] }, powers: [st.sides[0].power, st.sides[1].power], human: [st.sides[0].human, st.sides[1].human], deploy: st.deploy && (st.sides[0].human || st.sides[1].human) });
    } else if (d.side) st.active = Number(d.side) as 0 | 1;
    else return;
    render();
  };
  render();
}

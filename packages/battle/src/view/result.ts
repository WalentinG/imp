// Лист после боя: чем кончилось и что стало с каждым полком.
import { green, type Battle, type Side } from '../core/index.ts';
import { artUrl, gunArt } from './art.ts';
import { unitName } from './hud.ts';
import { FATE, POWER } from './names.ts';

const WHY = { rout: ['Неприятель разбит — область взята', 'Атака отбита'], time: ['', 'Срок вышел — атака не удалась'], retreat: ['Защитник отступил — область взята', 'Атакующий отступил'] } as const;

export function resultHtml(b: Battle, powers: readonly [string, string], me: Side | null): string {
  const { winner, why } = b.over!;
  const head = me === null ? `Победа ${POWER[powers[winner]]!.of}` : me === winner ? 'Победа!' : 'Поражение';
  const side = (s: Side): string => {
    const rows = b.units.filter((u) => u.side === s).map((u) => {
      const art = u.gun ? `art/regiments/${gunArt(b.guns)}.webp` : artUrl(u.kind);
      const lost = u.red - u.before;
      return `<li class="${u.fate}"><img src="${art}" alt=""><span><b>${unitName(b, u)}</b><small>${FATE[u.fate]}${lost ? ` · потери ${lost}` : ''}</small></span>
        <i class="bt-bar"><i style="width:${u.fate === 'dead' ? 0 : green(u)}%"></i><i style="width:${u.fate === 'dead' ? 0 : u.gray}%"></i><i style="width:${u.fate === 'dead' ? 100 : u.red}%"></i></i></li>`;
    });
    return `<section><h3><i class="bt-flag" style="background:${POWER[powers[s]]!.color}"></i>${POWER[powers[s]]!.name} · ${s === 0 ? 'атака' : 'оборона'}</h3><ul>${rows.join('')}</ul></section>`;
  };
  return `<div class="bt-paper bt-result"><h2>${head}</h2><p class="bt-why">${WHY[why][winner]} · ход ${Math.min(b.turn, b.limit)} из ${b.limit}</p>
    <div class="bt-sides">${side(0)}${side(1)}</div>
    <div class="bt-row"><button class="bt-go" data-do="again">Тот же бой снова</button><button class="bt-go plain" data-do="exit">К диспозиции</button></div></div>`;
}

export const HELP = `<div class="bt-paper bt-help"><h2>Как вести бой</h2>
  <p><b>Ход.</b> Коснитесь своего полка, затем зелёной точки — он перейдёт. Красная точка — клетка под огнём врага.</p>
  <p><b>Удар.</b> Прицел над врагом — выстрел, скрещённые сабли — рукопашная; в рукопашной враг отвечает. После удара полк свой ход закончил.</p>
  <p><b>Сбережённый огонь.</b> Кто не стрелял в свой ход, выстрелит в чужой — по первому, кто войдёт в его дальность. У таких белая рамка флажка.</p>
  <p><b>Полоска.</b> Зелёное — бьются, серое — пали духом, красное — выбыли. Зелёного не осталось — полк бежит к своему краю; окружён — сдаётся.</p>
  <p><b>Генерал.</b> Встаньте рядом со своими и коснитесь генерала ещё раз: он вернёт дух соседям.</p>
  <p><b>Форт.</b> Из-за стены бьют пушки. Ружья достают только до стоящих у стены, клинки — никого. Разбейте пушку или стену артиллерией — откроется пролом.</p>
  <p><b>Срок.</b> На бой 18 ходов: не успел атакующий — область осталась за защитником.</p>
  <p class="bt-ours"><b>Наше.</b> Конница с разгона (две клетки и больше) бьёт сильнее, но не по пикам и не в лес. Лес укрывает от огня, с холма стреляют дальше.</p>
  <div class="bt-row"><button class="bt-go" data-do="close">Понятно</button></div></div>`;

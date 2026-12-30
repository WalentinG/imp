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

export const HELP = `<div class="bt-paper bt-help"><h2>Как вести бой</h2><div class="bt-cols">
  <div><p><b>Ход.</b> Коснитесь своего полка, затем точки — он перейдёт. Красная точка — клетка под огнём врага. Жёлтое — куда достаёт огонь полка.</p>
  <p><b>Удар.</b> Прицел над врагом — выстрел, сабли — рукопашная; в рукопашной враг отвечает. Удар — один за ход.</p>
  <p><b>Сбережённый огонь.</b> Кто не стрелял в свой ход, выстрелит в чужой — по первому, кто войдёт в его дальность. У таких белая рамка флажка.</p>
  <p><b>Полоска.</b> Зелёное бьётся, серое пало духом, красное выбыло. Нет зелёного — полк бежит; окружён — сдаётся.</p>
  <p><b>Генерал.</b> Коснитесь его ещё раз — вернёт дух соседям. Рядом с ним духа теряют меньше; пал генерал — дрогнет всё войско.</p>
  <p><b>Форт.</b> Клинки стену не достают, ружья бьют только стоящих у неё. Пушка или стена разбита — пролом. На бой 18 ходов.</p></div>
  <div><p><b>Лёгкая пехота.</b> В неё труднее попасть; после выстрела отходит на две клетки.</p>
  <p><b>Линейная пехота.</b> Конница по ней бьёт без разгона и получает сильнее в ответ. Вставший рядом с ней дальше не идёт.</p>
  <p><b>Тяжёлая пехота.</b> Не шла в этот ход — залп сильнее. Гренадеры и гвардия бьют стоящих у стены без укрытия.</p>
  <p><b>Лучники.</b> Бьют навесом через стену по любому во дворе.</p>
  <p><b>Лёгкая конница.</b> Ударила и ускакала; бегущих рубит вдвое; встречный огонь по ней вдвое слабее.</p>
  <p><b>Копейная конница.</b> Таран с трёх клеток: вдвое и без ответа, потом ход вполовину.</p>
  <p><b>Тяжёлая конница.</b> Вплотную сперва стреляет, потом рубит; в рукопашной теряет меньше.</p>
  <p><b>Лёгкая артиллерия.</b> Едет и стреляет в один ход; вблизи бьёт картечью.</p>
  <p><b>Тяжёлая артиллерия.</b> Стреляет только с места; ломает стены и пушки форта.</p>
  <p><b>Орудия и конница.</b> Конница бьёт орудие вдвое, оно не отвечает; разбитое рядом с врагом — взято.</p></div></div>
  <div class="bt-row"><button class="bt-go" data-do="close">Понятно</button></div></div>`;

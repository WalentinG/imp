// Строки итога хода о союзах, вызовах, пактах, просьбах о защите и приглашениях в империю: только о своих. DOM здесь нет.
import type { GameEvent, PowerId } from '@imp/rules';
import type { Allied, AllianceEnded, Call, Pact, Pleaded, Treaty } from '@imp/rules/modules/diplomacy';
import type { Line } from './turnReport.ts';
import { powerName } from './words.ts';

/** Почему союз кончился: свои слова и слова о другой стороне (Ы11, Ы15, Ы18, Ы22). */
const ENDED: Readonly<Record<AllianceEnded['reason'], readonly [mine: string, theirs: string]>> = {
  leave: ['вы вышли', 'вышла другая сторона'],
  refusal: ['вы не ответили на вызов', 'на ваш вызов не ответили'],
  war: ['вы объявили войну', 'вам объявили войну'],
  peace: ['вы заключили отдельный мир', 'другая сторона заключила отдельный мир'],
};

/** Строка о событии союза или пакта, где игрок — сторона; иначе `null`. `events` — видимые события хода. */
export function allianceLine({ type, data }: GameEvent, me: PowerId, events: readonly GameEvent[]): Pick<Line, 'text' | 'bad'> | null {
  if (type === 'diplomacy/allied') {
    const { a, b } = data as Allied;
    return a === me || b === me ? { text: `Союз заключён: ${powerName(a === me ? b : a)}` } : null;
  }
  if (type === 'diplomacy/allianceOffered') {
    const { power, to } = data as Pact;
    const other = power === me ? to : power;
    // Союз уже заключён этим ходом: о предложении говорить поздно.
    if ((power !== me && to !== me) || events.some((e) => e.type === 'diplomacy/allied' && Object.values(e.data as Allied).includes(me) && Object.values(e.data as Allied).includes(other))) return null;
    return { text: power === me ? `Союз предложен: ${powerName(to)}` : `${powerName(power)} предлагает союз. Согласие — ваш приказ «союз» на экране «Страны»` };
  }
  if (type === 'diplomacy/allianceEnded') {
    const { power, with: other, reason } = data as AllianceEnded;
    return power === me || other === me ? { bad: true, text: `Союз кончился: ${powerName(power === me ? other : power)} — ${ENDED[reason][power === me ? 0 : 1]}` } : null;
  }
  if (type === 'diplomacy/called') {
    const { ally, victim, attacker } = data as Call;
    return ally === me ? { bad: true, text: `${powerName(victim)} зовёт на войну, напавший — ${powerName(attacker)}. Не ответите в этот ход — союз кончится, слово нарушено` } : null;
  }
  if (type === 'diplomacy/pleaded') {
    const { minor, attacker } = data as Pleaded;
    return attacker === me ? null : { text: `${powerName(minor)} просит защиты от: ${powerName(attacker)}. Заступиться — на экране «Страны»` };
  }
  if (type === 'diplomacy/unionOffered') {
    const { power, to } = data as Pact;
    if (to === me) return { bad: true, text: `${powerName(power)} зовёт вас в империю. Согласие — «Уйти в империю» на экране «Страны»` };
    return power === me ? { text: `Позвали в империю: ${powerName(to)}` } : null;
  }
  if (type === 'diplomacy/pact') {
    const { power, minor } = data as Treaty;
    return power === me ? { text: `Пакт заключён: ${powerName(minor)}` } : null;
  }
  return null;
}

// «Договоры»: табличка дел. Касание берёт дело в руку, второе — кладёт обратно; страну выбирают на карте. Бледное дело ни к кому не подходит, касание говорит причину.
import type { CountryOrder } from './countryOrders.ts';
import { deed, type Scene, type Sign } from './countryParts.ts';
import { TOOLS, idleWhy, toolNote, toolsOf, type Tool } from './countryTools.ts';
import type { Realms } from './tribes.ts';

/** Дело в руке и как его взять или положить. */
export interface Hand {
  readonly tool: Tool | null;
  take(tool: Tool | null): void;
}

/** Картинка приказа. */
export const signOf = (order: CountryOrder): Sign => TOOLS[order === 'absorb' ? 'join' : order].sign;

export const deeds = (scene: Scene, realms: Realms, { tool: held, take }: Hand): HTMLElement[] =>
  toolsOf(scene).map((tool) => {
    const on = tool === held;
    const { sign, label } = TOOLS[tool];
    return deed(scene, { sign, label, sub: toolNote(scene, tool), on, why: on ? null : idleWhy(scene, realms, tool), go: () => take(on ? null : tool) });
  });

// Строка таблицы наук: предшественники и всё, что наука может дать. Чего нет — того она не даёт.
// Проценты целые, чтобы деньги считались без дробей.

import type { GunKind, RegimentKind } from './army.ts';
import type { Bundle, Good } from './goods.ts';
import type { RecipeId, WorkerLevel } from './industry.ts';
import type { ShipKind } from './navy.ts';

export interface TechRow {
  readonly needs: readonly string[];
  /** Й46, «НС»: товары Нового Света, из которых держава сначала находит хотя бы один [М]. На карте без Нового Света не действует (Й47). */
  readonly found?: readonly Good[];
  /** Й49: предшественники, которые нужны только на карте с Новым Светом [М]. */
  readonly newWorldNeeds?: readonly string[];
  /** У12: на сколько процентов больше становится вклад деньгами [Н]. */
  readonly boost?: number;
  /** У13: сколько мест для проектов добавляет [М]. */
  readonly slots?: number;
  /** У15: до какого уровня строитель поднимает клетку с этим товаром [М]. */
  readonly levels?: Bundle;
  /** У17: рецепт, который открывает наука [М]. */
  readonly recipe?: RecipeId;
  /** У18: уровень рабочих, на который она разрешает учить [М]. */
  readonly training?: WorkerLevel;
  /** У19: уровень перевозки всех дорог державы [М]. */
  readonly roads?: number;
  /** Ж3: коды местности, где наука разрешает рельсы [М]; с ними открывается и путеец (Ж1). */
  readonly rails?: readonly string[];
  /** Ж8: разрешает улучшать города [М]. */
  readonly towns?: true;
  /** Г27: до какого уровня инженер поднимает форт [М]. */
  readonly fort?: number;
  /** У23: вид полка, который открывает наука [М]. */
  readonly regiment?: RegimentKind;
  /** У25: пушки во всех фортах державы [М]. */
  readonly guns?: GunKind;
  /** Щ49: вид корабля, который открывает наука [М]. */
  readonly ship?: ShipKind;
  /** Щ50: на сколько процентов больше улов кораблей; [М], число [Н]. */
  readonly catch?: number;
  /** А3: разрешает посольства [М]. */
  readonly embassies?: true;
  /** У27: объявить войну вдвое дешевле [М]. */
  readonly mildWars?: true;
  /** Ч29: атаки вдвое дешевле [М], во сколько — [Н]. */
  readonly cheapAttacks?: true;
  /** Ч47, У28: сколько полков стороны бьётся в одном бою [М]. */
  readonly battleLimit?: number;
  /** У29: разрешает звать в империю другие державы [М]. */
  readonly unions?: true;
  /** Й20, Й49: разрешает нанимать купцов [М]. */
  readonly merchants?: true;
  /** У20: на сколько разных товаров можно подать заявки [М]. */
  readonly bids?: number;
  /** У21: на сколько процентов среднего дохода больше предел долга [Н]. */
  readonly credit?: number;
  /** У22: на сколько пунктов меньше проценты [Н]. */
  readonly discount?: number;
}

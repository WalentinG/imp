/** Политическая карта мира держав. */
export interface RealmConfig {
  /** Сколько великих держав и малых стран. */
  great: number;
  minor: number;
  /** Сколько провинций у великой державы и у малой страны. */
  greatProvinces: number;
  minorProvinces: number;
  /** Насколько хребет мешает границе пройти через него: больше значит границы чаще идут по хребтам. */
  ridgeBarrier: number;
  /** Насколько река мешает границе. */
  riverBarrier: number;
  /** На сколько доля хвойных меняется от юга к северу. */
  coniferByLatitude: number;
}
export const REALM: RealmConfig = { great: 6, minor: 6, greatProvinces: 6, minorProvinces: 2, ridgeBarrier: 6, riverBarrier: 2.5, coniferByLatitude: 1 };

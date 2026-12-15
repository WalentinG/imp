/** Притоки и ширина рек. */
export interface StreamsConfig {
  /** Площадь водосбора, с которой начинается видимое русло, в клетках². */
  minArea: number;
  /** Площадь водосбора, при которой река достигает полной ширины, в клетках². */
  fullArea: number;
  /** Ширина как доля полной: наименьшая у ручья, наименьшая у главной реки, наибольшая. */
  streamMin: number;
  riverMin: number;
  maxWidth: number;
  /** Короче этого числа узлов сетки ручей не показывается. */
  minNodes: number;
}
export const STREAMS: StreamsConfig = { minArea: 2.2, fullArea: 30, streamMin: 0.18, riverMin: 0.42, maxWidth: 1.2, minNodes: 7 };

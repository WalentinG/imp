// Картинки «Хозяйства»: `art/economy/<раздел>/<имя вида в content>.webp`. DOM здесь нет.
// Новая картинка — файл в папке и его имя здесь; пока имени нет, карточка показывает иконку из `icons.webp`.
export const ART = {
  workshops: ['lumber', 'paper', 'castIron', 'clothWool', 'bronze', 'clothCotton', 'steel', 'sugar', 'cigars', 'hats', 'plot', 'warehouse'],
  workers: ['peasant', 'apprentice', 'journeyman', 'master', 'sick', 'labor', 'recruit', 'train'],
  units: ['builder', 'engineer', 'explorer', 'railBuilder', 'merchant'],
  regiments: [],
  ships: ['carrack', 'fluyte', 'trader', 'indiaman', 'clipper', 'steamship', 'sloop', 'frigate', 'raider', 'galleon', 'shipOfTheLine', 'ironclad'],
} as const satisfies Record<string, readonly string[]>;
export type ArtGroup = keyof typeof ART;

/** Адрес картинки; её ещё нет — `null`. */
export const artUrl = (group: ArtGroup, name: string): string | null => ((ART[group] as readonly string[]).includes(name) ? `art/economy/${group}/${name}.webp` : null);

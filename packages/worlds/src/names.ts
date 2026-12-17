// Кто на карте (Ь8) и как зовут города: первый — столица.

export const POWERS: Readonly<Record<string, readonly string[]>> = {
  england: ['London', 'Bristol', 'York', 'Norwich', 'Plymouth'],
  france: ['Paris', 'Lyon', 'Bordeaux', 'Rouen', 'Marseille'],
  holland: ['Amsterdam', 'Rotterdam', 'Utrecht', 'Groningen', 'Leiden'],
  portugal: ['Lisbon', 'Porto', 'Braga', 'Coimbra', 'Evora'],
  spain: ['Madrid', 'Seville', 'Valencia', 'Toledo', 'Burgos'],
  sweden: ['Stockholm', 'Uppsala', 'Kalmar', 'Malmo', 'Falun'],
};

/** Имена малых стран — те же, что на картах тестов правил. */
export const MINORS: Readonly<Record<string, readonly string[]>> = {
  alba: ['Edinburgh', 'Perth', 'Stirling', 'Aberdeen', 'Inverness'],
  bern: ['Bern', 'Thun', 'Basel', 'Lucerne', 'Zurich'],
  corsica: ['Bastia', 'Ajaccio', 'Corte', 'Calvi', 'Bonifacio'],
  denmark: ['Copenhagen', 'Aarhus', 'Odense', 'Ribe', 'Viborg'],
  flanders: ['Ghent', 'Bruges', 'Antwerp', 'Ypres', 'Courtrai'],
  genoa: ['Genoa', 'Savona', 'Rapallo', 'Chiavari', 'Albenga'],
};

/**
 * Племена с севера на юг: города, первый — столица, и главный товар (Ь50, Ь54).
 * Города названы сразу по-русски: словарь экрана их ещё не знает, а незнакомое имя он показывает как есть.
 */
export const TRIBES = {
  huron: { towns: ['Оссоссане', 'Кахиаге', 'Теанаостайе', 'Ихонатирия', 'Сканонаэнрат'], main: 'n' },
  sioux: { towns: ['Кахокия', 'Капосия', 'Вабаша', 'Бдоте', 'Изатис'], main: 'n' },
  iroquois: { towns: ['Онондага', 'Оссерненон', 'Онейда', 'Гойогуэн', 'Ганондаган'], main: 't' },
  cherokee: { towns: ['Чота', 'Танаси', 'Китува', 'Кеови', 'Эчоэ'], main: 't' },
  pueblo: { towns: ['Таос', 'Акома', 'Зуни', 'Пекос', 'Хемес'], main: 'c' },
  aztec: { towns: ['Теночтитлан', 'Тескоко', 'Тлакопан', 'Чолула', 'Тласкала'], main: 'u' },
  maya: { towns: ['Чичен-Ица', 'Ушмаль', 'Майяпан', 'Тулум', 'Тикаль'], main: 'u' },
  chibcha: { towns: ['Баката', 'Хунса', 'Согамосо', 'Дуитама', 'Гуатавита'], main: 'i' },
  tupi: { towns: ['Пиратининга', 'Убатуба', 'Бертиога', 'Иперойг', 'Паранапуа'], main: 'u' },
  inca: { towns: ['Куско', 'Кито', 'Кахамарка', 'Писак', 'Тумбес'], main: 'c' },
} as const;

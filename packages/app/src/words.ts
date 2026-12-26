// Словарь: русское имя для каждого имени из @imp/rules/content и @imp/worlds. DOM нет.
// Группы нужны, потому что имена повторяются: `lightArtillery` — и полк, и род войск.
import { TERRAIN } from '@imp/rules/content';

type Names = Readonly<Record<string, string>>;

const good: Names = {
  grain: 'зерно', meat: 'мясо', wool: 'шерсть', horses: 'лошади', timber: 'древесина', iron: 'железо', coal: 'уголь', copper: 'медь', tin: 'олово', fish: 'рыба',
  lumber: 'доски', castIron: 'чугун', paper: 'бумага', cloth: 'ткань', bronze: 'бронза', steel: 'сталь',
  cotton: 'хлопок', sugarCane: 'сахарный тростник', tobacco: 'табак', furs: 'меха', sugar: 'сахар', cigars: 'сигары', hats: 'шляпы',
  spices: 'пряности', silver: 'серебро', gold: 'золото', gems: 'самоцветы', diamonds: 'алмазы', money: 'деньги',
};

const recipe: Names = {
  lumber: 'доски', paper: 'бумага', castIron: 'чугун', clothWool: 'ткань из шерсти', bronze: 'бронза',
  clothCotton: 'ткань из хлопка', steel: 'сталь', sugar: 'сахар', cigars: 'сигары', hats: 'шляпы',
};

const regiment: Names = {
  clubmen: 'дубинщики', spearmen: 'копейщики', archers: 'лучники племени', horseWarriors: 'конные воины',
  levies: 'ополчение', pikemen: 'пикинёры', arquebusiers: 'аркебузиры', bowmen: 'лучники', squires: 'оруженосцы', knights: 'рыцари', culverin: 'кулеврина',
  calivermen: 'каливерные стрелки', halberdiers: 'алебардисты', musketeers: 'мушкетёры', cossacks: 'казаки', lancers: 'уланы', harquebusiers: 'конные аркебузиры',
  horseArtillery: 'конная артиллерия', royalArtillery: 'королевская артиллерия', skirmishers: 'застрельщики', regulars: 'регулярная пехота', grenadiers: 'гренадеры',
  hussars: 'гусары', cuirassiers: 'кирасиры', lightArtillery: 'лёгкая артиллерия', heavyArtillery: 'тяжёлая артиллерия', sharpshooters: 'меткие стрелки',
  rifleInfantry: 'стрелковая пехота', guards: 'гвардия', scouts: 'разведчики', carbineers: 'карабинеры', fieldArtillery: 'полевая артиллерия', siegeArtillery: 'осадная артиллерия',
};

const arm: Names = {
  lightInfantry: 'лёгкая пехота', lineInfantry: 'линейная пехота', heavyInfantry: 'тяжёлая пехота', archers: 'лучники',
  heavyCavalry: 'тяжёлая конница', lanceCavalry: 'копейная конница', lightCavalry: 'лёгкая конница', lightArtillery: 'лёгкая артиллерия', heavyArtillery: 'тяжёлая артиллерия',
};

const ship: Names = {
  carrack: 'каракка', fluyte: 'флейт', trader: 'торговое судно', indiaman: 'ост-индский корабль', clipper: 'клипер', steamship: 'пароход',
  sloop: 'шлюп', frigate: 'фрегат', raider: 'рейдер', galleon: 'галеон', shipOfTheLine: 'линейный корабль', ironclad: 'броненосец',
};

const tech: Names = {
  landEnclosure: 'Огораживание', seedDrill: 'Сеялка', moldboardPlow: 'Отвальный плуг', cropRotation: 'Севооборот', animalHusbandry: 'Животноводство',
  cattleBreeding: 'Разведение скота', sheepRanching: 'Овцеводство', sheepBreeding: 'Племенное овцеводство', spinningJenny: 'Прялка «Дженни»',
  sawMill: 'Лесопилка', windSawMill: 'Ветряная лесопилка', circularSaw: 'Циркулярная пила', mineEngineering: 'Горное дело', ironMining: 'Добыча железа',
  steamInMining: 'Пар в шахтах', industrialIronMining: 'Промышленная добыча железа', copperTinMining: 'Добыча меди и олова',
  largeCopperTinMines: 'Большие рудники меди и олова', efficientExtraction: 'Эффективная добыча', coalMining: 'Добыча угля', squareSetTimbering: 'Срубовая крепь',
  largeCoalMines: 'Большие угольные шахты', crucibleProcess: 'Тигельная плавка', cottonWeaving: 'Хлопкоткачество', sugarRefining: 'Рафинирование сахара',
  cigarProduction: 'Производство сигар', hatProduction: 'Производство шляп', apprenticeWorkers: 'Ученичество', trainedJourneymen: 'Обученные подмастерья',
  masterArtisans: 'Мастера-ремесленники', roadConstruction: 'Строительство дорог', merchantCompanies: 'Торговые компании', tradeFairs: 'Ярмарки',
  moneyLending: 'Ростовщичество', banking: 'Банковское дело', printingPress: 'Печатный станок', university: 'Университет',
  industrialMachinery: 'Промышленные машины', industrialFunding: 'Финансирование промышленности', diplomaticExpertise: 'Искусство дипломатии',
  nationalBureaucracy: 'Государственный аппарат', earlySteamEngine: 'Ранняя паровая машина', laterSteamEngine: 'Поздняя паровая машина',
  organisedRegiments: 'Регулярные полки', improvedInfantryTactics: 'Улучшенная тактика пехоты', improvedIronWeapons: 'Улучшенное железное оружие',
  weaponCraftsmanship: 'Оружейное мастерство', recruitSteppeHorsemen: 'Набор степных всадников', improvedCavalryTactics: 'Улучшенная тактика конницы',
  horseArtillery: 'Конная артиллерия', siegeEngineering: 'Осадное дело', earlyRifles: 'Ранние винтовки', bayonet: 'Штык', explosives: 'Взрывчатка',
  hussars: 'Гусары', improvedCavalryWeapons: 'Улучшенное оружие конницы', artilleryTactics: 'Тактика артиллерии', modernForts: 'Современные форты',
  heavyArtillery: 'Тяжёлая артиллерия', heavyEmplacedArtillery: 'Тяжёлые крепостные орудия', emplacedSiegeGuns: 'Осадные орудия на позициях',
  modernMilitaryFunding: 'Современное финансирование армии', longRangeRifles: 'Дальнобойные винтовки', needleGun: 'Игольчатое ружьё',
  eliteTraining: 'Элитная подготовка', scouting: 'Разведка', repeatingCarbines: 'Магазинные карабины', fieldArtillery: 'Полевая артиллерия',
  highGradeSteel: 'Высокосортная сталь', dynamite: 'Динамит', safetyLamp: 'Безопасная лампа', propaganda: 'Пропаганда', nationalism: 'Национализм',
  empireBuilding: 'Строительство империи', superiorHullDesign: 'Улучшенный корпус', navigation: 'Навигация', convoying: 'Конвои',
  improvedSailDesign: 'Улучшенные паруса', largeHulls: 'Большие корпуса', privateeringCompanies: 'Каперские компании', advancedHullDesign: 'Совершенный корпус',
  shipOfTheLine: 'Линейный корабль', clipperShips: 'Клиперы', paddlewheels: 'Гребные колёса', riverboats: 'Речные суда', merchantSteamships: 'Торговые пароходы',
  advancedIronWorking: 'Совершенная обработка железа', cottonPlanting: 'Хлопковые плантации', largeCotton: 'Большие хлопковые плантации',
  cottonGin: 'Хлопкоочистительная машина', sugarPlanting: 'Сахарные плантации', largeSugar: 'Большие сахарные плантации', sugarIndustry: 'Сахарная промышленность',
  tobaccoPlanting: 'Табачные плантации', largeTobacco: 'Большие табачные плантации', tobaccoIndustry: 'Табачная промышленность', furTrapping: 'Пушной промысел',
  excessiveTrapping: 'Усиленный пушной промысел', improvedSeaRoutes: 'Улучшенные морские пути', largeSpices: 'Большие плантации пряностей',
  foodPreservation: 'Сохранение пищи', preciousMetals: 'Драгоценные металлы', metalsExtraction: 'Извлечение металлов', amalgamation: 'Амальгамация',
  preciousStones: 'Драгоценные камни', largeStones: 'Большие копи камней', geologicalProspecting: 'Геологическая разведка',
};

/** Державы и малые страны `@imp/worlds`. */
const country: Names = {
  england: 'Англия', france: 'Франция', holland: 'Голландия', portugal: 'Португалия', spain: 'Испания', sweden: 'Швеция',
  alba: 'Шотландия', bern: 'Берн', corsica: 'Корсика', denmark: 'Дания', flanders: 'Фландрия', genoa: 'Генуя',
};

/** Племена Нового Света: пока только с карты `packages/rules/test/newWorld.ts`, мануал имён не называет. */
const tribe: Names = { aztec: 'Ацтеки', inca: 'Инки', maya: 'Майя', sioux: 'Сиу', tupi: 'Тупи', huron: 'Гуроны', iroquois: 'Ирокезы', cherokee: 'Чероки', pueblo: 'Пуэбло', chibcha: 'Чибча' };

/** Города `@imp/worlds`: ключ — имя города на карте. */
const town: Names = {
  London: 'Лондон', Bristol: 'Бристоль', York: 'Йорк', Norwich: 'Норидж', Plymouth: 'Плимут',
  Paris: 'Париж', Lyon: 'Лион', Bordeaux: 'Бордо', Rouen: 'Руан', Marseille: 'Марсель',
  Amsterdam: 'Амстердам', Rotterdam: 'Роттердам', Utrecht: 'Утрехт', Groningen: 'Гронинген', Leiden: 'Лейден',
  Lisbon: 'Лиссабон', Porto: 'Порту', Braga: 'Брага', Coimbra: 'Коимбра', Evora: 'Эвора',
  Madrid: 'Мадрид', Seville: 'Севилья', Valencia: 'Валенсия', Toledo: 'Толедо', Burgos: 'Бургос',
  Stockholm: 'Стокгольм', Uppsala: 'Уппсала', Kalmar: 'Кальмар', Malmo: 'Мальмё', Falun: 'Фалун',
  Edinburgh: 'Эдинбург', Perth: 'Перт', Stirling: 'Стерлинг', Aberdeen: 'Абердин', Inverness: 'Инвернесс',
  Bern: 'Берн', Thun: 'Тун', Basel: 'Базель', Lucerne: 'Люцерн', Zurich: 'Цюрих',
  Bastia: 'Бастия', Ajaccio: 'Аяччо', Corte: 'Корте', Calvi: 'Кальви', Bonifacio: 'Бонифачо',
  Copenhagen: 'Копенгаген', Aarhus: 'Орхус', Odense: 'Оденсе', Ribe: 'Рибе', Viborg: 'Виборг',
  Ghent: 'Гент', Bruges: 'Брюгге', Antwerp: 'Антверпен', Ypres: 'Ипр', Courtrai: 'Кортрейк',
  Genoa: 'Генуя', Savona: 'Савона', Rapallo: 'Рапалло', Chiavari: 'Кьявари', Albenga: 'Альбенга',
};

export const WORDS = {
  good, recipe, regiment, arm, ship, tech, country, tribe, town,
  shipClass: { merchant: 'торговый', fast: 'быстрый', battle: 'боевой' },
  unit: { builder: 'строитель', engineer: 'инженер', explorer: 'исследователь', railBuilder: 'путеец', merchant: 'купец' },
  worker: { peasant: 'крестьянин', apprentice: 'ученик', journeyman: 'подмастерье', master: 'мастер' },
  mission: { consulate: 'консульство', embassy: 'посольство' },
  task: { anchor: 'стоянка', patrol: 'дозор', blockade: 'блокада', landing: 'высадка' },
  courage: { careful: 'осторожно', normal: 'обычно', bold: 'смело' },
  gun: { royal: 'королевские орудия', heavy: 'тяжёлые орудия', siege: 'осадные орудия' },
  link: { road: 'дорога', rail: 'рельсы', port: 'порт', capital: 'столица' },
  /** Местность уже названа по-русски в `content`; ключ — её знак на карте. */
  terrain: Object.fromEntries(Object.values(TERRAIN).map(({ code, name }) => [code, name])),
} satisfies Record<string, Names>;

export type WordGroup = keyof typeof WORDS;

/** Русское имя; незнакомое имя возвращается как есть, чтобы экран не падал. */
export const word = (group: WordGroup, id: string): string => (WORDS[group] as Names)[id] ?? id;

/** Держава, малая страна или племя. */
export const powerName = (id: string): string => word('country', word('tribe', id));

/** Город, с номером или без: «Lisbon 4» → «Лиссабон 4»; город племени зовётся по племени: «aztec 2» → «Ацтеки 2». */
export const townName = (name: string): string => name.replace(/^\D*[^\d\s]/, (base) => word('town', powerName(base)));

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

export type OfficialLocaleKey = 'fr-FR' | 'es-ES' | 'pt-BR' | 'ru-RU';

export type OfficialNames = Partial<Record<OfficialLocaleKey, string>>;

/** Noms anglais, toujours embarqués (mode « noms originaux » par défaut). */
export type NomenclatureBase = {
  gameVersion: string;
  officialLocales: string[];
  translatedLocations: Partial<Record<OfficialLocaleKey, number>>;
  locations: Record<string, { sourceName: string; readableEn?: string }>;
  factions: Record<string, { sourceName: string }>;
};

/** Traductions officielles, chargées seulement en mode « noms traduits ». */
export type NomenclatureOfficial = {
  locations: Record<string, OfficialNames>;
  factions: Record<string, OfficialNames>;
};

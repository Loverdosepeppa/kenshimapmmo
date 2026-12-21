export const GAME_CATEGORY_IDS = [
  'town',
  'village',
  'outpost',
  'ruins',
  'ancient',
  'camp',
  'military',
  'trade',
  'other',
] as const;
export type GameCategoryId = (typeof GAME_CATEGORY_IDS)[number];

export const GAME_SOURCE_TYPES = [
  'TOWN_TOWN',
  'TOWN_VILLAGE',
  'TOWN_OUTPOST',
  'TOWN_RUINS',
  'TOWN_SLAVE_CAMP',
  'TOWN_MILITARY',
  'TOWN_PRISON',
  'TOWN_POI',
  'TOWN_NEST_MARKER',
] as const;
export type GameSourceType = (typeof GAME_SOURCE_TYPES)[number];

import { describe, expect, it } from 'vitest';
import { GAME_LOCATIONS } from '@/data/game/loadLocations';
import {
  clearFiltersHiding,
  hasActiveLocationFilters,
  matchesLocationFilters,
  NO_FACTION_FILTER_ID,
  type LocationFilters,
} from './filterLocations';
import { parseLocationFilters, serializeLocationFilters } from './sessionFilters';

const HOLY_NATION = '1083-gamedata.base';
const EMPTY = parseLocationFilters(null);

describe('filtrage des lieux par faction du jeu', () => {
  it('retrouve les 26 lieux de la Sainte Nation par leur identifiant de faction', () => {
    const filters = { ...EMPTY, factionIds: new Set([HOLY_NATION]) };
    const locations = GAME_LOCATIONS.filter((location) =>
      matchesLocationFilters(location, filters),
    );
    expect(locations).toHaveLength(26);
    expect(new Set(locations.map(({ faction }) => faction?.name))).toEqual(
      new Set(['The Holy Nation']),
    );
  });

  it('retrouve les 43 lieux sans faction et combine les sélections de factions', () => {
    const filters = { ...EMPTY, factionIds: new Set([NO_FACTION_FILTER_ID]) };
    const locations = GAME_LOCATIONS.filter((location) =>
      matchesLocationFilters(location, filters),
    );
    expect(locations).toHaveLength(43);
    expect(locations.every(({ faction }) => faction == null)).toBe(true);
    filters.factionIds.add(HOLY_NATION);
    expect(
      GAME_LOCATIONS.filter((location) => matchesLocationFilters(location, filters)),
    ).toHaveLength(69);
  });

  it('efface uniquement les filtres qui masquent le lieu', () => {
    const location = GAME_LOCATIONS.find(({ faction }) => faction?.stringId === HOLY_NATION);
    if (!location) throw new Error('lieu de la Sainte Nation introuvable');
    const filters: LocationFilters = {
      query: location.sourceName,
      hiddenCategories: new Set([location.category]),
      factionIds: new Set([NO_FACTION_FILTER_ID]),
      statuses: new Set(['none']),
    };
    expect(matchesLocationFilters(location, filters)).toBe(false);
    const cleared = clearFiltersHiding(location, filters);
    expect(cleared).toMatchObject({
      query: location.sourceName,
      hiddenCategories: new Set(),
      factionIds: new Set(),
      statuses: new Set(['none']),
    });
    expect(matchesLocationFilters(location, cleared)).toBe(true);
    expect(filters.factionIds).toEqual(new Set([NO_FACTION_FILTER_ID]));
    expect(filters.hiddenCategories).toEqual(new Set([location.category]));

    const matchingFaction = new Set([HOLY_NATION]);
    expect(
      clearFiltersHiding(location, { ...filters, factionIds: matchingFaction }).factionIds,
    ).toBe(matchingFaction);
  });

  it('considère une sélection de factions seule comme un filtre actif', () => {
    expect(hasActiveLocationFilters({ query: '', hiddenCategories: new Set() })).toBe(false);
    expect(hasActiveLocationFilters(EMPTY)).toBe(false);
    expect(hasActiveLocationFilters({ ...EMPTY, factionIds: new Set([HOLY_NATION]) })).toBe(true);
    expect(
      hasActiveLocationFilters({ ...EMPTY, factionIds: new Set([NO_FACTION_FILTER_ID]) }),
    ).toBe(true);
  });
});

describe('filtres des lieux en session', () => {
  it('sérialise et relit les identifiants de factions et le choix sans faction', () => {
    const filters: LocationFilters = {
      query: 'Narko',
      hiddenCategories: new Set(['town', 'camp']),
      factionIds: new Set([NO_FACTION_FILTER_ID, HOLY_NATION]),
    };
    const raw = serializeLocationFilters(filters);
    expect(raw).toBe(
      JSON.stringify({
        query: 'Narko',
        hiddenCategories: ['camp', 'town'],
        factionIds: [HOLY_NATION, NO_FACTION_FILTER_ID],
      }),
    );
    expect(parseLocationFilters(raw)).toEqual(filters);
    expect(serializeLocationFilters(EMPTY)).toBeNull();
  });

  it('relit une ancienne session dépourvue de factionIds', () => {
    const raw = JSON.stringify({ query: 'Narko', hiddenCategories: ['ruins'] });
    expect(parseLocationFilters(raw)).toEqual({
      query: 'Narko',
      hiddenCategories: new Set(['ruins']),
      factionIds: new Set(),
    });
    expect(serializeLocationFilters(parseLocationFilters(raw))).toBe(raw);
  });

  it('ignore une session invalide sans exception', () => {
    expect(parseLocationFilters('{')).toEqual(EMPTY);
    expect(
      parseLocationFilters(JSON.stringify({ query: '', hiddenCategories: [], factionIds: [42] })),
    ).toEqual(EMPTY);
  });

  it.each([
    ['une recherche de plus de 500 caractères', { query: 'x'.repeat(501) }],
    ['un identifiant de plus de 160 caractères', { factionIds: ['x'.repeat(161)] }],
    [
      'plus de 200 identifiants de faction',
      { factionIds: Array.from({ length: 201 }, (_, index) => `faction-${index}`) },
    ],
  ])('rejette une session avec %s', (_label, fields) => {
    const raw = JSON.stringify({ query: 'Narko', hiddenCategories: ['ruins'], ...fields });
    expect(parseLocationFilters(raw)).toEqual(EMPTY);
  });

  it('accepte les recherches et les identifiants exactement à leurs limites', () => {
    const query = 'x'.repeat(500);
    const factionIds = Array.from({ length: 200 }, (_, index) => String(index).padStart(160, 'x'));
    const raw = JSON.stringify({ query, hiddenCategories: [], factionIds });
    expect(parseLocationFilters(raw)).toEqual({
      query,
      hiddenCategories: new Set(),
      factionIds: new Set(factionIds),
    });
  });
});

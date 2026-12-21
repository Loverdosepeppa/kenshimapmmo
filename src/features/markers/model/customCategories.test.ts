import { beforeEach, describe, expect, it } from 'vitest';
import { useMarkersStore } from '../state/markersStore';
import {
  MAX_CATEGORY_NAME_LENGTH,
  MAX_CUSTOM_CATEGORIES,
  cleanCategoryName,
  hasCategoryName,
  isBuiltinMarkerCategory,
  mergeCategoryNames,
} from './customCategories';
import { filterMarkers, type MarkerFilters } from './filterMarkers';
import { createMarker, draftAt, parseStoredMarker } from './marker';
import { parseMarkerFilters, serializeMarkerFilters } from './sessionFilters';

describe('noms de catégories personnalisées', () => {
  it('nettoie les espaces et accepte un nom valide', () => {
    expect(cleanCategoryName('  Mine de fer  ')).toBe('Mine de fer');
    expect(cleanCategoryName('x'.repeat(MAX_CATEGORY_NAME_LENGTH))).toHaveLength(
      MAX_CATEGORY_NAME_LENGTH,
    );
  });

  it.each([
    ['vide', ''],
    ['blanc', '   '],
    ['trop long', 'x'.repeat(MAX_CATEGORY_NAME_LENGTH + 1)],
    ['clé interdite', '__proto__'],
    ['clé interdite (constructor)', 'constructor'],
    ['identifiant intégré', 'base'],
    ['identifiant intégré (casse)', 'Allied_Base'],
    ['non textuel', 42],
  ])('refuse un nom %s', (_label, raw) => {
    expect(cleanCategoryName(raw)).toBeNull();
  });

  it('reconnaît les catégories intégrées seulement par identifiant exact', () => {
    expect(isBuiltinMarkerCategory('resource')).toBe(true);
    expect(isBuiltinMarkerCategory('Resource')).toBe(false);
    expect(isBuiltinMarkerCategory('Mine')).toBe(false);
  });

  it('compare les noms sans tenir compte de la casse ni des accents', () => {
    expect(hasCategoryName(['Mine de fer'], 'mine DE fer')).toBe(true);
    expect(hasCategoryName(['Épave'], 'epave')).toBe(true);
    expect(hasCategoryName(['Épave'], 'Ruine')).toBe(false);
  });

  it('fusionne, dédoublonne, trie et borne les listes', () => {
    expect(mergeCategoryNames(['Mine', 'épave'], ['MINE', 'Camp', 'base', '', 7])).toEqual([
      'Camp',
      'épave',
      'Mine',
    ]);
    const many = Array.from({ length: MAX_CUSTOM_CATEGORIES + 10 }, (_, i) => `Cat ${i}`);
    expect(mergeCategoryNames(many)).toHaveLength(MAX_CUSTOM_CATEGORIES);
  });
});

describe('catégories personnalisées dans le store', () => {
  beforeEach(() => {
    useMarkersStore.setState({ customCategories: [], filters: parseMarkerFilters(null) });
  });

  it('ajoute une catégorie une seule fois, sans tenir compte de la casse', () => {
    const { addCustomCategory } = useMarkersStore.getState();
    expect(addCustomCategory('  Mine ')).toBe(true);
    expect(addCustomCategory('MINE')).toBe(false);
    expect(addCustomCategory('base')).toBe(false);
    expect(addCustomCategory('')).toBe(false);
    expect(useMarkersStore.getState().customCategories).toEqual(['Mine']);
  });

  it('refuse d’en créer au-delà de la limite', () => {
    const names = Array.from({ length: MAX_CUSTOM_CATEGORIES }, (_, i) => `Cat ${i}`);
    useMarkersStore.getState().replaceCustomCategories(names);
    expect(useMarkersStore.getState().addCustomCategory('Encore une')).toBe(false);
    expect(useMarkersStore.getState().customCategories).toHaveLength(MAX_CUSTOM_CATEGORIES);
  });

  it('retire la catégorie et son filtre actif, sans toucher aux marqueurs', () => {
    const marker = createMarker({ ...draftAt({ u: 0.1, v: 0.1 }), name: 'A', category: 'Mine' });
    useMarkersStore.setState({ markers: { [marker.id]: marker } });
    useMarkersStore.getState().addCustomCategory('Mine');
    useMarkersStore.getState().toggleCategory('Mine');
    useMarkersStore.getState().removeCustomCategory('Mine');
    const state = useMarkersStore.getState();
    expect(state.customCategories).toEqual([]);
    expect(state.filters.categories.has('Mine')).toBe(false);
    expect(state.markers[marker.id]?.category).toBe('Mine');
  });

  it('fusionne à l’hydratation et remplace sans réécrire une liste identique', () => {
    useMarkersStore.getState().addCustomCategory('Mine');
    useMarkersStore.getState().hydrateCustomCategories(['camp', 'mine']);
    expect(useMarkersStore.getState().customCategories).toEqual(['camp', 'Mine']);
    const before = useMarkersStore.getState().customCategories;
    useMarkersStore.getState().replaceCustomCategories(['Mine', 'camp']);
    expect(useMarkersStore.getState().customCategories).toBe(before);
    useMarkersStore.getState().replaceCustomCategories(['Épave']);
    expect(useMarkersStore.getState().customCategories).toEqual(['Épave']);
  });
});

describe('marqueur à catégorie personnalisée', () => {
  const base = createMarker({ ...draftAt({ u: 0.4, v: 0.6 }), name: 'Mine' });

  it('accepte une catégorie intégrée ou personnalisée', () => {
    expect(parseStoredMarker({ ...base, category: 'trade' }).ok).toBe(true);
    const custom = parseStoredMarker({ ...base, category: ' Mine de fer ' });
    expect(custom.ok && custom.marker.category).toBe('Mine de fer');
  });

  it.each([[''], ['x'.repeat(MAX_CATEGORY_NAME_LENGTH + 1)], ['__proto__'], ['BASE'], [12]])(
    'refuse la catégorie %j',
    (category) => {
      expect(parseStoredMarker({ ...base, category }).ok).toBe(false);
    },
  );

  it('se filtre par catégorie personnalisée', () => {
    const mine = createMarker({ ...draftAt({ u: 0.1, v: 0.1 }), name: 'A', category: 'Mine' });
    const camp = createMarker({ ...draftAt({ u: 0.2, v: 0.2 }), name: 'B', category: 'base' });
    const filters: MarkerFilters = {
      query: '',
      categories: new Set(['Mine']),
      statuses: new Set(),
      tags: new Set(),
      sortBy: 'category',
    };
    expect(filterMarkers([mine, camp], filters).map((m) => m.name)).toEqual(['A']);
    const sorted = filterMarkers([mine, camp], { ...filters, categories: new Set() });
    expect(sorted.map((m) => m.category)).toEqual(['base', 'Mine']);
  });

  it('garde une catégorie personnalisée dans les filtres de session', () => {
    const stored = serializeMarkerFilters({
      query: '',
      categories: new Set(['Mine', 'base']),
      statuses: new Set(),
      tags: new Set(),
      sortBy: 'name',
    });
    expect([...parseMarkerFilters(stored).categories].sort()).toEqual(['Mine', 'base']);
    const forged = JSON.stringify({ query: '', categories: ['__proto__'], statuses: [] });
    expect(parseMarkerFilters(forged).categories.size).toBe(0);
  });
});

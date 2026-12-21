import { z } from 'zod';
import { GAME_CATEGORY_IDS, type GameCategoryId } from '@/data/game/categoryIds';
import type { LocationFilters } from './filterLocations';

export const LOCATIONS_FILTERS_KEY = 'kenshi-map.locations-filters';

const storedSchema = z.strictObject({
  query: z.string(),
  hiddenCategories: z.array(z.enum(GAME_CATEGORY_IDS)),
});

function emptyFilters(): LocationFilters {
  return { query: '', hiddenCategories: new Set() };
}

export function parseLocationFilters(raw: string | null): LocationFilters {
  if (raw === null) return emptyFilters();
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return emptyFilters();
    return {
      query: parsed.data.query,
      hiddenCategories: new Set<GameCategoryId>(parsed.data.hiddenCategories),
    };
  } catch {
    return emptyFilters();
  }
}

export function serializeLocationFilters(filters: LocationFilters): string | null {
  if (filters.query === '' && filters.hiddenCategories.size === 0) return null;
  return JSON.stringify({
    query: filters.query,
    hiddenCategories: [...filters.hiddenCategories].sort(),
  });
}

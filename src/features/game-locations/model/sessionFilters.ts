import { z } from 'zod';
import { GAME_CATEGORY_IDS, type GameCategoryId } from '@/data/game/categoryIds';
import type { LocationFilters } from './filterLocations';

export const LOCATIONS_FILTERS_KEY = 'kenshi-map.locations-filters';

const storedSchema = z.strictObject({
  query: z.string().max(500),
  hiddenCategories: z.array(z.enum(GAME_CATEGORY_IDS)),
  factionIds: z.array(z.string().max(160)).max(200).optional().default([]),
});

function emptyFilters(): LocationFilters {
  return { query: '', hiddenCategories: new Set(), factionIds: new Set() };
}

export function parseLocationFilters(raw: string | null): LocationFilters {
  if (raw === null) return emptyFilters();
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return emptyFilters();
    return {
      query: parsed.data.query,
      hiddenCategories: new Set<GameCategoryId>(parsed.data.hiddenCategories),
      factionIds: new Set<string>(parsed.data.factionIds),
    };
  } catch {
    return emptyFilters();
  }
}

export function serializeLocationFilters(filters: LocationFilters): string | null {
  const factionCount = filters.factionIds?.size ?? 0;
  if (filters.query === '' && filters.hiddenCategories.size === 0 && factionCount === 0) {
    return null;
  }
  return JSON.stringify({
    query: filters.query,
    hiddenCategories: [...filters.hiddenCategories].sort(),
    ...(factionCount > 0 ? { factionIds: [...(filters.factionIds ?? [])].sort() } : {}),
  });
}

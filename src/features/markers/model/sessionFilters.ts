import { z } from 'zod';
import { SORT_KEYS, type MarkerFilters } from './filterMarkers';
import {
  MARKER_CATEGORIES,
  MAX_TAGS,
  MAX_TAG_LENGTH,
  type MarkerCategory,
  markerStatusSchema,
} from './marker';

export const MARKERS_FILTERS_KEY = 'kenshi-map.markers-filters';

const CATEGORY_IDS = MARKER_CATEGORIES.map((category) => category.id);

const storedSchema = z.strictObject({
  query: z.string(),
  categories: z.array(z.string().refine((id) => CATEGORY_IDS.some((known) => known === id))),
  statuses: z.array(markerStatusSchema).max(100),
  tags: z.array(z.string().min(1).max(MAX_TAG_LENGTH)).max(MAX_TAGS).default([]),
  sortBy: z.enum(SORT_KEYS).default('name'),
});

function emptyFilters(): MarkerFilters {
  return { query: '', categories: new Set(), statuses: new Set(), tags: new Set(), sortBy: 'name' };
}

export function parseMarkerFilters(raw: string | null): MarkerFilters {
  if (raw === null) return emptyFilters();
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return emptyFilters();
    return {
      query: parsed.data.query,
      categories: new Set(parsed.data.categories as MarkerCategory[]),
      statuses: new Set(parsed.data.statuses),
      tags: new Set(parsed.data.tags),
      sortBy: parsed.data.sortBy,
    };
  } catch {
    return emptyFilters();
  }
}

export function serializeMarkerFilters(filters: MarkerFilters): string | null {
  if (
    filters.query === '' &&
    filters.categories.size === 0 &&
    filters.statuses.size === 0 &&
    filters.tags.size === 0 &&
    filters.sortBy === 'name'
  ) {
    return null;
  }
  return JSON.stringify({
    query: filters.query,
    categories: [...filters.categories].sort(),
    statuses: [...filters.statuses].sort(),
    tags: [...filters.tags].sort(),
    sortBy: filters.sortBy,
  });
}

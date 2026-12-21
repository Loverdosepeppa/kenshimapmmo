import { normalizeText } from '@/lib/normalizeText';
import { MARKER_CATEGORIES, MARKER_STATUSES, type MarkerCategory, type UserMarker } from './marker';

export const SORT_KEYS = ['name', 'category', 'status', 'updated', 'customFilter'] as const;
export type MarkerSort = (typeof SORT_KEYS)[number];

export type MarkerFilters = {
  query: string;
  categories: ReadonlySet<MarkerCategory>;
  statuses: ReadonlySet<string>;
  tags: ReadonlySet<string>;
  sortBy: MarkerSort;
};

export { normalizeText };

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

const categoryRank = new Map<string, number>(MARKER_CATEGORIES.map(({ id }, index) => [id, index]));
const CUSTOM_CATEGORY_RANK = MARKER_CATEGORIES.length;
const statusRank = new Map<string, number>(MARKER_STATUSES.map(({ id }, index) => [id, index]));

const searchTexts = new WeakMap<UserMarker, string>();

function searchTextOf(marker: UserMarker): string {
  let text = searchTexts.get(marker);
  if (text === undefined) {
    text = [marker.name, marker.description, ...marker.tags].map(normalizeText).join('\n');
    searchTexts.set(marker, text);
  }
  return text;
}

export function matchesFilters(
  marker: UserMarker,
  filters: MarkerFilters,
  normalizedQuery: string = normalizeText(filters.query),
): boolean {
  if (filters.categories.size > 0 && !filters.categories.has(marker.category)) return false;
  if (filters.statuses.size > 0 && !filters.statuses.has(marker.status)) return false;
  if (filters.tags.size > 0 && !marker.tags.some((tag) => filters.tags.has(tag))) return false;
  return normalizedQuery === '' || searchTextOf(marker).includes(normalizedQuery);
}

const byName = (a: UserMarker, b: UserMarker) =>
  collator.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function comparatorFor(sortBy: MarkerSort): (a: UserMarker, b: UserMarker) => number {
  switch (sortBy) {
    case 'category':
      return (a, b) =>
        (categoryRank.get(a.category) ?? CUSTOM_CATEGORY_RANK) -
          (categoryRank.get(b.category) ?? CUSTOM_CATEGORY_RANK) ||
        collator.compare(a.category, b.category) ||
        byName(a, b);
    case 'status':
      return (a, b) =>
        (statusRank.get(a.status) ?? 0) - (statusRank.get(b.status) ?? 0) || byName(a, b);
    case 'updated':
      return (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || byName(a, b);
    case 'customFilter':
      return (a, b) => {
        const first = a.tags[0];
        const second = b.tags[0];
        if (first === undefined || second === undefined) {
          if (first === second) return byName(a, b);
          return first === undefined ? 1 : -1;
        }
        return collator.compare(first, second) || byName(a, b);
      };
    default:
      return byName;
  }
}

export function filterMarkers(ms: readonly UserMarker[], f: MarkerFilters): UserMarker[] {
  const query = normalizeText(f.query);
  return ms.filter((marker) => matchesFilters(marker, f, query)).sort(comparatorFor(f.sortBy));
}

export function countBy(
  ms: readonly UserMarker[],
  key: 'category' | 'status',
): Record<string, number> {
  const counts = Object.create(null) as Record<string, number>;
  for (const marker of ms) counts[marker[key]] = (counts[marker[key]] ?? 0) + 1;
  return counts;
}

export function countByTag(ms: readonly UserMarker[]): Record<string, number> {
  const counts = Object.create(null) as Record<string, number>;
  for (const marker of ms) for (const tag of marker.tags) counts[tag] = (counts[tag] ?? 0) + 1;
  return counts;
}

export function activeFilterCount(f: MarkerFilters): number {
  return f.categories.size + f.statuses.size + f.tags.size;
}

export function hasActiveFilters(f: MarkerFilters): boolean {
  return f.query !== '' || activeFilterCount(f) > 0;
}

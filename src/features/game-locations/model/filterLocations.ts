import type { GameCategoryId } from '@/data/game/categoryIds';
import type { LoadedGameLocation } from '@/data/game/loadLocations';
import {
  resolveFactionName,
  resolveLocationName,
  type NomenclatureMode,
} from '@/data/game/nomenclature';
import type { LocaleId } from '@/i18n/types';
import { normalizeText } from '@/lib/normalizeText';

export type DimmedMode = 'all' | 'hide' | 'only';

export const NO_FACTION_FILTER_ID = '__none__';

export type LocationFilters = {
  query: string;
  hiddenCategories: ReadonlySet<GameCategoryId>;
  factionIds?: ReadonlySet<string>;
  statuses?: ReadonlySet<string>;
  tags?: ReadonlySet<string>;
  dimmedMode?: DimmedMode;
};

export type LocationPersonalState = {
  status: string;
  tags: readonly string[];
  dimmed: boolean;
};

const NO_PERSONAL: LocationPersonalState = { status: 'none', tags: [], dimmed: false };

function matchesPersonalFilters(
  filters: LocationFilters,
  annotation: LocationPersonalState = NO_PERSONAL,
): boolean {
  if (filters.statuses && filters.statuses.size > 0 && !filters.statuses.has(annotation.status)) {
    return false;
  }
  if (
    filters.tags &&
    filters.tags.size > 0 &&
    !annotation.tags.some((tag) => filters.tags!.has(tag))
  ) {
    return false;
  }
  if (filters.dimmedMode === 'hide' && annotation.dimmed) return false;
  if (filters.dimmedMode === 'only' && !annotation.dimmed) return false;
  return true;
}

export type LocationNaming = {
  mode: NomenclatureMode;
  locale: LocaleId;
};

const DEFAULT_NAMING: LocationNaming = { mode: 'original', locale: 'fr-FR' };

export function displayLocationName(
  location: LoadedGameLocation,
  naming: LocationNaming = DEFAULT_NAMING,
): string {
  return resolveLocationName(location.stringId, location.sourceName, naming.mode, naming.locale);
}

export function displayFactionName(
  location: LoadedGameLocation,
  naming: LocationNaming = DEFAULT_NAMING,
): string | null {
  return resolveFactionName(
    location.faction?.stringId,
    location.faction?.name,
    naming.mode,
    naming.locale,
  );
}

export function matchesLocationFilters(
  location: LoadedGameLocation,
  filters: LocationFilters,
  normalizedQuery: string = normalizeText(filters.query),
  naming: LocationNaming = DEFAULT_NAMING,
  annotation?: LocationPersonalState,
): boolean {
  if (filters.hiddenCategories.has(location.category)) return false;
  if (filters.factionIds && filters.factionIds.size > 0) {
    const factionKey = location.faction?.stringId ?? NO_FACTION_FILTER_ID;
    if (!filters.factionIds.has(factionKey)) return false;
  }
  if (!matchesPersonalFilters(filters, annotation)) return false;
  if (normalizedQuery === '') return true;
  const shownName = normalizeText(displayLocationName(location, naming));
  const rawName = normalizeText(location.sourceName);
  const shownFaction = normalizeText(displayFactionName(location, naming) ?? '');
  const rawFaction = normalizeText(location.faction?.name ?? '');
  return (
    shownName.includes(normalizedQuery) ||
    rawName.includes(normalizedQuery) ||
    shownFaction.includes(normalizedQuery) ||
    rawFaction.includes(normalizedQuery)
  );
}

export type AnnotationLookup = (locationId: string) => LocationPersonalState | undefined;

export function filterLocations(
  locations: readonly LoadedGameLocation[],
  filters: LocationFilters,
  naming: LocationNaming = DEFAULT_NAMING,
  annotationOf?: AnnotationLookup,
): LoadedGameLocation[] {
  const query = normalizeText(filters.query);
  return locations.filter((location) =>
    matchesLocationFilters(location, filters, query, naming, annotationOf?.(location.id)),
  );
}

export function sortLocations(
  locations: readonly LoadedGameLocation[],
  naming: LocationNaming = DEFAULT_NAMING,
): LoadedGameLocation[] {
  const collator = new Intl.Collator(naming.locale, { sensitivity: 'base', numeric: true });
  const keyed = locations.map((location) => ({
    location,
    name: displayLocationName(location, naming),
  }));
  keyed.sort(
    (a, b) => collator.compare(a.name, b.name) || a.location.id.localeCompare(b.location.id),
  );
  return keyed.map((entry) => entry.location);
}

export function countByCategory(
  locations: readonly LoadedGameLocation[],
): Partial<Record<GameCategoryId, number>> {
  const counts: Partial<Record<GameCategoryId, number>> = {};
  for (const location of locations) {
    counts[location.category] = (counts[location.category] ?? 0) + 1;
  }
  return counts;
}

export function isHiddenByFilters(
  location: LoadedGameLocation,
  filters: LocationFilters,
  naming: LocationNaming = DEFAULT_NAMING,
  annotation?: LocationPersonalState,
): boolean {
  return !matchesLocationFilters(
    location,
    filters,
    normalizeText(filters.query),
    naming,
    annotation,
  );
}

export function clearFiltersHiding(
  location: LoadedGameLocation,
  filters: LocationFilters,
  naming: LocationNaming = DEFAULT_NAMING,
  annotation?: LocationPersonalState,
): LocationFilters {
  const queryExcludes = !matchesLocationFilters(
    location,
    { query: filters.query, hiddenCategories: new Set() },
    normalizeText(filters.query),
    naming,
  );
  const factionKey = location.faction?.stringId ?? NO_FACTION_FILTER_ID;
  const factionExcludes =
    filters.factionIds !== undefined &&
    filters.factionIds.size > 0 &&
    !filters.factionIds.has(factionKey);
  const personalExcludes = !matchesPersonalFilters(filters, annotation);
  let hiddenCategories = filters.hiddenCategories;
  if (hiddenCategories.has(location.category)) {
    const next = new Set(hiddenCategories);
    next.delete(location.category);
    hiddenCategories = next;
  }
  return {
    query: queryExcludes ? '' : filters.query,
    hiddenCategories,
    factionIds: factionExcludes ? new Set() : filters.factionIds,
    statuses: personalExcludes ? new Set() : filters.statuses,
    tags: personalExcludes ? new Set() : filters.tags,
    dimmedMode: personalExcludes ? 'all' : filters.dimmedMode,
  };
}

export function hasActiveLocationFilters(filters: LocationFilters): boolean {
  return (
    filters.query !== '' ||
    filters.hiddenCategories.size > 0 ||
    (filters.factionIds?.size ?? 0) > 0 ||
    (filters.statuses?.size ?? 0) > 0 ||
    (filters.tags?.size ?? 0) > 0 ||
    (filters.dimmedMode ?? 'all') !== 'all'
  );
}

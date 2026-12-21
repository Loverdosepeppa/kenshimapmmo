import { readingOrder } from '@/lib/roving';
import { matchesFilters, normalizeText } from '../model/filterMarkers';
import { markerById } from '../model/marker';
import type { MarkersStore } from './markersStore';

type FilterableState = Pick<MarkersStore, 'markers' | 'sheet' | 'filters'>;

export function shownSheetId(sheet: MarkersStore['sheet']): string | null {
  return sheet.kind === 'view' || sheet.kind === 'edit' ? sheet.id : null;
}

type VisibleCache = {
  markers: FilterableState['markers'];
  filters: FilterableState['filters'];
  shownId: string | null;
  ids: string[];
  order: string[] | null;
};

// Résultats mémorisés et partagés : à ne pas modifier.
let cache: VisibleCache | null = null;

function visibleCache(state: FilterableState): VisibleCache {
  const shownId = shownSheetId(state.sheet);
  if (
    cache !== null &&
    cache.markers === state.markers &&
    cache.filters === state.filters &&
    cache.shownId === shownId
  ) {
    return cache;
  }
  const query = normalizeText(state.filters.query);
  const ids: string[] = [];
  for (const marker of Object.values(state.markers)) {
    if (marker.id === shownId || matchesFilters(marker, state.filters, query)) ids.push(marker.id);
  }
  cache = { markers: state.markers, filters: state.filters, shownId, ids, order: null };
  return cache;
}

export function visibleMarkerIds(state: FilterableState): string[] {
  return visibleCache(state).ids;
}

export function visibleReadingOrder(state: FilterableState): string[] {
  const entry = visibleCache(state);
  entry.order ??= readingOrder(
    entry.ids.flatMap((id) => {
      const marker = markerById(state.markers, id);
      return marker ? [{ id, position: marker.position }] : [];
    }),
  );
  return entry.order;
}

export function isHiddenByFilters(state: FilterableState, id: string): boolean {
  const marker = markerById(state.markers, id);
  return marker !== undefined && !matchesFilters(marker, state.filters);
}

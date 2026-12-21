import { startSessionPersistence } from '@/lib/sessionPersist';
import type { MarkerFilters } from '../model/filterMarkers';
import { MARKERS_FILTERS_KEY, serializeMarkerFilters } from '../model/sessionFilters';
import { useMarkersStore } from './markersStore';

const QUERY_DELAY_MS = 300;

export function startMarkerFiltersPersistence(): () => void {
  return startSessionPersistence<MarkerFilters>({
    key: MARKERS_FILTERS_KEY,
    subscribe: (listener) =>
      useMarkersStore.subscribe((state, previous) => {
        if (state.filters !== previous.filters) listener(state.filters, previous.filters);
      }),
    serialize: serializeMarkerFilters,
    immediate: (filters, previous) =>
      filters.query === previous.query ||
      filters.categories !== previous.categories ||
      filters.statuses !== previous.statuses ||
      filters.tags !== previous.tags ||
      filters.sortBy !== previous.sortBy,
    delay: QUERY_DELAY_MS,
  });
}

import { startSessionPersistence } from '@/lib/sessionPersist';
import type { LocationFilters } from '../model/filterLocations';
import { LOCATIONS_FILTERS_KEY, serializeLocationFilters } from '../model/sessionFilters';
import { useGameLocationsStore } from './gameLocationsStore';

const QUERY_DELAY_MS = 300;

export function startLocationFiltersPersistence(): () => void {
  return startSessionPersistence<LocationFilters>({
    key: LOCATIONS_FILTERS_KEY,
    subscribe: (listener) =>
      useGameLocationsStore.subscribe((state, previous) => {
        if (
          state.query === previous.query &&
          state.hiddenCategories === previous.hiddenCategories
        ) {
          return;
        }
        listener(
          { query: state.query, hiddenCategories: state.hiddenCategories },
          { query: previous.query, hiddenCategories: previous.hiddenCategories },
        );
      }),
    serialize: serializeLocationFilters,
    immediate: (filters, previous) =>
      filters.query === previous.query || filters.hiddenCategories !== previous.hiddenCategories,
    delay: QUERY_DELAY_MS,
  });
}

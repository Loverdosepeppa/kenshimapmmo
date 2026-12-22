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
          state.hiddenCategories === previous.hiddenCategories &&
          state.factionIds === previous.factionIds
        ) {
          return;
        }
        listener(
          {
            query: state.query,
            hiddenCategories: state.hiddenCategories,
            factionIds: state.factionIds,
          },
          {
            query: previous.query,
            hiddenCategories: previous.hiddenCategories,
            factionIds: previous.factionIds,
          },
        );
      }),
    serialize: serializeLocationFilters,
    immediate: (filters, previous) =>
      filters.query === previous.query ||
      filters.hiddenCategories !== previous.hiddenCategories ||
      filters.factionIds !== previous.factionIds,
    delay: QUERY_DELAY_MS,
  });
}

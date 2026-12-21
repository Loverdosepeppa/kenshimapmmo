import { normalizeText } from '@/lib/normalizeText';
import { mergeLists } from '@/lib/threeWayMerge';
import { mergeFilterNames } from '../model/customFilters';
import { sameTags } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import type { UserMarkersDb } from './db';
import { startSecondaryPersistence, type SecondaryHandle } from './secondaryPersistence';
import type { TabChannel } from './tabSync';

export type CustomFiltersRepository = ReturnType<typeof createCustomFiltersRepository>;

function filterRows(names: readonly string[]) {
  return mergeFilterNames(names).map((name) => ({ id: normalizeText(name), name }));
}

export function createCustomFiltersRepository(db: UserMarkersDb) {
  return {
    db,

    async loadAll(): Promise<string[]> {
      const rows = await db.customFilters.toArray();
      return mergeFilterNames(rows.map((row) => row.name));
    },
  };
}

export function startCustomFiltersSync(
  repo: CustomFiltersRepository,
  channel: TabChannel | null = null,
): SecondaryHandle {
  let persisted: readonly string[] = [];

  return startSecondaryPersistence(
    repo.db,
    {
      store: 'customFilters',
      label: 'les filtres personnalisés',
      tables: ['customFilters'],

      async load() {
        const names = await repo.loadAll();
        useMarkersStore.getState().hydrateCustomFilters(names);
        persisted = names;
      },

      async reload() {
        const remote = await repo.loadAll();
        const local = useMarkersStore.getState().customFilters;
        const merged = mergeFilterNames(mergeLists(persisted, local, remote));
        persisted = remote;
        useMarkersStore.getState().replaceCustomFilters(merged);
      },

      plan() {
        const names = useMarkersStore.getState().customFilters;
        if (sameTags(names, persisted)) return null;
        return {
          writes: [{ table: 'customFilters', clear: true, puts: filterRows(names), deletes: [] }],
          commit() {
            persisted = names;
          },
        };
      },

      invalidate() {
        persisted = [];
      },

      subscribe(onChange) {
        return useMarkersStore.subscribe((state, previous) => {
          if (state.customFilters !== previous.customFilters) onChange();
        });
      },
    },
    { channel },
  );
}

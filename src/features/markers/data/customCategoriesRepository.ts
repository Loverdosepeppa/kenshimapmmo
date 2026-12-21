import { normalizeText } from '@/lib/normalizeText';
import { mergeLists } from '@/lib/threeWayMerge';
import { mergeCategoryNames } from '../model/customCategories';
import { sameTags } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import type { UserMarkersDb } from './db';
import { startSecondaryPersistence, type SecondaryHandle } from './secondaryPersistence';
import type { TabChannel } from './tabSync';

export type CustomCategoriesRepository = ReturnType<typeof createCustomCategoriesRepository>;

function categoryRows(names: readonly string[]) {
  return mergeCategoryNames(names).map((name) => ({ id: normalizeText(name), name }));
}

export function createCustomCategoriesRepository(db: UserMarkersDb) {
  return {
    db,

    async loadAll(): Promise<string[]> {
      const rows = await db.customCategories.toArray();
      return mergeCategoryNames(rows.map((row) => row.name));
    },
  };
}

export function startCustomCategoriesSync(
  repo: CustomCategoriesRepository,
  channel: TabChannel | null = null,
): SecondaryHandle {
  let persisted: readonly string[] = [];

  return startSecondaryPersistence(
    repo.db,
    {
      store: 'customCategories',
      tables: ['customCategories'],

      async load() {
        const names = await repo.loadAll();
        useMarkersStore.getState().hydrateCustomCategories(names);
        persisted = names;
      },

      async reload() {
        const remote = await repo.loadAll();
        const local = useMarkersStore.getState().customCategories;
        const merged = mergeCategoryNames(mergeLists(persisted, local, remote));
        persisted = remote;
        useMarkersStore.getState().replaceCustomCategories(merged);
      },

      plan() {
        const names = useMarkersStore.getState().customCategories;
        if (sameTags(names, persisted)) return null;
        return {
          writes: [
            { table: 'customCategories', clear: true, puts: categoryRows(names), deletes: [] },
          ],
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
          if (state.customCategories !== previous.customCategories) onChange();
        });
      },
    },
    { channel },
  );
}

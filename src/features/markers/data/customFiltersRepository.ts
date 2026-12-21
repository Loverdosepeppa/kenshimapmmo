import { normalizeText } from '@/lib/normalizeText';
import { mergeFilterNames } from '../model/customFilters';
import { useMarkersStore } from '../state/markersStore';
import type { UserMarkersDb } from './db';

export type CustomFiltersRepository = ReturnType<typeof createCustomFiltersRepository>;

export function createCustomFiltersRepository(db: UserMarkersDb) {
  return {
    async loadAll(): Promise<string[]> {
      const rows = await db.customFilters.toArray();
      return mergeFilterNames(rows.map((row) => row.name));
    },

    async saveAll(names: readonly string[]): Promise<void> {
      const rows = mergeFilterNames(names).map((name) => ({ id: normalizeText(name), name }));
      await db.transaction('rw', db.customFilters, async () => {
        await db.customFilters.clear();
        await db.customFilters.bulkPut(rows);
      });
    },
  };
}

export function startCustomFiltersSync(repo: CustomFiltersRepository): () => void {
  let stopped = false;
  let ready = false;
  let queue: Promise<void> = Promise.resolve();

  const save = () => {
    const names = useMarkersStore.getState().customFilters;
    queue = queue.then(() => repo.saveAll(names)).catch(() => undefined);
  };

  const unsubscribe = useMarkersStore.subscribe((state, previous) => {
    if (ready && state.customFilters !== previous.customFilters) save();
  });

  repo
    .loadAll()
    .then((names) => {
      if (stopped) return;
      const addedBeforeLoad = useMarkersStore.getState().customFilters.length > 0;
      useMarkersStore.getState().hydrateCustomFilters(names);
      if (addedBeforeLoad) save();
    })
    .catch(() => undefined)
    .finally(() => {
      ready = true;
    });

  return () => {
    stopped = true;
    unsubscribe();
  };
}

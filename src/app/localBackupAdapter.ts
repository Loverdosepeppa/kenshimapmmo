import { flushPending } from '@/features/markers/data/persistence';
import { mergeFilterNames } from '@/features/markers/model/customFilters';
import { parseStoredMarker, type UserMarker } from '@/features/markers/model/marker';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import type { BackupAdapter } from '@/features/multiplayer/data/multiplayerPersistence';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';

export function createLocalBackupAdapter(): BackupAdapter {
  return {
    async capture() {
      await flushPending();
      const { markers, customFilters } = useMarkersStore.getState();
      const { customStatuses, annotations } = useAnnotationsStore.getState();
      return {
        markers: Object.values(markers),
        customFilters: [...customFilters],
        customStatuses: [...customStatuses],
        locationAnnotations: Object.values(annotations),
      };
    },

    restore(snapshot) {
      const markers: UserMarker[] = [];
      for (const raw of snapshot.markers) {
        const parsed = parseStoredMarker(raw);
        if (parsed.ok) markers.push(parsed.marker);
      }
      useMarkersStore.getState().replaceAll(markers);
      useMarkersStore.setState({ customFilters: mergeFilterNames(snapshot.customFilters) });
      useAnnotationsStore
        .getState()
        .replaceFromImport(snapshot.customStatuses, snapshot.locationAnnotations);
    },
  };
}

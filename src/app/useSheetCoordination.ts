import { useEffect } from 'react';
import {
  setLocationSelectionGuard,
  useGameLocationsStore,
} from '@/features/game-locations/state/gameLocationsStore';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { refuseWhileDrafting } from '@/features/markers/ui/draftGuard';

export function useSheetCoordination(): void {
  useEffect(() => {
    let applying = false;

    const releaseGuard = setLocationSelectionGuard(() => !refuseWhileDrafting());

    const unsubscribeLocations = useGameLocationsStore.subscribe((state, previous) => {
      if (state.selectedId === null || state.selectedId === previous.selectedId) return;
      const markers = useMarkersStore.getState();
      applying = true;
      try {
        if (markers.sheet.kind === 'view') markers.closeSheet();
        if (markers.mode === 'add') markers.setMode('pan');
      } finally {
        applying = false;
      }
    });

    const unsubscribeMarkers = useMarkersStore.subscribe((state) => {
      if (applying) return;
      if (state.mode !== 'add' && state.sheet.kind === 'closed') return;
      useGameLocationsStore.getState().select(null);
    });

    return () => {
      releaseGuard();
      unsubscribeLocations();
      unsubscribeMarkers();
    };
  }, []);
}

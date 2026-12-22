import { useEffect } from 'react';
import {
  setLocationSelectionGuard,
  useGameLocationsStore,
} from '@/features/game-locations/state/gameLocationsStore';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import {
  draftInProgress,
  notifyDraftInProgress,
  refuseWhileDrafting,
} from '@/features/markers/ui/draftGuard';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';

export function useSheetCoordination(): void {
  useEffect(() => {
    let applying = false;

    const releaseGuard = setLocationSelectionGuard(() => !refuseWhileDrafting());

    const closeMultiplayerSheets = () => {
      const multiplayer = useMultiplayerStore.getState();
      multiplayer.selectPlayer(null);
      multiplayer.selectFaction(null);
      multiplayer.selectGameFaction(null);
    };

    const unsubscribeLocations = useGameLocationsStore.subscribe((state, previous) => {
      if (state.selectedId === null || state.selectedId === previous.selectedId) return;
      const markers = useMarkersStore.getState();
      applying = true;
      try {
        if (markers.sheet.kind === 'view') markers.closeSheet();
        if (markers.mode === 'add') markers.setMode('pan');
        closeMultiplayerSheets();
      } finally {
        applying = false;
      }
    });

    const unsubscribeMarkers = useMarkersStore.subscribe((state) => {
      if (applying) return;
      if (state.mode !== 'add' && state.sheet.kind === 'closed') return;
      applying = true;
      try {
        useGameLocationsStore.getState().select(null);
        closeMultiplayerSheets();
      } finally {
        applying = false;
      }
    });

    const unsubscribeMultiplayer = useMultiplayerStore.subscribe((state, previous) => {
      const opened =
        (state.selectedPlayerId !== null && state.selectedPlayerId !== previous.selectedPlayerId) ||
        (state.selectedFactionId !== null &&
          state.selectedFactionId !== previous.selectedFactionId) ||
        (state.selectedGameFactionId !== null &&
          state.selectedGameFactionId !== previous.selectedGameFactionId);
      if (!opened || applying) return;
      applying = true;
      try {
        if (draftInProgress()) {
          closeMultiplayerSheets();
          notifyDraftInProgress();
          return;
        }
        const markers = useMarkersStore.getState();
        if (markers.sheet.kind === 'view') markers.closeSheet();
        if (markers.mode === 'add') markers.setMode('pan');
        useGameLocationsStore.getState().select(null);
      } finally {
        applying = false;
      }
    });

    return () => {
      releaseGuard();
      unsubscribeLocations();
      unsubscribeMarkers();
      unsubscribeMultiplayer();
    };
  }, []);
}

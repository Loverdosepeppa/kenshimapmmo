import { useEffect } from 'react';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useGameLocationsStore } from '../state/gameLocationsStore';

export function useCloseOnMapClick(): void {
  useEffect(
    () =>
      viewportBridge.onMapClick(() => {
        const { selectedId, select } = useGameLocationsStore.getState();
        if (selectedId !== null) select(null);
      }),
    [],
  );
}

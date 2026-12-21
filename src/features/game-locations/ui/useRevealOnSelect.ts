import { useEffect } from 'react';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { getGameLocation } from '@/data/game/loadLocations';
import { useGameLocationsStore } from '../state/gameLocationsStore';

let revealSuppressed = false;

export function openWithoutReveal(open: () => void): void {
  revealSuppressed = true;
  try {
    open();
  } finally {
    revealSuppressed = false;
  }
}

export function useRevealOnSelect(): void {
  useEffect(
    () =>
      useGameLocationsStore.subscribe((state, previous) => {
        if (state.selectedId === null || state.selectedId === previous.selectedId) return;
        if (revealSuppressed) return;
        const location = getGameLocation(state.selectedId);
        if (location) viewportBridge.reveal(location.position, { right: SHEET_WIDTH_PX });
      }),
    [],
  );
}

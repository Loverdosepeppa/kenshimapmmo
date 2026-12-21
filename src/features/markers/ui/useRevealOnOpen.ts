import { useEffect } from 'react';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useMarkersStore } from '../state/markersStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';

let revealSuppressed = false;

export function openWithoutReveal(open: () => void): void {
  revealSuppressed = true;
  try {
    open();
  } finally {
    revealSuppressed = false;
  }
}

export function useRevealOnOpen(): void {
  useEffect(() => {
    let shownId: string | null = null;
    let creating = false;
    return useMarkersStore.subscribe((state) => {
      const { sheet, markers } = state;
      const opensCreate = sheet.kind === 'create' && !creating;
      creating = sheet.kind === 'create';
      if (opensCreate && !revealSuppressed) {
        viewportBridge.reveal(sheet.draft.position, { right: SHEET_WIDTH_PX });
      }
      const id = sheet.kind === 'view' || sheet.kind === 'edit' ? sheet.id : null;
      if (id === shownId) return;
      shownId = id;
      if (revealSuppressed) return;
      const marker = id === null ? undefined : markers[id];
      if (marker) viewportBridge.reveal(marker.position, { right: SHEET_WIDTH_PX });
    });
  }, []);
}

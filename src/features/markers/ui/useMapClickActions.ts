import { useEffect } from 'react';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useMarkersStore } from '../state/markersStore';

export function useMapClickActions(): void {
  useEffect(
    () =>
      viewportBridge.onMapClick((point) => {
        const { mode, sheet, startCreate, movePreview, closeSheet } = useMarkersStore.getState();
        if (sheet.kind === 'edit') return;
        if (mode === 'add') {
          if (sheet.kind === 'create') movePreview(point);
          else startCreate(point);
        } else if (sheet.kind === 'view') {
          closeSheet();
        }
      }),
    [],
  );
}

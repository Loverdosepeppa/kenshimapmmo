import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useMarkersStore } from '../state/markersStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import { refuseWhileDrafting } from './draftGuard';
import { rememberMarkerOrigin } from './focusReturn';
import { openWithoutReveal } from './useRevealOnOpen';

export function openAndCenterMarker(id: string): void {
  const store = useMarkersStore.getState();
  const marker = store.markers[id];
  if (!marker || refuseWhileDrafting()) return;
  viewportBridge.centerOn(marker.position, undefined, { right: SHEET_WIDTH_PX });
  openWithoutReveal(() => store.openMarker(id));
  rememberMarkerOrigin(id, 'list');
}

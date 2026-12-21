import { getGameLocation } from '@/data/game/loadLocations';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useGameLocationsStore } from '../state/gameLocationsStore';
import { rememberLocationOrigin } from './focusLocation';
import { openWithoutReveal } from './useRevealOnSelect';

export function openAndCenterLocation(id: string): void {
  const location = getGameLocation(id);
  if (!location) return;
  let opened = false;
  openWithoutReveal(() => {
    opened = useGameLocationsStore.getState().select(id);
  });
  if (!opened) return;
  viewportBridge.centerOn(location.position, undefined, { right: SHEET_WIDTH_PX });
  rememberLocationOrigin(id, 'list');
}

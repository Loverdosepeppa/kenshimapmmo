import type { SyntheticEvent } from 'react';
import { useRouteSelectionStore } from '@/lib/routeSelectionStore';

export function wantsRouteToggle(event: SyntheticEvent<Element>): boolean {
  const native = event.nativeEvent;
  const modified =
    (native instanceof MouseEvent || native instanceof KeyboardEvent) &&
    (native.ctrlKey || native.metaKey);
  return modified || useRouteSelectionStore.getState().modeActive;
}

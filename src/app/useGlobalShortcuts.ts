import { useEffect } from 'react';
import { useGameLocationsStore } from '@/features/game-locations/state/gameLocationsStore';
import { closeLocationAndRestoreFocus } from '@/features/game-locations/ui/focusLocation';
import { exportCurrentMarkers, hasExportableData } from '@/features/markers/data/exportMarkers';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { cancelDraft } from '@/features/markers/ui/cancelDraft';
import { closeFocusTarget, requestFocusReturn } from '@/features/markers/ui/focusReturn';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { useRouteSelectionStore } from '@/lib/routeSelectionStore';
import {
  blocksGlobalShortcut,
  isImeComposing,
  isInsideModalDialog,
  isInsideSheetOrControl,
  isTypingTarget,
} from '@/lib/shortcuts/guards';
import { matchesShortcut } from '@/lib/shortcuts/whitelist';
import { viewportBridge } from '@/map/viewport/viewportBridge';

export function useGlobalShortcuts(onToggleRegistry: () => void) {
  useEffect(() => {
    let slashHeld = false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isImeComposing(event)) return;
      if (slashHeld && event.repeat && event.key === '/') {
        event.preventDefault();
        return;
      }
      if (!event.repeat) slashHeld = false;
      if (event.defaultPrevented) return;
      if (isInsideModalDialog(event.target)) return;

      const markersState = useMarkersStore.getState();
      const locationState = useGameLocationsStore.getState();

      if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (isTypingTarget(event.target)) return;
        if (markersState.sheet.kind === 'create' || markersState.sheet.kind === 'edit') {
          cancelDraft();
          return;
        }
        if (markersState.sheet.kind === 'view') {
          requestFocusReturn(closeFocusTarget(markersState.sheet.id));
          markersState.closeSheet();
          return;
        }
        if (locationState.selectedId !== null) {
          closeLocationAndRestoreFocus(locationState.selectedId);
          return;
        }
        const multiplayerState = useMultiplayerStore.getState();
        if (multiplayerState.selectedPlayerId !== null) {
          multiplayerState.selectPlayer(null);
          return;
        }
        if (multiplayerState.selectedFactionId !== null) {
          multiplayerState.selectFaction(null);
          return;
        }
        if (multiplayerState.selectedGameFactionId !== null) {
          multiplayerState.selectGameFaction(null);
          return;
        }
        const routeState = useRouteSelectionStore.getState();
        if (routeState.points.length > 0 || routeState.modeActive) {
          routeState.resetSelection();
          return;
        }
        if (markersState.mode === 'add') {
          markersState.setMode('pan');
        }
        return;
      }

      if (isTypingTarget(event.target)) return;

      const { shortcuts, setSettingsOpen } = useSettingsStore.getState();
      if (!shortcuts.enabled) return;

      const deleteBinding = shortcuts.bindings.deleteMarker;
      if (
        deleteBinding &&
        matchesShortcut(event, deleteBinding) &&
        markersState.sheet.kind === 'view'
      ) {
        const isDeleteButton =
          event.target instanceof Element && Boolean(event.target.closest('[data-marker-delete]'));
        if (isDeleteButton || !isInsideSheetOrControl(event.target)) {
          event.preventDefault();
          markersState.requestDelete();
          return;
        }
      }

      if (blocksGlobalShortcut(event.target, event.key)) return;

      const { bindings } = shortcuts;

      if (bindings.toggleAddMode && matchesShortcut(event, bindings.toggleAddMode)) {
        if (event.repeat) return;
        if (markersState.sheet.kind === 'create' || markersState.sheet.kind === 'edit') return;
        event.preventDefault();
        markersState.toggleAddMode();
        return;
      }

      if (bindings.focusSearch && matchesShortcut(event, bindings.focusSearch)) {
        const search = [
          ...document.querySelectorAll<HTMLInputElement>('[data-registry-search]'),
        ].find((element) => !element.closest('[hidden]'));
        if (search) {
          event.preventDefault();
          if (event.key === '/') slashHeld = true;
          focusProgrammatically(search);
          search.select();
        }
        return;
      }

      if (bindings.openSettings && matchesShortcut(event, bindings.openSettings)) {
        if (event.repeat) return;
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }

      if (bindings.toggleRegistry && matchesShortcut(event, bindings.toggleRegistry)) {
        if (event.repeat) return;
        event.preventDefault();
        onToggleRegistry();
        return;
      }

      if (bindings.recenterMap && matchesShortcut(event, bindings.recenterMap)) {
        if (event.repeat) return;
        event.preventDefault();
        viewportBridge.fit();
        return;
      }

      if (bindings.exportMarkers && matchesShortcut(event, bindings.exportMarkers)) {
        if (event.repeat) return;
        if (!hasExportableData()) return;
        event.preventDefault();
        void exportCurrentMarkers();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === '/') slashHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onToggleRegistry]);
}

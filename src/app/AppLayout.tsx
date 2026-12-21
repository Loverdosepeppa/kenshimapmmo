import { useCallback, useState, type CSSProperties } from 'react';
import { useGameLocationsStore } from '@/features/game-locations/state/gameLocationsStore';
import { LocationSheet } from '@/features/game-locations/ui/LocationSheet';
import { useCloseOnMapClick } from '@/features/game-locations/ui/useCloseOnMapClick';
import { useRevealOnSelect } from '@/features/game-locations/ui/useRevealOnSelect';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { MarkerSheet } from '@/features/markers/ui/MarkerSheet';
import { SyncConflictDialog } from '@/features/markers/ui/SyncConflictDialog';
import { useMapClickActions } from '@/features/markers/ui/useMapClickActions';
import { useRevealOnOpen } from '@/features/markers/ui/useRevealOnOpen';
import { HelpDialog } from '@/features/help/HelpDialog';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { FactionSheet } from '@/features/multiplayer/ui/FactionSheet';
import { LocalBackupsDialog } from '@/features/multiplayer/ui/LocalBackupsDialog';
import { PlayerSheet } from '@/features/multiplayer/ui/PlayerSheet';
import { RegistryPanel } from '@/features/registry-panel/RegistryPanel';
import { SettingsDialog } from '@/features/settings/ui/SettingsDialog';
import { StatusBar } from '@/features/status-bar/StatusBar';
import { Toolbar } from '@/features/toolbar/Toolbar';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import { MapViewport } from '@/map/viewport/MapViewport';
import { useGlobalShortcuts } from './useGlobalShortcuts';
import { useSheetCoordination } from './useSheetCoordination';

export function AppLayout() {
  const [registryOpen, setRegistryOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const toggleRegistry = useCallback(() => setRegistryOpen((open) => !open), []);

  useGlobalShortcuts(toggleRegistry);
  useMapClickActions();
  useRevealOnOpen();
  useSheetCoordination();
  useRevealOnSelect();
  useCloseOnMapClick();

  const adding = useMarkersStore((s) => s.mode === 'add');
  const markerSheetOpen = useMarkersStore((s) => s.sheet.kind !== 'closed');
  const locationSheetOpen = useGameLocationsStore((s) => s.selectedId !== null);
  const playerSheetOpen = useMultiplayerStore((s) => s.selectedPlayerId !== null);
  const factionSheetOpen = useMultiplayerStore((s) => s.selectedFactionId !== null);
  const routeModeActive = useRouteSelectionStore((s) => s.modeActive);
  const routeCount = useRouteSelectionStore((s) => s.points.length);
  const resetSelection = useRouteSelectionStore((s) => s.resetSelection);
  const { t } = useI18n();
  const sheetOpen = markerSheetOpen || locationSheetOpen || playerSheetOpen || factionSheetOpen;

  return (
    <div
      className="grid h-screen grid-rows-[minmax(0,1fr)_28px] overflow-hidden"
      style={{
        gridTemplateColumns: registryOpen
          ? 'var(--panel-width, 288px) minmax(0, 1fr)'
          : 'minmax(0, 1fr)',
      }}
    >
      {registryOpen && <RegistryPanel />}
      <div className="grid min-h-0 min-w-0 grid-rows-[44px_minmax(0,1fr)]">
        <Toolbar registryOpen={registryOpen} onToggleRegistry={toggleRegistry} />
        <div
          data-map-mode={adding ? 'add' : 'pan'}
          className="relative min-h-0 min-w-0"
          style={
            {
              '--sheet-width': `${SHEET_WIDTH_PX}px`,
              ...(sheetOpen ? { '--sheet-inset': `${SHEET_WIDTH_PX}px` } : {}),
            } as CSSProperties
          }
        >
          <MapViewport crosshair={adding} sheetInset={sheetOpen ? SHEET_WIDTH_PX : 0} />
          {(routeModeActive || routeCount > 0) && (
            <div
              data-slot="route-banner"
              role="status"
              className="absolute top-2 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 rounded-lg border border-rule bg-ink-raised py-1 pr-1 pl-3 text-sm text-sand"
            >
              <span className="truncate">
                {routeCount > 0
                  ? t('route.selectedCount', { count: routeCount })
                  : t('route.modeActive')}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  resetSelection();
                  useMultiplayerStore.getState().clearHighlight();
                }}
              >
                {t('route.clear')}
              </Button>
            </div>
          )}
          <MarkerSheet />
          <LocationSheet />
          <PlayerSheet />
          <FactionSheet />
        </div>
      </div>
      <StatusBar />
      <SyncConflictDialog />
      <SettingsDialog />
      <HelpDialog />
      <LocalBackupsDialog />
    </div>
  );
}

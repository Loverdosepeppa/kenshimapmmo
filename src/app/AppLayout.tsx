import {
  lazy,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import { useGameLocationsStore } from '@/features/game-locations/state/gameLocationsStore';
import { LocationSheet } from '@/features/game-locations/ui/LocationSheet';
import { useCloseOnMapClick } from '@/features/game-locations/ui/useCloseOnMapClick';
import { useRevealOnSelect } from '@/features/game-locations/ui/useRevealOnSelect';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { MarkerSheet } from '@/features/markers/ui/MarkerSheet';
import { SyncConflictDialog } from '@/features/markers/ui/SyncConflictDialog';
import { useMapClickActions } from '@/features/markers/ui/useMapClickActions';
import { useRevealOnOpen } from '@/features/markers/ui/useRevealOnOpen';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { FactionSheet } from '@/features/multiplayer/ui/FactionSheet';
import { GameFactionSheet } from '@/features/multiplayer/ui/GameFactionSheet';
import { PlayerSheet } from '@/features/multiplayer/ui/PlayerSheet';
import { RegistryPanel } from '@/features/registry-panel/RegistryPanel';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { StatusBar } from '@/features/status-bar/StatusBar';
import { Toolbar } from '@/features/toolbar/Toolbar';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import { useOpenedOnce } from '@/lib/useOpenedOnce';
import { MapViewport } from '@/map/viewport/MapViewport';
import { useGlobalShortcuts } from './useGlobalShortcuts';
import { useSheetCoordination } from './useSheetCoordination';

// Dialogues secondaires chargés à la première ouverture (modules à part, `import()`).
const SettingsDialog = lazy(() =>
  import('@/features/settings/ui/SettingsDialog').then((m) => ({ default: m.SettingsDialog })),
);
const HelpDialog = lazy(() =>
  import('@/features/help/HelpDialog').then((m) => ({ default: m.HelpDialog })),
);
const LocalBackupsDialog = lazy(() =>
  import('@/features/multiplayer/ui/LocalBackupsDialog').then((m) => ({
    default: m.LocalBackupsDialog,
  })),
);

function SecondaryDialogs() {
  const settings = useOpenedOnce(useSettingsStore((s) => s.settingsOpen));
  const help = useOpenedOnce(useSettingsStore((s) => s.helpOpen));
  const backups = useOpenedOnce(useMultiplayerStore((s) => s.backupsOpen));
  // Une frontière par dialogue : le chargement de l'un ne masque jamais un autre déjà affiché.
  return (
    <>
      {settings && (
        <Suspense fallback={null}>
          <SettingsDialog />
        </Suspense>
      )}
      {help && (
        <Suspense fallback={null}>
          <HelpDialog />
        </Suspense>
      )}
      {backups && (
        <Suspense fallback={null}>
          <LocalBackupsDialog />
        </Suspense>
      )}
    </>
  );
}

const MAP_MAIN_ID = 'map-main';
const NARROW_QUERY = '(max-width: 767.98px)';

function subscribeNarrow(onChange: () => void): () => void {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

// Sous 768 px, le registre devient un tiroir superposé à la carte au lieu de la réduire.
function useNarrowViewport(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}

function skipToMap(event: MouseEvent<HTMLAnchorElement>) {
  const main = document.getElementById(MAP_MAIN_ID);
  if (!main) return;
  event.preventDefault();
  const map = main.querySelector<HTMLElement>('[role="application"]');
  (map ?? main).focus();
}

export function AppLayout() {
  const [registryOpen, setRegistryOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const narrow = useNarrowViewport();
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
  const gameFactionSheetOpen = useMultiplayerStore((s) => s.selectedGameFactionId !== null);
  const routeModeActive = useRouteSelectionStore((s) => s.modeActive);
  const routeCount = useRouteSelectionStore((s) => s.points.length);
  const resetSelection = useRouteSelectionStore((s) => s.resetSelection);
  const { t } = useI18n();
  const sheetOpen =
    markerSheetOpen ||
    locationSheetOpen ||
    playerSheetOpen ||
    factionSheetOpen ||
    gameFactionSheetOpen;

  // Sur petit écran, une fiche qui s'ouvre referme le tiroir du registre qui la masquerait.
  const [previousSheetOpen, setPreviousSheetOpen] = useState(sheetOpen);
  if (sheetOpen !== previousSheetOpen) {
    setPreviousSheetOpen(sheetOpen);
    if (sheetOpen && narrow) setRegistryOpen(false);
  }

  const sideBySide = registryOpen && !narrow;
  const drawerOpen = registryOpen && narrow;

  return (
    <div
      className="grid h-screen grid-rows-[minmax(0,1fr)_28px] overflow-hidden"
      style={{
        gridTemplateColumns: sideBySide
          ? 'var(--panel-width, 288px) minmax(0, 1fr)'
          : 'minmax(0, 1fr)',
      }}
    >
      <a
        href={`#${MAP_MAIN_ID}`}
        onClick={skipToMap}
        className="fixed top-2 left-2 z-[60] -translate-y-[calc(100%+1rem)] rounded-lg border border-rust bg-ink-raised px-3 py-2 text-sm text-sand outline-none focus:translate-y-0 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('app.skipToMap')}
      </a>
      {sideBySide && <RegistryPanel />}
      <div className="grid min-h-0 min-w-0 grid-rows-[44px_minmax(0,1fr)]">
        <header className="relative min-w-0">
          {!registryOpen && <h1 className="sr-only">{t('app.title')}</h1>}
          <Toolbar registryOpen={registryOpen} onToggleRegistry={toggleRegistry} />
        </header>
        {drawerOpen && (
          <>
            <div
              aria-hidden="true"
              data-slot="registry-backdrop"
              className="fixed inset-x-0 top-11 bottom-7 z-30 bg-ink/60"
              onClick={() => setRegistryOpen(false)}
            />
            <div
              data-slot="registry-drawer"
              className="fixed top-11 bottom-7 left-0 z-40 flex w-[min(var(--panel-width,288px),calc(100vw-48px))]"
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                event.preventDefault();
                setRegistryOpen(false);
                document
                  .querySelector<HTMLElement>('[role="toolbar"] button[aria-expanded]')
                  ?.focus();
              }}
            >
              <RegistryPanel className="min-w-0 flex-1" />
            </div>
          </>
        )}
        <main
          id={MAP_MAIN_ID}
          tabIndex={-1}
          data-map-mode={adding ? 'add' : 'pan'}
          className="relative min-h-0 min-w-0 outline-none"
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
          <GameFactionSheet />
        </main>
      </div>
      <StatusBar />
      <SyncConflictDialog />
      <SecondaryDialogs />
    </div>
  );
}

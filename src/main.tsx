import '@/lib/zodConfig';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import App from '@/app/App';
import { createLocalBackupAdapter } from '@/app/localBackupAdapter';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  registerLocalBackupAdapter,
  startMultiplayerPersistence,
} from '@/features/multiplayer/data/multiplayerPersistence';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { USER_DB_NAME, openUserMarkersDb } from '@/features/markers/data/db';
import { startAnnotationsPersistence } from '@/features/user-annotations/data/annotationsPersistence';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { registerExportExtras } from '@/lib/exportExtras';
import { createCustomCategoriesRepository } from '@/features/markers/data/customCategoriesRepository';
import { createCustomFiltersRepository } from '@/features/markers/data/customFiltersRepository';
import { createMarkersRepository } from '@/features/markers/data/markersRepository';
import {
  createIdbSyncWriter,
  reportPersistenceUnavailable,
  startPersistence,
} from '@/features/markers/data/persistence';
import { openTabChannel } from '@/features/markers/data/tabSync';
import { startLocationFiltersPersistence } from '@/features/game-locations/state/sessionFilters';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { startDraftUnloadGuard } from '@/features/markers/ui/draftUnloadGuard';
import { startMarkerFiltersPersistence } from '@/features/markers/state/sessionFilters';
import { setPreferenceWriteFailureHandler } from '@/features/settings/model/settings';
import {
  setResourceLoadFailureHandler,
  startPreferencesSync,
  useSettingsStore,
} from '@/features/settings/state/settingsStore';
import { ensureOfficialNomenclatureLoaded } from '@/data/game/nomenclature';
import { ensureLocaleLoaded, tCurrent } from '@/i18n';
import { useSharedCustomFilters } from '@/lib/customFiltersBridge';
import { logDevError } from '@/lib/devLog';
import { showNotice } from '@/lib/transientNotice';

setPreferenceWriteFailureHandler(() => showNotice(tCurrent('settings.storageFailed')));
setResourceLoadFailureHandler(() => showNotice(tCurrent('settings.loadFailed')));
startPreferencesSync();
startMarkerFiltersPersistence();
useSharedCustomFilters.getState().setFilters(useMarkersStore.getState().customFilters);
useSharedCustomFilters
  .getState()
  .registerAdd((name) => useMarkersStore.getState().addCustomFilter(name));
useMarkersStore.subscribe((state, prev) => {
  if (state.customFilters !== prev.customFilters) {
    useSharedCustomFilters.getState().setFilters(state.customFilters);
  }
});
registerExportExtras(() => {
  const { customStatuses, annotations } = useAnnotationsStore.getState();
  const { players, factions, customRaces, diplomacyRelations } = useMultiplayerStore.getState();
  return {
    customStatuses: [...customStatuses],
    locationAnnotations: Object.values(annotations),
    players: Object.values(players),
    factions: Object.values(factions),
    customRaces: Object.values(customRaces),
    diplomacyRelations: Object.values(diplomacyRelations),
  };
});
registerLocalBackupAdapter(createLocalBackupAdapter());
startLocationFiltersPersistence();

// Langue et noms traduits chargés avant le premier rendu : aucun texte ne change de langue à l'écran.
// En cas d'échec, le rendu se fait quand même (catalogue français embarqué, noms anglais).
async function loadInitialResources(): Promise<void> {
  const { locale, nomenclature } = useSettingsStore.getState();
  await Promise.all([
    ensureLocaleLoaded(locale).catch((error: unknown) => {
      logDevError('chargement de la langue initiale', error);
    }),
    nomenclature === 'official'
      ? ensureOfficialNomenclatureLoaded().catch((error: unknown) => {
          logDevError('chargement des noms traduits', error);
        })
      : null,
  ]);
}

await loadInitialResources();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

startDraftUnloadGuard();

try {
  const db = openUserMarkersDb();
  const secondaryChannel = openTabChannel(`${USER_DB_NAME}:sync`);
  startAnnotationsPersistence(db, { channel: secondaryChannel });
  startMultiplayerPersistence(db, { channel: secondaryChannel });
  void startPersistence(createMarkersRepository(db), {
    syncWriter: createIdbSyncWriter(db),
    channel: openTabChannel(`${USER_DB_NAME}:sync`),
    customFilters: createCustomFiltersRepository(db),
    customCategories: createCustomCategoriesRepository(db),
  });
} catch (error) {
  logDevError('ouverture de la base locale', error);
  reportPersistenceUnavailable();
}

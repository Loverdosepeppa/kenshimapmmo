import '@/lib/zodConfig';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import App from '@/app/App';
import { USER_DB_NAME, openUserMarkersDb } from '@/features/markers/data/db';
import { createCustomFiltersRepository } from '@/features/markers/data/customFiltersRepository';
import { createMarkersRepository } from '@/features/markers/data/markersRepository';
import {
  createIdbSyncWriter,
  reportPersistenceUnavailable,
  startPersistence,
} from '@/features/markers/data/persistence';
import { openTabChannel } from '@/features/markers/data/tabSync';
import { startLocationFiltersPersistence } from '@/features/game-locations/state/sessionFilters';
import { startMarkerFiltersPersistence } from '@/features/markers/state/sessionFilters';

startMarkerFiltersPersistence();
startLocationFiltersPersistence();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

try {
  const db = openUserMarkersDb();
  void startPersistence(createMarkersRepository(db), {
    syncWriter: createIdbSyncWriter(db),
    channel: openTabChannel(`${USER_DB_NAME}:sync`),
    customFilters: createCustomFiltersRepository(db),
  });
} catch {
  reportPersistenceUnavailable();
}

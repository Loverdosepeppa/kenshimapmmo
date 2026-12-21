import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalBackupAdapter } from '@/app/localBackupAdapter';
import {
  createLocalBackup,
  evictionNotice,
  registerLocalBackupAdapter,
} from '@/features/multiplayer/data/multiplayerPersistence';
import { MAX_BACKUPS } from '@/features/multiplayer/model/multiplayer';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { createMarker, draftAt } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { applyImportMerge, applyImportReplace, type ValidImport } from './applyImport';
import { buildExport } from './exportMarkers';
import { analyzeImport } from './importMarkers';

const NOW = new Date('2026-06-01T00:00:00.000Z');

function analysis(customFilters: string[]): ValidImport {
  const marker = createMarker({ ...draftAt({ u: 0.3, v: 0.3 }), name: 'Importé' }, NOW, 'm-new');
  const result = analyzeImport(JSON.stringify(buildExport([marker], NOW, customFilters)), {});
  if (!result.ok) throw new Error('analyse refusée');
  return result;
}

beforeEach(() => {
  const existing = createMarker({ ...draftAt({ u: 0.1, v: 0.1 }), name: 'Ancien' }, NOW, 'm-old');
  useMarkersStore.setState({ markers: { [existing.id]: existing }, customFilters: ['Ancien'] });
  useAnnotationsStore.setState({ customStatuses: [], annotations: {} });
  useMultiplayerStore.setState({ players: {}, factions: {}, backups: [] });
  registerLocalBackupAdapter(createLocalBackupAdapter());
});

afterEach(() => {
  registerLocalBackupAdapter(null);
});

describe('import « Remplacer »', () => {
  it('remplace les filtres personnalisés au lieu de les fusionner', async () => {
    const outcome = await applyImportReplace(analysis(['Fer']), { backupName: 'Auto', now: NOW });
    expect(outcome.ok).toBe(true);
    expect(useMarkersStore.getState().customFilters).toEqual(['Fer']);
    expect(Object.keys(useMarkersStore.getState().markers)).toEqual(['m-new']);
  });

  it('crée d’abord une sauvegarde automatique marquée comme telle', async () => {
    await applyImportReplace(analysis(['Fer']), { backupName: 'Auto', now: NOW });
    const [backup] = useMultiplayerStore.getState().backups;
    expect(backup?.automatic).toBe(true);
    expect(backup?.summary.markers).toBe(1);
  });

  it('ne remplace rien et signale l’échec si la sauvegarde automatique échoue', async () => {
    registerLocalBackupAdapter(null);
    const outcome = await applyImportReplace(analysis(['Fer']), { backupName: 'Auto' });
    expect(outcome).toEqual({ ok: false, backupFailed: true });
    expect(useMarkersStore.getState().customFilters).toEqual(['Ancien']);
    expect(Object.keys(useMarkersStore.getState().markers)).toEqual(['m-old']);

    registerLocalBackupAdapter({
      capture: () => Promise.reject(new Error('capture impossible')),
      restore: () => undefined,
    });
    expect((await applyImportReplace(analysis([]), { backupName: 'Auto' })).ok).toBe(false);
  });

  it('remplace sans sauvegarde après confirmation explicite', async () => {
    registerLocalBackupAdapter(null);
    const outcome = await applyImportReplace(analysis(['Fer']), {
      backupName: 'Auto',
      withoutBackup: true,
    });
    expect(outcome.ok).toBe(true);
    expect(useMarkersStore.getState().customFilters).toEqual(['Fer']);
  });

  it('signale la sauvegarde évincée quand la limite est atteinte', async () => {
    for (let i = 0; i < MAX_BACKUPS; i += 1) {
      await createLocalBackup(`Manuelle ${i}`, new Date(Date.UTC(2026, 0, i + 1)));
    }
    const outcome = await applyImportReplace(analysis([]), { backupName: 'Auto', now: NOW });
    if (!outcome.ok) throw new Error('remplacement refusé');
    expect(outcome.evicted.map((b) => b.name)).toEqual(['Manuelle 0']);
    expect(evictionNotice(outcome.evicted)).toContain('Manuelle 0');
    expect(evictionNotice([])).toBeNull();
  });
});

describe('import « Fusionner »', () => {
  it('fusionne marqueurs et filtres', () => {
    expect(applyImportMerge(analysis(['Fer']))).toBe(1);
    expect(useMarkersStore.getState().customFilters).toEqual(['Ancien', 'Fer']);
    expect(Object.keys(useMarkersStore.getState().markers).sort()).toEqual(['m-new', 'm-old']);
  });
});

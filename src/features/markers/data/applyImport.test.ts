import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalBackupAdapter } from '@/app/localBackupAdapter';
import {
  createLocalBackup,
  evictionNotice,
  registerLocalBackupAdapter,
  restoreLocalBackup,
} from '@/features/multiplayer/data/multiplayerPersistence';
import {
  createCustomRace,
  createDiplomacyRelation,
  MAX_BACKUPS,
} from '@/features/multiplayer/model/multiplayer';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { createMarker, draftAt } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import { applyImportMerge, applyImportReplace, type ValidImport } from './applyImport';
import { buildExport } from './exportMarkers';
import { analyzeImport } from './importMarkers';

const NOW = new Date('2026-06-01T00:00:00.000Z');
const RACE = createCustomRace({ name: 'Cyborg', color: '#abcdef' }, NOW, 'cyborg');
const RELATION = createDiplomacyRelation('f1', 'f2', 'war', NOW);

function analysis(
  customFilters: string[],
  customCategories: string[] = [],
  extras?: Parameters<typeof buildExport>[3],
): ValidImport {
  const marker = createMarker({ ...draftAt({ u: 0.3, v: 0.3 }), name: 'Importé' }, NOW, 'm-new');
  const file = buildExport([marker], NOW, customFilters, extras, customCategories);
  const result = analyzeImport(JSON.stringify(file), {});
  if (!result.ok) throw new Error('analyse refusée');
  return result;
}

const diplomacyImport = () =>
  analysis([], [], {
    customStatuses: [],
    locationAnnotations: [],
    players: [],
    factions: [],
    customRaces: [RACE],
    diplomacyRelations: [RELATION],
  });

function seedExistingDiplomacy() {
  const store = useMultiplayerStore.getState();
  const older = new Date('2026-05-01T00:00:00.000Z');
  const localRace = store.upsertCustomRace({ id: 'local', name: 'Race locale' }, NOW);
  const localRelation = store.setDiplomacyRelation('f2', 'f1', 'ally', NOW);
  store.upsertCustomRace({ id: RACE.id, name: 'Ancien nom' }, older);
  store.setDiplomacyRelation(RELATION.fromFactionId, RELATION.toFactionId, 'peace', older);
  return { localRace, localRelation };
}

beforeEach(() => {
  const existing = createMarker({ ...draftAt({ u: 0.1, v: 0.1 }), name: 'Ancien' }, NOW, 'm-old');
  useMarkersStore.setState({
    markers: { [existing.id]: existing },
    customFilters: ['Ancien'],
    customCategories: ['Repaire'],
  });
  useAnnotationsStore.setState({ customStatuses: [], annotations: {} });
  useMultiplayerStore.setState(useMultiplayerStore.getInitialState());
  registerLocalBackupAdapter(createLocalBackupAdapter());
});

afterEach(() => {
  registerLocalBackupAdapter(null);
});

describe('import « Remplacer »', () => {
  it('remplace les races et les relations locales par les données du fichier v7', async () => {
    seedExistingDiplomacy();
    const outcome = await applyImportReplace(diplomacyImport(), { backupName: 'Auto', now: NOW });
    expect(outcome.ok).toBe(true);
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: { [RACE.id]: RACE },
      diplomacyRelations: { [RELATION.id]: RELATION },
    });
    expect(Object.keys(useMultiplayerStore.getState().customRaces)).toEqual([RACE.id]);
    expect(Object.keys(useMultiplayerStore.getState().diplomacyRelations)).toEqual([RELATION.id]);
  });

  it('remplace les filtres personnalisés au lieu de les fusionner', async () => {
    const outcome = await applyImportReplace(analysis(['Fer']), { backupName: 'Auto', now: NOW });
    expect(outcome.ok).toBe(true);
    expect(useMarkersStore.getState().customFilters).toEqual(['Fer']);
    expect(Object.keys(useMarkersStore.getState().markers)).toEqual(['m-new']);
  });

  it('remplace les catégories personnalisées', async () => {
    await applyImportReplace(analysis([], ['Mine']), { backupName: 'Auto', now: NOW });
    expect(useMarkersStore.getState().customCategories).toEqual(['Mine']);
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
  it('conserve les entrées locales distinctes et remplace les versions plus anciennes', () => {
    const { localRace, localRelation } = seedExistingDiplomacy();
    applyImportMerge(diplomacyImport());
    const { customRaces, diplomacyRelations } = useMultiplayerStore.getState();
    expect(customRaces).toEqual({ local: localRace, [RACE.id]: RACE });
    expect(diplomacyRelations).toEqual({ 'f2->f1': localRelation, [RELATION.id]: RELATION });
  });

  it('fusionne marqueurs et filtres', () => {
    expect(applyImportMerge(analysis(['Fer']))).toBe(1);
    expect(useMarkersStore.getState().customFilters).toEqual(['Ancien', 'Fer']);
    expect(Object.keys(useMarkersStore.getState().markers).sort()).toEqual(['m-new', 'm-old']);
  });

  it('fusionne les catégories personnalisées', () => {
    applyImportMerge(analysis([], ['Mine', 'repaire']));
    expect(useMarkersStore.getState().customCategories).toEqual(['Mine', 'Repaire']);
  });
});

describe('sauvegarde locale', () => {
  it('capture et restaure explicitement les races, leurs références et la diplomatie', async () => {
    applyImportMerge(diplomacyImport());
    const store = useMultiplayerStore.getState();
    const faction = store.upsertFaction(
      { id: 'f1', name: 'Garde', hostileRaceIds: [RACE.id] },
      NOW,
    );
    const player = store.upsertPlayer(
      { id: 'p1', name: 'Alice', factionId: 'f1', raceId: RACE.id },
      NOW,
    );
    const created = await createLocalBackup('Manuelle', NOW);
    if (!created) throw new Error('sauvegarde refusée');
    expect(created.backup.summary).toMatchObject({ customRaces: 1, diplomacyRelations: 1 });
    store.deleteCustomRace(RACE.id, NOW);
    store.deleteFaction('f1', NOW);

    expect(await restoreLocalBackup(created.backup.id)).toBe(true);
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: { [RACE.id]: RACE },
      diplomacyRelations: { [RELATION.id]: RELATION },
      players: { p1: player },
      factions: { f1: faction },
    });
  });

  it('restaure les races et les relations sauvegardées avant un remplacement', async () => {
    const store = useMultiplayerStore.getState();
    store.upsertCustomRace({ id: 'cyborg', name: 'Cyborg' }, NOW);
    store.setDiplomacyRelation('f1', 'f2', 'war', NOW);

    await applyImportReplace(analysis([]), { backupName: 'Auto', now: NOW });
    const [backup] = useMultiplayerStore.getState().backups;
    expect(backup?.summary).toMatchObject({ customRaces: 1, diplomacyRelations: 1 });
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: {},
      diplomacyRelations: {},
    });

    expect(await restoreLocalBackup(backup!.id)).toBe(true);
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: { cyborg: { name: 'Cyborg' } },
      diplomacyRelations: { 'f1->f2': { stance: 'war' } },
    });
  });

  it('capture puis restaure les catégories personnalisées, y compris celles des marqueurs', async () => {
    const created = await createLocalBackup('Manuelle', NOW);
    if (!created) throw new Error('sauvegarde refusée');
    const custom = createMarker(
      { ...draftAt({ u: 0.2, v: 0.2 }), name: 'Mine', category: 'Mine de fer' },
      NOW,
      'm-mine',
    );
    useMarkersStore.setState({ markers: { [custom.id]: custom }, customCategories: [] });
    expect(await restoreLocalBackup(created.backup.id)).toBe(true);
    expect(useMarkersStore.getState().customCategories).toEqual(['Repaire']);

    useMarkersStore.setState({ markers: { [custom.id]: custom }, customCategories: [] });
    const second = await createLocalBackup('Seconde', NOW);
    if (!second) throw new Error('sauvegarde refusée');
    useMarkersStore.setState({ markers: {}, customCategories: ['Autre'] });
    expect(await restoreLocalBackup(second.backup.id)).toBe(true);
    expect(useMarkersStore.getState().customCategories).toEqual(['Mine de fer']);
  });
});

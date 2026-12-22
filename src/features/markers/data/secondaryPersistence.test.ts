import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startMultiplayerPersistence } from '@/features/multiplayer/data/multiplayerPersistence';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { startAnnotationsPersistence } from '@/features/user-annotations/data/annotationsPersistence';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { translateText } from '@/i18n';
import { useMarkersStore } from '../state/markersStore';
import {
  createCustomCategoriesRepository,
  startCustomCategoriesSync,
} from './customCategoriesRepository';
import { createCustomFiltersRepository, startCustomFiltersSync } from './customFiltersRepository';
import { onDatabaseDeleted, openUserMarkersDb, type UserMarkersDb } from './db';
import { effectiveSaveStatus, useSaveStatusStore } from './saveStatus';
import type { SecondaryHandle } from './secondaryPersistence';
import type { TabChannel, TabTopic } from './tabSync';

const T0 = '2026-01-01T00:00:00.000Z';

function fakeChannel() {
  const listeners = new Map<TabTopic, Set<() => void>>();
  const notified: TabTopic[] = [];
  const channel: TabChannel = {
    notify(topic = 'markers') {
      notified.push(topic);
    },
    subscribe(listener, topic = 'markers') {
      const set = listeners.get(topic) ?? new Set();
      set.add(listener);
      listeners.set(topic, set);
      return () => set.delete(listener);
    },
    close() {},
  };
  const emit = (topic: TabTopic) => listeners.get(topic)?.forEach((listener) => listener());
  return { channel, notified, emit };
}

function annotation(locationId: string, status = 'visited') {
  return { locationId, status, tags: [], dimmed: false, updatedAt: T0 };
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

const secondaryErrors = () => useSaveStatusStore.getState().status.secondaryErrors;
const shownError = (
  store: 'annotations' | 'multiplayer' | 'customFilters' | 'customCategories',
) => {
  const error = secondaryErrors()?.[store];
  return error ? translateText('fr-FR', error) : '';
};

let db: UserMarkersDb;
let name: string;
const handles: SecondaryHandle[] = [];

function track(handle: SecondaryHandle): SecondaryHandle {
  handles.push(handle);
  return handle;
}

async function flushAll(): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    await Promise.all(handles.map((handle) => handle.flush()));
  }
}

beforeEach(() => {
  name = `test-secondary-${crypto.randomUUID()}`;
  db = openUserMarkersDb(name);
  useAnnotationsStore.setState({ customStatuses: [], annotations: {} });
  useMultiplayerStore.setState(useMultiplayerStore.getInitialState());
  useMarkersStore.setState({ customFilters: [], customCategories: [] });
  useSaveStatusStore.setState({ status: { state: 'idle', rejectedCount: 0 } });
});

afterEach(async () => {
  for (const handle of handles.splice(0)) handle.stop();
  vi.unstubAllGlobals();
  db.close();
  await deleteDatabase(name);
});

describe('persistance du suivi des lieux', () => {
  it('charge la base puis enregistre statuts et annotations en prévenant les autres onglets', async () => {
    await db.locationAnnotations.put(annotation('loc-a'));
    const { channel, notified } = fakeChannel();
    track(startAnnotationsPersistence(db, { channel }));
    await flushAll();
    expect(Object.keys(useAnnotationsStore.getState().annotations)).toEqual(['loc-a']);

    useAnnotationsStore.getState().addCustomStatus('Piégé');
    useAnnotationsStore.getState().setLocationStatus('loc-b', 'Piégé');
    await flushAll();

    expect((await db.customStatuses.toArray()).map((row) => row.name)).toEqual(['Piégé']);
    expect((await db.locationAnnotations.toArray()).map((row) => row.locationId).sort()).toEqual([
      'loc-a',
      'loc-b',
    ]);
    expect(notified).toContain('annotations');
    expect(secondaryErrors()).toBeUndefined();
  });

  it('signale un échec d’écriture puis réessaie à la modification suivante', async () => {
    track(startAnnotationsPersistence(db));
    await flushAll();
    vi.spyOn(db, 'transaction').mockImplementationOnce(() =>
      Dexie.Promise.reject(new Error('QuotaExceededError')),
    );

    useAnnotationsStore.getState().setLocationStatus('loc-a', 'visited');
    await flushAll();
    expect(shownError('annotations')).toContain('QuotaExceededError');
    expect(effectiveSaveStatus(useSaveStatusStore.getState().status).state).toBe('error');
    expect(await db.locationAnnotations.count()).toBe(0);

    useAnnotationsStore.getState().setLocationStatus('loc-b', 'visited');
    await flushAll();
    expect(secondaryErrors()).toBeUndefined();
    expect(await db.locationAnnotations.count()).toBe(2);
  });

  it('réessaie le chargement après un échec transitoire au lieu de bloquer l’enregistrement', async () => {
    await db.locationAnnotations.put(annotation('loc-a'));
    vi.spyOn(db.customStatuses, 'toArray').mockImplementationOnce(() =>
      Dexie.Promise.reject(new Error('base verrouillée')),
    );
    track(startAnnotationsPersistence(db));
    await flushAll();
    expect(shownError('annotations')).toContain('base verrouillée');
    expect(useAnnotationsStore.getState().annotations).toEqual({});

    useAnnotationsStore.getState().setLocationStatus('loc-b', 'visited');
    await flushAll();

    expect(secondaryErrors()).toBeUndefined();
    expect(Object.keys(useAnnotationsStore.getState().annotations).sort()).toEqual([
      'loc-a',
      'loc-b',
    ]);
    expect(await db.locationAnnotations.count()).toBe(2);
  });

  it('relit la base quand un autre onglet a écrit, sans perdre les changements locaux', async () => {
    const { channel, emit } = fakeChannel();
    track(startAnnotationsPersistence(db, { channel }));
    useAnnotationsStore.getState().setLocationStatus('loc-a', 'visited');
    await flushAll();

    await db.locationAnnotations.delete('loc-a');
    await db.locationAnnotations.put(annotation('loc-b', 'abandoned'));
    useAnnotationsStore.getState().setLocationStatus('loc-c', 'to_explore');
    emit('annotations');
    await flushAll();

    const { annotations } = useAnnotationsStore.getState();
    expect(Object.keys(annotations).sort()).toEqual(['loc-b', 'loc-c']);
    expect(annotations['loc-b']?.status).toBe('abandoned');
    expect((await db.locationAnnotations.toArray()).map((row) => row.locationId).sort()).toEqual([
      'loc-b',
      'loc-c',
    ]);
  });

  it('vide l’écriture en attente de façon synchrone à la fermeture de la page', async () => {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    track(startAnnotationsPersistence(db));
    await flushAll();
    vi.spyOn(db, 'transaction').mockImplementation(() => Dexie.Promise.reject(new Error('fermée')));

    useAnnotationsStore.getState().setLocationStatus('loc-a', 'visited');
    target.dispatchEvent(new Event('pagehide'));
    await flushAll();

    vi.mocked(db.transaction).mockRestore();
    const fresh = openUserMarkersDb(name);
    expect((await fresh.locationAnnotations.toArray()).map((row) => row.locationId)).toEqual([
      'loc-a',
    ]);
    fresh.close();
  });
});

describe('persistance des joueurs et des filtres personnalisés', () => {
  it('ouvre une base v5 en v6 sans perdre joueurs et factions puis relit les nouvelles tables', async () => {
    const legacy = new Dexie(name);
    legacy.version(5).stores({
      markers: 'id, updatedAt',
      customFilters: 'id, name',
      customStatuses: 'id, name',
      locationAnnotations: 'locationId, updatedAt',
      players: 'id, updatedAt',
      factions: 'id, updatedAt',
      backups: 'id, createdAt',
      customCategories: 'id, name',
    });
    await legacy.open();
    try {
      await legacy
        .table('players')
        .put({ id: 'p1', name: 'Alice', factionId: 'f1', createdAt: T0, updatedAt: T0 });
      await legacy.table('factions').put({ id: 'f1', name: 'Garde', createdAt: T0, updatedAt: T0 });
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(6);
    expect(await db.customRaces.count()).toBe(0);
    expect(await db.diplomacyRelations.count()).toBe(0);
    const handle = track(startMultiplayerPersistence(db));
    await flushAll();
    expect(useMultiplayerStore.getState()).toMatchObject({
      players: { p1: { name: 'Alice', factionId: 'f1', raceId: null } },
      factions: { f1: { name: 'Garde', hostileRaceIds: [] } },
    });

    const store = useMultiplayerStore.getState();
    const race = store.upsertCustomRace({ id: 'cyborg', name: 'Cyborg' });
    const relation = store.setDiplomacyRelation('f1', 'f2', 'peace');
    await flushAll();
    handles.splice(handles.indexOf(handle), 1);
    handle.stop();
    db.close();

    useMultiplayerStore.setState(useMultiplayerStore.getInitialState());
    db = openUserMarkersDb(name);
    track(startMultiplayerPersistence(db));
    await flushAll();
    expect(useMultiplayerStore.getState()).toMatchObject({
      players: { p1: { name: 'Alice' } },
      factions: { f1: { name: 'Garde' } },
      customRaces: { cyborg: race },
      diplomacyRelations: { 'f1->f2': relation },
    });
  });

  it('persiste les races et la diplomatie puis répercute une suppression distante', async () => {
    const { channel, emit, notified } = fakeChannel();
    track(startMultiplayerPersistence(db, { channel }));
    await flushAll();

    const store = useMultiplayerStore.getState();
    store.upsertCustomRace({ id: 'cyborg', name: 'Cyborg' });
    store.setDiplomacyRelation('f1', 'f2', 'war');
    await flushAll();
    expect(await db.customRaces.get('cyborg')).toMatchObject({ name: 'Cyborg' });
    expect(await db.diplomacyRelations.get('f1->f2')).toMatchObject({ stance: 'war' });
    expect(notified).toContain('multiplayer');

    await db.customRaces.delete('cyborg');
    await db.diplomacyRelations.delete('f1->f2');
    emit('multiplayer');
    await flushAll();
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: {},
      diplomacyRelations: {},
    });
  });

  it('enregistre joueurs et filtres, puis fusionne les filtres ajoutés par un autre onglet', async () => {
    const { channel, emit, notified } = fakeChannel();
    track(startMultiplayerPersistence(db, { channel }));
    track(startCustomFiltersSync(createCustomFiltersRepository(db), channel));
    await flushAll();

    const player = useMultiplayerStore.getState().upsertPlayer({ name: 'Alice' });
    useMarkersStore.getState().addCustomFilter('Fer');
    await flushAll();
    expect((await db.players.toArray()).map((row) => row.id)).toEqual([player!.id]);
    expect((await db.customFilters.toArray()).map((row) => row.name)).toEqual(['Fer']);
    expect(notified).toEqual(expect.arrayContaining(['multiplayer', 'customFilters']));

    await db.customFilters.put({ id: 'cuivre', name: 'Cuivre' });
    emit('customFilters');
    await flushAll();
    expect(useMarkersStore.getState().customFilters).toEqual(['Cuivre', 'Fer']);
  });
});

describe('persistance des catégories personnalisées', () => {
  it('charge, enregistre puis fusionne les catégories ajoutées par un autre onglet', async () => {
    await db.customCategories.put({ id: 'epave', name: 'Épave' });
    const { channel, emit, notified } = fakeChannel();
    track(startCustomCategoriesSync(createCustomCategoriesRepository(db), channel));
    await flushAll();
    expect(useMarkersStore.getState().customCategories).toEqual(['Épave']);

    useMarkersStore.getState().addCustomCategory('Mine');
    await flushAll();
    expect((await db.customCategories.toArray()).map((row) => row.name).sort()).toEqual([
      'Mine',
      'Épave',
    ]);
    expect(notified).toContain('customCategories');

    await db.customCategories.put({ id: 'camp', name: 'Camp' });
    await db.customCategories.delete('epave');
    emit('customCategories');
    await flushAll();
    expect(useMarkersStore.getState().customCategories).toEqual(['Camp', 'Mine']);
  });

  it('signale un échec d’écriture puis réessaie à la modification suivante', async () => {
    track(startCustomCategoriesSync(createCustomCategoriesRepository(db)));
    await flushAll();
    vi.spyOn(db, 'transaction').mockImplementationOnce(() =>
      Dexie.Promise.reject(new Error('QuotaExceededError')),
    );
    useMarkersStore.getState().addCustomCategory('Mine');
    await flushAll();
    expect(shownError('customCategories')).toContain('QuotaExceededError');
    expect(shownError('customCategories')).toContain('catégories personnalisées');

    useMarkersStore.getState().addCustomCategory('Camp');
    await flushAll();
    expect(secondaryErrors()).toBeUndefined();
    expect(await db.customCategories.count()).toBe(2);
  });

  it('vide l’écriture en attente de façon synchrone à la fermeture de la page', async () => {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    track(startCustomCategoriesSync(createCustomCategoriesRepository(db)));
    await flushAll();
    vi.spyOn(db, 'transaction').mockImplementation(() => Dexie.Promise.reject(new Error('fermée')));

    useMarkersStore.getState().addCustomCategory('Mine');
    target.dispatchEvent(new Event('pagehide'));
    await flushAll();

    vi.mocked(db.transaction).mockRestore();
    const fresh = openUserMarkersDb(name);
    expect((await fresh.customCategories.toArray()).map((row) => row.name)).toEqual(['Mine']);
    fresh.close();
  });
});

describe('suppression externe de la base', () => {
  it('prévient chaque abonné (marqueurs et données secondaires), pas seulement le dernier', async () => {
    await db.open();
    const first = vi.fn();
    const second = vi.fn();
    onDatabaseDeleted(db, first);
    const offSecond = onDatabaseDeleted(db, second);
    await deleteDatabase(name);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    offSecond();
  });

  it('réécrit annotations, statuts, joueurs, factions, filtres et catégories dans la base recréée', async () => {
    track(startAnnotationsPersistence(db));
    track(startMultiplayerPersistence(db));
    track(startCustomFiltersSync(createCustomFiltersRepository(db)));
    track(startCustomCategoriesSync(createCustomCategoriesRepository(db)));
    await flushAll();

    useAnnotationsStore.getState().addCustomStatus('Piégé');
    useAnnotationsStore.getState().setLocationStatus('loc-a', 'Piégé');
    const faction = useMultiplayerStore.getState().upsertFaction({ name: 'Hive' });
    useMultiplayerStore.getState().upsertPlayer({ name: 'Alice', factionId: faction!.id });
    useMarkersStore.getState().addCustomFilter('Fer');
    useMarkersStore.getState().addCustomCategory('Mine');
    await flushAll();

    await deleteDatabase(name);
    await flushAll();

    const fresh = openUserMarkersDb(name);
    expect(await fresh.customStatuses.count()).toBe(1);
    expect(await fresh.locationAnnotations.count()).toBe(1);
    expect(await fresh.players.count()).toBe(1);
    expect(await fresh.factions.count()).toBe(1);
    expect((await fresh.customFilters.toArray()).map((row) => row.name)).toEqual(['Fer']);
    expect((await fresh.customCategories.toArray()).map((row) => row.name)).toEqual(['Mine']);
    fresh.close();
  });
});

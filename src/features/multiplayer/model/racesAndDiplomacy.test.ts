import { beforeEach, describe, expect, it } from 'vitest';
import { toGameFactionKey } from '@/data/game/gameFactions';
import { BUILTIN_RACES, resolveBuiltinRaceName } from '@/data/game/races';
import { useMultiplayerStore } from '../state/multiplayerStore';
import {
  getEffectiveStance,
  hasCanonicalOverride,
  resolveIncomingRelations,
  resolveOutgoingRelations,
} from './diplomacy';
import * as multiplayer from './multiplayer';
import { computeFactionRaceComposition } from './raceComposition';

const NOW = new Date('2026-06-01T00:00:00.000Z');
const EMPIRE = toGameFactionKey('defaultEmpireFactionSID');
const TRADERS = toGameFactionKey('1088-gamedata.base');
const HOLY_NATION = toGameFactionKey('1083-gamedata.base');

describe('races et diplomatie', () => {
  beforeEach(() => useMultiplayerStore.setState(useMultiplayerStore.getInitialState()));

  it('contient exactement les sept races de Kenshi', () => {
    expect(BUILTIN_RACES.map(({ id }) => id)).toEqual([
      'greenlander',
      'scorchlander',
      'shek',
      'skeleton',
      'hive_prince',
      'hive_worker',
      'hive_soldier',
    ]);
    expect(new Set(BUILTIN_RACES.map(({ color }) => color)).size).toBe(7);
  });

  it.each([
    ['greenlander', 'Greenlander', 'Terre-Verte'],
    ['scorchlander', 'Scorchlander', 'Terre-Brûlée'],
    ['shek', 'Shek', 'Shek'],
    ['skeleton', 'Skeleton', 'Squelette'],
    ['hive_prince', 'Hive Prince', 'Prince de la Ruche'],
    ['hive_worker', 'Hive Worker Drone', 'Ouvrier de la Ruche'],
    ['hive_soldier', 'Hive Soldier Drone', 'Soldat de la Ruche'],
  ] as const)('résout %s en nomenclature originale et officielle', (id, original, official) => {
    expect(resolveBuiltinRaceName(id, 'original', 'fr-FR')).toBe(original);
    expect(resolveBuiltinRaceName(id, 'official', 'fr-FR')).toBe(official);
    expect(resolveBuiltinRaceName(id, 'official', 'en-GB')).toBe(original);
  });

  it('normalise les races et applique les valeurs par défaut aux anciennes entités', () => {
    expect(
      multiplayer.createCustomRace({ name: ' Cyborg ', color: '#AABBCC' }, NOW, 'cyborg'),
    ).toMatchObject({ name: 'Cyborg', color: '#aabbcc' });
    expect(multiplayer.createPlayer({ name: 'Alice' }, NOW, 'p1').raceId).toBeNull();
    expect(multiplayer.createFaction({ name: 'Garde' }, NOW, 'f1').hostileRaceIds).toEqual([]);
  });

  it('refuse les relations réflexives, ambiguës et les identifiants interdits', () => {
    expect(() => multiplayer.createDiplomacyRelation('f1', 'f1', 'war', NOW)).toThrow();
    expect(() => multiplayer.createDiplomacyRelation('f1->f2', 'f3', 'war', NOW)).toThrow();
    expect(() => multiplayer.createDiplomacyRelation('f1', '__proto__', 'war', NOW)).toThrow();
    expect(useMultiplayerStore.getState().setDiplomacyRelation('f1', 'f1', 'war', NOW)).toBeNull();
    expect(useMultiplayerStore.getState().diplomacyRelations).toEqual({});
  });

  it('crée, modifie et supprime une race en conservant son identifiant et sa date de création', () => {
    const store = useMultiplayerStore.getState();
    const created = store.upsertCustomRace({ id: 'cyborg', name: ' Cyborg ' }, NOW);
    expect(created).toEqual({
      id: 'cyborg',
      name: 'Cyborg',
      color: multiplayer.DEFAULT_RACE_COLOR,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });

    const later = new Date('2026-06-02T00:00:00.000Z');
    const updated = store.upsertCustomRace(
      { id: 'cyborg', name: 'Androïde', color: '#AABBCC' },
      later,
    );
    expect(updated).toEqual({
      ...created,
      name: 'Androïde',
      color: '#aabbcc',
      updatedAt: later.toISOString(),
    });
    expect(Object.values(useMultiplayerStore.getState().customRaces)).toEqual([updated]);
    expect(store.deleteCustomRace('cyborg', later)).toEqual(updated);
    expect(store.deleteCustomRace('cyborg', later)).toBeUndefined();
    expect(useMultiplayerStore.getState().customRaces).toEqual({});
  });

  it.each([
    { id: 'race', name: '' },
    { id: 'race', name: '   ' },
    { id: 'race', name: 'Cyborg', color: 'red' },
    { id: 'race', name: 'Cyborg', color: '#abc' },
    { id: '__proto__', name: 'Cyborg' },
    { id: 'constructor', name: 'Cyborg' },
    { id: 'prototype', name: 'Cyborg' },
    { id: 'shek', name: 'Cyborg' },
  ])('refuse une race personnalisée invalide : %j', ({ id, ...draft }) => {
    expect(() => multiplayer.createCustomRace(draft, NOW, id)).toThrow();
    expect(useMultiplayerStore.getState().upsertCustomRace({ id, ...draft }, NOW)).toBeNull();
    expect(useMultiplayerStore.getState().customRaces).toEqual({});
  });

  it('refuse une nouvelle race à la limite, mais permet de modifier une race existante', () => {
    const store = useMultiplayerStore.getState();
    const limit = multiplayer.MAX_CUSTOM_RACES;
    for (let i = 0; i < limit; i += 1) {
      expect(store.upsertCustomRace({ id: `r${i}`, name: `Race ${i}` }, NOW)).not.toBeNull();
    }
    expect(store.upsertCustomRace({ id: 'r-extra', name: 'Race en trop' }, NOW)).toBeNull();
    expect(store.upsertCustomRace({ id: 'r0', name: 'Race renommée' }, NOW)?.name).toBe(
      'Race renommée',
    );
    expect(Object.keys(useMultiplayerStore.getState().customRaces)).toHaveLength(limit);
    store.deleteCustomRace('r0', NOW);
    expect(store.upsertCustomRace({ id: 'r-extra', name: 'Nouvelle race' }, NOW)).not.toBeNull();
  });

  it('détecte un nom en double à la création ou au renommage, sans compter la race éditée', () => {
    const races = [
      multiplayer.createCustomRace({ name: 'Androïde' }, NOW, 'android'),
      multiplayer.createCustomRace({ name: 'Cyborg' }, NOW, 'cyborg'),
    ];
    expect(multiplayer.isCustomRaceNameTaken(' ANDROIDE ', races)).toBe(true);
    expect(multiplayer.isCustomRaceNameTaken('Cyborg', races, 'android')).toBe(true);
    expect(multiplayer.isCustomRaceNameTaken('Cyborg', races, 'cyborg')).toBe(false);
    expect(multiplayer.isCustomRaceNameTaken('Autre race', races)).toBe(false);
  });

  it.each([' HIVE   WORKER DRONE ', ' terre-brulee ', ' principe de la colmena '])(
    'réserve le nom de race de base %s, même lors d’un renommage',
    (name) => {
      expect(multiplayer.isCustomRaceNameTaken(name, [], 'scorchlander')).toBe(true);
    },
  );

  it('supprime les références à une race personnalisée en cascade', () => {
    const store = useMultiplayerStore.getState();
    store.upsertCustomRace({ id: 'cyborg', name: 'Cyborg' }, NOW);
    store.upsertFaction({ id: 'f1', name: 'Garde', hostileRaceIds: ['cyborg', 'shek'] }, NOW);
    store.upsertPlayer({ id: 'p1', name: 'Alice', raceId: 'cyborg' }, NOW);
    expect(store.deleteCustomRace('cyborg', NOW)?.id).toBe('cyborg');
    expect(useMultiplayerStore.getState()).toMatchObject({
      customRaces: {},
      players: { p1: { raceId: null } },
      factions: { f1: { hostileRaceIds: ['shek'] } },
    });
  });

  it('conserve uniquement les surcharges neutres qui masquent une relation canonique', () => {
    const store = useMultiplayerStore.getState();
    store.setDiplomacyRelation(EMPIRE, TRADERS, 'neutral', NOW);
    store.setDiplomacyRelation('f1', TRADERS, 'war', NOW);
    store.setDiplomacyRelation('f1', TRADERS, 'neutral', NOW);
    expect(Object.values(useMultiplayerStore.getState().diplomacyRelations)).toEqual([
      expect.objectContaining({ fromFactionId: EMPIRE, toFactionId: TRADERS, stance: 'neutral' }),
    ]);
    expect(store.resetDiplomacyRelation(EMPIRE, TRADERS)).toBe(true);
  });

  it('résout les relations dans un seul sens et exclut les surcharges neutres des listes actives', () => {
    const neutral = multiplayer.createDiplomacyRelation(EMPIRE, TRADERS, 'neutral', NOW);
    const custom = multiplayer.createDiplomacyRelation('f1', TRADERS, 'peace', NOW);
    const overrides = [neutral, custom];
    expect(getEffectiveStance(EMPIRE, TRADERS, [])).toBe('ally');
    expect(getEffectiveStance(EMPIRE, TRADERS, overrides)).toBe('neutral');
    expect(hasCanonicalOverride(EMPIRE, TRADERS, overrides)).toBe(true);
    expect(resolveOutgoingRelations(EMPIRE, overrides, [TRADERS])).toEqual([]);
    expect(resolveIncomingRelations(TRADERS, overrides, ['f1'])).toContainEqual({
      fromFactionId: 'f1',
      toFactionId: TRADERS,
      stance: 'peace',
      source: 'custom',
    });
    expect(resolveIncomingRelations(TRADERS, overrides, ['f1'])).not.toContainEqual(
      expect.objectContaining({ fromFactionId: EMPIRE }),
    );
    expect(getEffectiveStance(TRADERS, 'f1', overrides)).toBe('neutral');
  });

  it('laisse B neutre envers A quand A lui déclare la guerre', () => {
    const store = useMultiplayerStore.getState();
    store.setDiplomacyRelation('a', 'b', 'war', NOW);
    const overrides = useMultiplayerStore.getState().diplomacyRelations;
    const war = { fromFactionId: 'a', toFactionId: 'b', stance: 'war', source: 'custom' };
    expect(getEffectiveStance('a', 'b', overrides)).toBe('war');
    expect(getEffectiveStance('b', 'a', overrides)).toBe('neutral');
    expect(resolveOutgoingRelations('a', overrides, ['b'])).toEqual([war]);
    expect(resolveIncomingRelations('b', overrides, ['a'])).toEqual([war]);
    expect(resolveOutgoingRelations('b', overrides, ['a'])).toEqual([]);
    expect(resolveIncomingRelations('a', overrides, ['b'])).toEqual([]);
  });

  it('masque une guerre canonique par une surcharge neutre puis rétablit la guerre', () => {
    const store = useMultiplayerStore.getState();
    const relations = () => useMultiplayerStore.getState().diplomacyRelations;
    const canonical = {
      fromFactionId: EMPIRE,
      toFactionId: HOLY_NATION,
      stance: 'war',
      source: 'canonical',
    };
    expect(getEffectiveStance(EMPIRE, HOLY_NATION, relations())).toBe('war');
    store.setDiplomacyRelation(EMPIRE, HOLY_NATION, 'neutral', NOW);
    expect(hasCanonicalOverride(EMPIRE, HOLY_NATION, relations())).toBe(true);
    expect(getEffectiveStance(EMPIRE, HOLY_NATION, relations())).toBe('neutral');
    expect(getEffectiveStance(HOLY_NATION, EMPIRE, relations())).toBe('war');
    expect(resolveOutgoingRelations(EMPIRE, relations(), [HOLY_NATION])).toEqual([]);
    expect(resolveIncomingRelations(HOLY_NATION, relations(), [])).not.toContainEqual(canonical);

    expect(store.resetDiplomacyRelation(EMPIRE, HOLY_NATION)).toBe(true);
    expect(hasCanonicalOverride(EMPIRE, HOLY_NATION, relations())).toBe(false);
    expect(getEffectiveStance(EMPIRE, HOLY_NATION, relations())).toBe('war');
    expect(resolveOutgoingRelations(EMPIRE, relations(), [HOLY_NATION])).toEqual([canonical]);
    expect(resolveIncomingRelations(HOLY_NATION, relations(), [])).toContainEqual(canonical);
  });

  it('arrondit sur les races connues en attribuant les restes égaux par nom', () => {
    const race = multiplayer.createCustomRace({ name: 'Cyborg' }, NOW, 'cyborg');
    const players = ['shek', 'cyborg', 'skeleton', 'inconnue', null].map((raceId, i) =>
      multiplayer.createPlayer({ name: `Joueur ${i}`, raceId, factionId: 'f1' }, NOW, `p${i}`),
    );
    const summary = computeFactionRaceComposition('f1', players, [race], {
      mode: 'original',
      locale: 'fr-FR',
    });
    expect(summary).toMatchObject({ totalMembers: 5, knownRaceCount: 3, unknownRaceCount: 2 });
    expect(summary.slices.reduce((sum, slice) => sum + slice.percent, 0)).toBe(100);
    expect(
      summary.slices.map(({ name, percent, isBuiltin }) => [name, percent, isBuiltin]),
    ).toEqual([
      ['Cyborg', 34, false],
      ['Shek', 33, true],
      ['Skeleton', 33, true],
    ]);
  });

  it('donne le point restant au plus fort reste, même pour la race la moins représentée', () => {
    const race = multiplayer.createCustomRace({ name: 'Cyborg' }, NOW, 'cyborg');
    const players = ['shek', 'shek', 'shek', 'hive_worker', 'hive_worker', 'cyborg', null].map(
      (raceId, i) =>
        multiplayer.createPlayer({ name: `Joueur ${i}`, raceId, factionId: 'f1' }, NOW, `p${i}`),
    );
    players.push(
      multiplayer.createPlayer({ name: 'Ailleurs', raceId: 'shek', factionId: 'f2' }, NOW, 'other'),
    );
    const summary = computeFactionRaceComposition(
      'f1',
      players,
      { cyborg: race },
      {
        mode: 'official',
        locale: 'fr-FR',
      },
    );
    expect(summary).toMatchObject({ totalMembers: 7, knownRaceCount: 6, unknownRaceCount: 1 });
    expect(summary.slices.map(({ name, count, percent }) => [name, count, percent])).toEqual([
      ['Shek', 3, 50],
      ['Ouvrier de la Ruche', 2, 33],
      ['Cyborg', 1, 17],
    ]);
    expect(summary.slices.reduce((sum, slice) => sum + slice.percent, 0)).toBe(100);
  });

  it('distingue une faction vide d’une faction dont aucun membre n’a de race connue', () => {
    const players = [null, 'inconnue'].map((raceId, i) =>
      multiplayer.createPlayer({ name: `Joueur ${i}`, raceId, factionId: 'f1' }, NOW, `p${i}`),
    );
    const naming = { mode: 'original', locale: 'fr-FR' } as const;
    expect(computeFactionRaceComposition('f2', players, [], naming)).toEqual({
      totalMembers: 0,
      knownRaceCount: 0,
      unknownRaceCount: 0,
      slices: [],
    });
    expect(computeFactionRaceComposition('f1', players, [], naming)).toEqual({
      totalMembers: 2,
      knownRaceCount: 0,
      unknownRaceCount: 2,
      slices: [],
    });
  });

  it('sélectionne une seule entité et retire les relations entrantes et sortantes des factions supprimées', () => {
    const store = useMultiplayerStore.getState();
    store.upsertFaction({ id: 'f1', name: 'Garde' }, NOW);
    store.upsertPlayer({ id: 'p1', name: 'Alice' }, NOW);
    store.selectPlayer('p1');
    store.selectGameFaction('defaultEmpireFactionSID');
    expect(useMultiplayerStore.getState()).toMatchObject({
      selectedGameFactionId: 'defaultEmpireFactionSID',
      selectedPlayerId: null,
      selectedFactionId: null,
    });
    store.selectFaction('f1');
    expect(useMultiplayerStore.getState()).toMatchObject({
      selectedGameFactionId: null,
      selectedFactionId: 'f1',
    });
    store.setDiplomacyRelation('f1', EMPIRE, 'war', NOW);
    store.setDiplomacyRelation(TRADERS, 'f1', 'peace', NOW);
    store.setDiplomacyRelation(TRADERS, EMPIRE, 'peace', NOW);
    store.deleteFaction('f1', NOW);
    expect(Object.keys(useMultiplayerStore.getState().diplomacyRelations)).toEqual([
      `${TRADERS}->${EMPIRE}`,
    ]);
  });

  it.each(['faction', 'gameFaction'] as const)(
    'efface le halo diplomatique de type %s à la suppression de la faction cible',
    (kind) => {
      const store = useMultiplayerStore.getState();
      store.upsertFaction({ id: 'a', name: 'Garde' }, NOW);
      store.upsertFaction({ id: 'b', name: 'Rivaux' }, NOW);
      const diplomacy = { warMarkerIds: new Set(['base-b']) };
      if (kind === 'faction') {
        store.setDiplomacyRelation('a', 'b', 'war', NOW);
        store.highlightFaction('a', [], [], [], diplomacy);
      } else {
        store.setDiplomacyRelation(EMPIRE, 'b', 'war', NOW);
        store.highlightGameFaction('defaultEmpireFactionSID', '#aabbcc', [], [], diplomacy);
      }
      expect(useMultiplayerStore.getState().mapHighlight).toMatchObject({ kind, ...diplomacy });

      store.deleteFaction('b', NOW);

      expect(useMultiplayerStore.getState().mapHighlight).toEqual({ kind: 'none' });
    },
  );

  it('efface le halo de faction quand une fusion importe une nouvelle position diplomatique', () => {
    const store = useMultiplayerStore.getState();
    store.upsertFaction({ id: 'a', name: 'Garde' }, NOW);
    store.setDiplomacyRelation('a', EMPIRE, 'war', NOW);
    store.highlightFaction('a', [], [], [], { warLocationIds: new Set(['ville-empire']) });
    const later = new Date('2026-06-02T00:00:00.000Z');
    const peace = multiplayer.createDiplomacyRelation('a', EMPIRE, 'peace', later);

    store.mergeFromImport([], [], [], [peace]);

    expect(useMultiplayerStore.getState().mapHighlight).toEqual({ kind: 'none' });
  });

  it('efface le halo officiel quand une restauration remplace une faction MMO', () => {
    const store = useMultiplayerStore.getState();
    const faction = multiplayer.createFaction({ name: 'Garde' }, NOW, 'a');
    store.mergeFromImport([], [faction]);
    store.highlightGameFaction('defaultEmpireFactionSID', '#aabbcc', [], []);

    store.replaceFromImport([], [], [], []);

    expect(useMultiplayerStore.getState().mapHighlight).toEqual({ kind: 'none' });
  });

  it('conserve le halo après une synchro identique et l’efface après le retrait de la relation', () => {
    const store = useMultiplayerStore.getState();
    const faction = multiplayer.createFaction({ name: 'Garde' }, NOW, 'a');
    const war = multiplayer.createDiplomacyRelation(EMPIRE, 'a', 'war', NOW);
    store.mergeFromImport([], [faction], [], [war]);
    store.highlightGameFaction('defaultEmpireFactionSID', '#aabbcc', [], [], {
      warMarkerIds: new Set(['base-a']),
    });
    const highlight = useMultiplayerStore.getState().mapHighlight;

    store.applyRemote({}, { a: faction }, [], [], { [war.id]: war });
    expect(useMultiplayerStore.getState().mapHighlight).toBe(highlight);

    store.applyRemote({}, { a: faction }, [], [], {});
    expect(useMultiplayerStore.getState().mapHighlight).toEqual({ kind: 'none' });
  });
});

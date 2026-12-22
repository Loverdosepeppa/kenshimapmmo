import { afterEach, describe, expect, it } from 'vitest';
import {
  MAX_CUSTOM_RACES,
  MAX_DIPLOMACY_RELATIONS,
} from '@/features/multiplayer/model/multiplayer';
import { translate, translateText } from '@/i18n';
import { text } from '@/i18n/text';
import { registerExportExtras } from '@/lib/exportExtras';
import { createMarker, draftAt, type UserMarker } from '../model/marker';
import { useMarkersStore } from '../state/markersStore';
import {
  buildExport,
  EXPORT_FORMAT,
  EXPORT_SCHEMA_VERSION,
  exportFileName,
  hasExportableData,
  hasPersonalData,
} from './exportMarkers';
import {
  analyzeImport,
  describeInvalid,
  IMPORT_MAX_BYTES,
  MAX_IMPORT_MARKERS,
  MAX_LISTED_INVALID,
  mergeMarkers,
  migrateExport,
  type ImportAnalysis,
} from './importMarkers';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-02-01T00:00:00.000Z';
const T2 = '2026-03-01T00:00:00.000Z';

function rawMarker(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'm1',
    name: 'Base',
    description: '',
    position: { u: 0.5, v: 0.25 },
    shape: 'circle',
    color: '#b4532a',
    size: 16,
    category: 'base',
    status: 'none',
    icon: 'none',
    iconColor: '#f5f5f5',
    tags: [],
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

function rawFile(
  schemaVersion: number,
  markers: unknown[],
  extra: Record<string, unknown> = {},
): string {
  return JSON.stringify({ format: EXPORT_FORMAT, schemaVersion, markers, ...extra });
}

function legacyMarker(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const marker = rawMarker(overrides);
  delete marker.icon;
  delete marker.iconColor;
  delete marker.tags;
  return marker;
}

function storedMarker(id: string, overrides: Partial<UserMarker> = {}, at = T0): UserMarker {
  const base = createMarker(
    { ...draftAt({ u: 0.1, v: 0.1 }), name: `Marqueur ${id}` },
    new Date(at),
    id,
  );
  return { ...base, ...overrides };
}

function accepted(result: ImportAnalysis) {
  if (!result.ok) throw new Error(`import refusé : ${result.code}`);
  return result;
}

function rejected(result: ImportAnalysis) {
  if (result.ok) throw new Error("l'import aurait dû être refusé");
  return result;
}

const PLAYER = {
  id: 'p1',
  name: 'Alice',
  factionId: 'f1',
  raceId: null,
  locationRefs: [{ kind: 'marker', id: 'm1' }],
  notes: 'Notes',
  createdAt: T0,
  updatedAt: T1,
};
const FACTION = {
  id: 'f1',
  name: 'Hive',
  color: '#3b82c4',
  description: 'Faction',
  hostileRaceIds: [],
  createdAt: T0,
  updatedAt: T1,
};
const ANNOTATION = {
  locationId: 'loc-abc',
  status: 'visited',
  tags: ['loot'],
  dimmed: false,
  updatedAt: T1,
};
const RACE = { id: 'cyborg', name: 'Cyborg', color: '#abcdef', createdAt: T0, updatedAt: T1 };
const RELATION = {
  id: 'f1->f2',
  fromFactionId: 'f1',
  toFactionId: 'f2',
  stance: 'peace',
  updatedAt: T1,
} as const;

describe("format d'export", () => {
  it('est la version 7 de kenshi-map-markers', () => {
    expect(EXPORT_FORMAT).toBe('kenshi-map-markers');
    expect(EXPORT_SCHEMA_VERSION).toBe(7);
  });

  it('nomme le fichier avec la date locale sur deux chiffres', () => {
    const fr: Parameters<typeof exportFileName>[1] = (key, params) =>
      translate('fr-FR', key, params);
    expect(exportFileName(new Date(2026, 0, 5), fr)).toBe('kenshi-map-marqueurs-2026-01-05.json');
    expect(exportFileName(new Date(2026, 11, 21), fr)).toBe('kenshi-map-marqueurs-2026-12-21.json');
  });

  it("produit un en-tête complet et n'inclut customFilters et customCategories que s'ils sont non vides", () => {
    const now = new Date(T2);
    const empty = buildExport([], now);
    expect(empty).toMatchObject({
      format: 'kenshi-map-markers',
      schemaVersion: 7,
      exportedAt: T2,
      customStatuses: [],
      locationAnnotations: [],
      players: [],
      factions: [],
      markers: [],
    });
    expect('customFilters' in empty).toBe(false);
    expect(buildExport([], now, ['Fer']).customFilters).toEqual(['Fer']);
    expect('customCategories' in empty).toBe(false);
    expect(buildExport([], now, [], undefined, ['Mine']).customCategories).toEqual(['Mine']);
  });

  it('trie les marqueurs par date de création puis par identifiant', () => {
    const a = storedMarker('a', {}, T1);
    const b = storedMarker('b', {}, T0);
    const c = storedMarker('c', {}, T1);
    const file = buildExport([c, a, b], new Date(T2));
    expect(file.markers.map((m) => m.id)).toEqual(['b', 'a', 'c']);
  });

  it("n'exporte que les champs connus et copie les tableaux", () => {
    const m = { ...storedMarker('x'), intrus: 'secret' } as UserMarker;
    const [exported] = buildExport([m], new Date(T2)).markers;
    expect(exported).toBeDefined();
    expect(exported).not.toHaveProperty('intrus');
    expect(exported?.tags).not.toBe(m.tags);
    expect(exported?.position).not.toBe(m.position);
  });

  it('omet les champs optionnels absents ou vides', () => {
    const [exported] = buildExport(
      [storedMarker('x', { ownerPlayerIds: [], factionIds: ['f1'] })],
      new Date(T2),
    ).markers;
    expect(exported).not.toHaveProperty('ownerPlayerIds');
    expect(exported).not.toHaveProperty('labelPosition');
    expect(exported?.factionIds).toEqual(['f1']);
  });
});

describe('aller-retour export puis import', () => {
  it('restitue exactement marqueurs, filtres, statuts, annotations, joueurs et factions', () => {
    const markers = [
      storedMarker('m1', { tags: ['Fer', 'Cuivre'], status: 'Piégé' }, T0),
      storedMarker('m2', { labelPosition: 'top', labelSize: 12, labelColor: '#aabbcc' }, T1),
      storedMarker('m3', { ownerPlayerIds: ['p1'], factionIds: ['f1'] }, T2),
    ];
    const file = buildExport(markers, new Date(T2), ['Fer'], {
      customStatuses: ['Piégé'],
      locationAnnotations: [ANNOTATION],
      players: [PLAYER],
      factions: [FACTION],
    });
    const result = accepted(analyzeImport(JSON.stringify(file), {}));

    expect(result.markers).toEqual(markers);
    expect(result.newCount).toBe(3);
    expect(result.conflictCount).toBe(0);
    expect(result.invalid).toEqual([]);
    expect(result.customFilters).toEqual(['Cuivre', 'Fer']);
    expect(result.customStatuses).toContain('Piégé');
    expect(result.locationAnnotations).toEqual([ANNOTATION]);
    expect(result.players).toEqual([PLAYER]);
    expect(result.factions).toEqual([FACTION]);
    expect(result.invalidAnnotationCount).toBe(0);
    expect(result.invalidPlayerCount).toBe(0);
    expect(result.invalidFactionCount).toBe(0);
  });

  it('est stable : un second export du résultat donne le même fichier', () => {
    const markers = [storedMarker('m1', { tags: ['Fer'] }), storedMarker('m2', {}, T1)];
    const now = new Date(T2);
    const first = buildExport(markers, now, ['Fer']);
    const result = accepted(analyzeImport(JSON.stringify(first), {}));
    expect(buildExport(result.markers, now, result.customFilters)).toEqual(first);
  });

  it('accepte un export vide', () => {
    const result = accepted(analyzeImport(JSON.stringify(buildExport([], new Date(T2))), {}));
    expect(result.markers).toEqual([]);
    expect(result.newCount).toBe(0);
  });
});

describe('export et import sans marqueur', () => {
  const EMPTY_LISTS = {
    markers: [],
    customFilters: [],
    customCategories: [],
    customStatuses: [],
    locationAnnotations: [],
    players: [],
    factions: [],
  };

  afterEach(() => {
    registerExportExtras(null);
    useMarkersStore.setState({ markers: {}, customFilters: [], customCategories: [] });
  });

  it('reconnaît chaque type de donnée personnelle, même sans marqueur', () => {
    expect(hasPersonalData(EMPTY_LISTS)).toBe(false);
    for (const key of Object.keys(EMPTY_LISTS) as (keyof typeof EMPTY_LISTS)[]) {
      expect(hasPersonalData({ ...EMPTY_LISTS, [key]: ['x'] })).toBe(true);
    }
    expect(hasPersonalData(buildExport([], new Date(T2)))).toBe(false);
  });

  it('autorise l’export quand seuls le suivi des lieux, les joueurs ou les filtres existent', () => {
    expect(hasExportableData()).toBe(false);
    registerExportExtras(() => ({
      customStatuses: [],
      locationAnnotations: [ANNOTATION],
      players: [],
      factions: [],
    }));
    expect(hasExportableData()).toBe(true);
    registerExportExtras(null);
    useMarkersStore.setState({ customFilters: ['Fer'] });
    expect(hasExportableData()).toBe(true);
    useMarkersStore.setState({ customFilters: [], customCategories: ['Mine'] });
    expect(hasExportableData()).toBe(true);
  });

  it('importe un fichier sans marqueur contenant annotations, joueurs, factions et filtres', () => {
    const file = buildExport([], new Date(T2), ['Fer'], {
      customStatuses: ['Piégé'],
      locationAnnotations: [ANNOTATION],
      players: [{ ...PLAYER, locationRefs: [{ kind: 'location', id: 'loc-abc' }] }],
      factions: [FACTION],
    });
    expect(hasPersonalData(file)).toBe(true);
    const result = accepted(analyzeImport(JSON.stringify(file), {}));
    expect(result.markers).toEqual([]);
    expect(hasPersonalData(result)).toBe(true);
    expect(result.customFilters).toEqual(['Fer']);
    expect(result.customStatuses).toContain('Piégé');
    expect(result.locationAnnotations).toEqual([ANNOTATION]);
    expect(result.players.map((p) => p.id)).toEqual(['p1']);
    expect(result.factions).toEqual([FACTION]);
  });

  it.each([
    ['annotations', { locationAnnotations: [ANNOTATION] }],
    ['joueurs', { players: [PLAYER] }],
    ['factions', { factions: [FACTION] }],
    ['filtres', { customFilters: ['Fer'] }],
    ['statuts', { customStatuses: ['Piégé'] }],
    ['catégories', { customCategories: ['Mine'] }],
  ])('rend importable un fichier ne contenant que des %s', (_label, extra) => {
    const result = accepted(analyzeImport(rawFile(6, [], extra), {}));
    expect(hasPersonalData(result)).toBe(true);
  });

  it('ne rend pas importable un fichier valide mais vide', () => {
    const result = accepted(analyzeImport(rawFile(5, []), {}));
    expect(hasPersonalData(result)).toBe(false);
  });
});

describe('migrations vers la version 7', () => {
  it('v1 → v7 : ajoute icône, couleur d’icône et filtres par défaut', () => {
    const migrated = migrateExport(JSON.parse(rawFile(1, [legacyMarker()])));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.data.schemaVersion).toBe(7);
    expect(migrated.data.customCategories).toEqual([]);
    expect(migrated.data.markers[0]).toMatchObject({
      icon: 'none',
      iconColor: '#f5f5f5',
      tags: [],
    });
    expect(migrated.data.customStatuses).toEqual([]);
    expect(migrated.data.players).toEqual([]);
    expect(migrated.data.factions).toEqual([]);
    expect(migrated.data.customRaces).toEqual([]);
    expect(migrated.data.diplomacyRelations).toEqual([]);
  });

  it('v1 → v7 : conserve les valeurs déjà présentes', () => {
    const result = accepted(
      analyzeImport(
        rawFile(1, [rawMarker({ icon: 'flag', iconColor: '#d94b3d', tags: ['A'] })]),
        {},
      ),
    );
    expect(result.markers[0]).toMatchObject({ icon: 'flag', iconColor: '#d94b3d', tags: ['A'] });
  });

  it('v1 → v7 : produit un marqueur valide', () => {
    const result = accepted(analyzeImport(rawFile(1, [legacyMarker()]), {}));
    expect(result.markers).toHaveLength(1);
    expect(result.markers[0]).toMatchObject({ id: 'm1', icon: 'none', iconColor: '#f5f5f5' });
  });

  it('v2 → v7 : ajoute statuts, annotations, joueurs et factions vides', () => {
    const migrated = migrateExport(JSON.parse(rawFile(2, [rawMarker()])));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.data.customStatuses).toEqual([]);
    expect(migrated.data.locationAnnotations).toEqual([]);
    expect(migrated.data.players).toEqual([]);
    expect(migrated.data.factions).toEqual([]);
    expect(migrated.data.schemaVersion).toBe(7);
  });

  it('v3 → v7 : ajoute joueurs et factions vides, garde les statuts', () => {
    const result = accepted(
      analyzeImport(
        rawFile(3, [rawMarker({ status: 'Piégé' })], {
          customStatuses: ['Piégé'],
          locationAnnotations: [ANNOTATION],
        }),
        {},
      ),
    );
    expect(result.players).toEqual([]);
    expect(result.factions).toEqual([]);
    expect(result.customStatuses).toContain('Piégé');
    expect(result.locationAnnotations).toHaveLength(1);
  });

  it('v4 → v7 : convertit les références uniques en listes', () => {
    const file = rawFile(4, [rawMarker({ ownerPlayerId: 'p1', factionId: 'f1' })], {
      customStatuses: [],
      locationAnnotations: [{ ...ANNOTATION, ownerPlayerId: 'p1', factionId: 'f1' }],
      players: [
        { ...PLAYER, locationRefs: undefined, locationRef: { kind: 'location', id: 'loc-x' } },
      ],
      factions: [FACTION],
    });
    const result = accepted(analyzeImport(file, {}));
    const marker = result.markers[0];
    expect(marker?.ownerPlayerIds).toEqual(['p1']);
    expect(marker?.factionIds).toEqual(['f1']);
    expect(marker).not.toHaveProperty('ownerPlayerId');
    expect(result.locationAnnotations[0]?.ownerPlayerIds).toEqual(['p1']);
    expect(result.locationAnnotations[0]?.factionIds).toEqual(['f1']);
    expect(result.players[0]?.locationRefs).toEqual([{ kind: 'location', id: 'loc-x' }]);
  });

  it('v5 → v7 : ajoute une liste de catégories personnalisées vide', () => {
    const migrated = migrateExport(JSON.parse(rawFile(5, [rawMarker()])));
    expect(migrated).toMatchObject({ ok: true, data: { schemaVersion: 7, customCategories: [] } });
  });

  it('v5 → v7 : garde une liste de catégories déjà présente', () => {
    const migrated = migrateExport(JSON.parse(rawFile(5, [], { customCategories: ['Mine'] })));
    expect(migrated).toMatchObject({ ok: true, data: { customCategories: ['Mine'] } });
  });

  it('v5 → v7 : conserve les données existantes et initialise les nouveaux champs', () => {
    const source = rawFile(5, [rawMarker()], {
      customFilters: ['Fer'],
      customStatuses: ['Piégé'],
      locationAnnotations: [ANNOTATION],
      players: [{ ...PLAYER, raceId: undefined }],
      factions: [{ ...FACTION, hostileRaceIds: undefined }],
    });
    expect(migrateExport(JSON.parse(source))).toMatchObject({
      ok: true,
      data: { schemaVersion: 7 },
    });
    expect(accepted(analyzeImport(source, {}))).toMatchObject({
      markers: [rawMarker()],
      customFilters: ['Fer'],
      customStatuses: ['Piégé'],
      locationAnnotations: [ANNOTATION],
      players: [PLAYER],
      factions: [FACTION],
      customCategories: [],
      customRaces: [],
      diplomacyRelations: [],
    });
  });

  it('v7 → v7 : ne transforme rien', () => {
    const raw = JSON.parse(rawFile(7, [rawMarker()], { customCategories: ['Mine'] }));
    const migrated = migrateExport(raw);
    expect(migrated).toEqual({ ok: true, data: raw });
  });

  it('applique des étapes injectées jusqu’à la cible, dans l’ordre', () => {
    const order: number[] = [];
    const steps = {
      1: (d: Record<string, unknown>) => {
        order.push(1);
        return { ...d, a: 1 };
      },
      2: (d: Record<string, unknown>) => {
        order.push(2);
        return { ...d, b: 2 };
      },
    };
    const result = migrateExport(JSON.parse(rawFile(1, [])), steps, 3);
    expect(order).toEqual([1, 2]);
    expect(result).toMatchObject({ ok: true, data: { schemaVersion: 3, a: 1, b: 2 } });
  });

  it('refuse une migration à laquelle il manque une étape', () => {
    const result = migrateExport(JSON.parse(rawFile(1, [])), {}, 3);
    expect(result).toMatchObject({ ok: false, code: 'unsupportedVersion', version: 1 });
  });

  it('ne modifie pas le fichier lu', () => {
    const raw = JSON.parse(rawFile(1, [legacyMarker()]));
    const copy = structuredClone(raw);
    migrateExport(raw);
    expect(raw).toEqual(copy);
  });
});

describe('catégories personnalisées', () => {
  it('fait l’aller-retour des catégories déclarées et de celles des marqueurs', () => {
    const markers = [
      storedMarker('m1', { category: 'Mine de fer' }, T0),
      storedMarker('m2', { category: 'trade' }, T1),
    ];
    const file = buildExport(markers, new Date(T2), [], undefined, ['Épave']);
    const result = accepted(analyzeImport(JSON.stringify(file), {}));
    expect(result.markers).toEqual(markers);
    expect(result.customCategories).toEqual(['Épave', 'Mine de fer']);
  });

  it('ajoute les catégories utilisées par les marqueurs même si la liste les omet', () => {
    const result = accepted(
      analyzeImport(rawFile(6, [rawMarker({ category: 'Camp nomade' })]), {}),
    );
    expect(result.markers[0]?.category).toBe('Camp nomade');
    expect(result.customCategories).toEqual(['Camp nomade']);
  });

  it('ignore les noms invalides, réservés ou en double dans la liste déclarée', () => {
    const result = accepted(
      analyzeImport(
        rawFile(6, [], { customCategories: ['Mine', 'MINE', 'base', '__proto__', '', 3] }),
        {},
      ),
    );
    expect(result.customCategories).toEqual(['Mine']);
  });

  it('ne garde pas une liste de catégories qui n’est pas un tableau', () => {
    const result = accepted(analyzeImport(rawFile(6, [], { customCategories: 'Mine' }), {}));
    expect(result.customCategories).toEqual([]);
  });
});

describe('refus des fichiers invalides', () => {
  it('refuse un JSON illisible', () => {
    expect(rejected(analyzeImport('{pas du json', {}))).toEqual({ ok: false, code: 'invalidJson' });
    expect(rejected(analyzeImport('', {})).code).toBe('invalidJson');
  });

  it('refuse un fichier de plus de 10 Mo avant de le lire', () => {
    expect(IMPORT_MAX_BYTES).toBe(10 * 1024 * 1024);
    const result = rejected(analyzeImport('x'.repeat(IMPORT_MAX_BYTES + 1), {}));
    expect(result).toEqual({ ok: false, code: 'fileTooLarge' });
  });

  it('accepte un fichier à la limite de taille quand il est lisible', () => {
    const padding = ' '.repeat(IMPORT_MAX_BYTES - rawFile(5, []).length);
    expect(analyzeImport(rawFile(5, []) + padding, {}).ok).toBe(true);
  });

  it('refuse plus de 5000 marqueurs', () => {
    expect(MAX_IMPORT_MARKERS).toBe(5000);
    const result = rejected(analyzeImport(rawFile(5, new Array(5001).fill({})), {}));
    expect(result.code).toBe('tooManyMarkers');
  });

  it('accepte exactement 5000 entrées en signalant celles qui sont invalides', () => {
    const result = accepted(analyzeImport(rawFile(5, new Array(5000).fill({})), {}));
    expect(result.markers).toEqual([]);
    expect(result.invalid).toHaveLength(5000);
  });

  it.each([
    ['null', 'null'],
    ['un tableau', '[]'],
    ['un nombre', '42'],
    ['un autre format', JSON.stringify({ format: 'autre', schemaVersion: 5, markers: [] })],
    ['sans format', JSON.stringify({ schemaVersion: 5, markers: [] })],
    ['sans version', JSON.stringify({ format: EXPORT_FORMAT, markers: [] })],
    ['version 0', rawFile(0, [])],
    ['version décimale', rawFile(1.5, [])],
    ['version texte', JSON.stringify({ format: EXPORT_FORMAT, schemaVersion: '5', markers: [] })],
    ['sans marqueurs', JSON.stringify({ format: EXPORT_FORMAT, schemaVersion: 5 })],
    [
      'marqueurs non tableau',
      JSON.stringify({ format: EXPORT_FORMAT, schemaVersion: 5, markers: {} }),
    ],
    ['date d’export invalide', rawFile(5, [], { exportedAt: 'hier' })],
  ])('refuse un fichier au format invalide : %s', (_label, text) => {
    expect(rejected(analyzeImport(text, {})).code).toBe('invalidFormat');
  });

  it.each(['2026-12-21T10:00:00.000Z', '2026-12-21T10:00:00+02:00', '2026-12-21T10:00:00-05:30'])(
    'accepte une date d’export avec ou sans décalage horaire : %s',
    (exportedAt) => {
      expect(accepted(analyzeImport(rawFile(5, [], { exportedAt }), {})).ok).toBe(true);
    },
  );

  it('refuse une version plus récente que la 7', () => {
    const result = rejected(analyzeImport(rawFile(8, []), {}));
    expect(result).toMatchObject({ code: 'unsupportedVersion', version: 8 });
  });

  it('migre la v6 et applique les valeurs par défaut des joueurs et factions', () => {
    const source = rawFile(6, [], {
      players: [{ ...PLAYER, raceId: undefined }],
      factions: [{ ...FACTION, hostileRaceIds: undefined }],
      customRaces: null,
    });
    expect(migrateExport(JSON.parse(source))).toMatchObject({
      ok: true,
      data: { schemaVersion: 7, customRaces: [], diplomacyRelations: [] },
    });
    expect(accepted(analyzeImport(source, {}))).toMatchObject({
      players: [PLAYER],
      factions: [FACTION],
      customRaces: [],
      diplomacyRelations: [],
    });
  });

  it('exporte et valide strictement les données de diplomatie et de races', () => {
    const player = { ...PLAYER, raceId: RACE.id };
    const faction = { ...FACTION, hostileRaceIds: [RACE.id] };
    const file = buildExport([], new Date(T2), [], {
      customStatuses: [],
      locationAnnotations: [],
      players: [player],
      factions: [faction],
      customRaces: [RACE],
      diplomacyRelations: [RELATION],
    });
    expect(file).toMatchObject({
      schemaVersion: 7,
      customRaces: [RACE],
      diplomacyRelations: [RELATION],
    });
    expect(hasPersonalData(file)).toBe(true);
    expect(accepted(analyzeImport(JSON.stringify(file), {}))).toMatchObject({
      customRaces: [RACE],
      diplomacyRelations: [RELATION],
      players: [player],
      factions: [faction],
    });
    expect(
      accepted(
        analyzeImport(
          JSON.stringify({
            ...file,
            customRaces: [
              { ...RACE, id: '__proto__' },
              { ...RACE, extra: true },
            ],
            diplomacyRelations: [{ ...RELATION, id: 'f2->f1' }],
          }),
          {},
        ),
      ),
    ).toMatchObject({
      customRaces: [],
      diplomacyRelations: [],
      invalidCustomRaceCount: 2,
      invalidDiplomacyRelationCount: 1,
    });
  });

  it('ignore les races et relations au-delà des limites sans bloquer le reste de l’import', () => {
    const customRaces = Array.from({ length: MAX_CUSTOM_RACES + 1 }, (_, i) => ({
      ...RACE,
      id: `race-${i}`,
      name: `Race ${i}`,
    }));
    const diplomacyRelations = Array.from({ length: MAX_DIPLOMACY_RELATIONS + 1 }, (_, i) => ({
      ...RELATION,
      id: `f1->f-${i}`,
      toFactionId: `f-${i}`,
    }));
    const result = accepted(
      analyzeImport(
        rawFile(7, [rawMarker()], {
          customRaces,
          diplomacyRelations,
        }),
        {},
      ),
    );
    expect(result.customRaces).toEqual(customRaces.slice(0, MAX_CUSTOM_RACES));
    expect(result.diplomacyRelations).toEqual(diplomacyRelations.slice(0, MAX_DIPLOMACY_RELATIONS));
    expect(result).toMatchObject({ invalidCustomRaceCount: 1, invalidDiplomacyRelationCount: 1 });
    expect(result.markers).toEqual([rawMarker()]);
  });

  it('dédoublonne races et relations par identifiant en gardant la version la plus récente', () => {
    const newerRace = { ...RACE, name: 'Androïde', updatedAt: T2 };
    const newerRelation = { ...RELATION, stance: 'war', updatedAt: T2 };
    const result = accepted(
      analyzeImport(
        rawFile(7, [], {
          customRaces: [RACE, newerRace],
          diplomacyRelations: [newerRelation, RELATION],
        }),
        {},
      ),
    );
    expect(result.customRaces).toEqual([newerRace]);
    expect(result.diplomacyRelations).toEqual([newerRelation]);
  });

  it('refuse les identifiants réservés aux lieux du jeu (loc-)', () => {
    const result = accepted(
      analyzeImport(rawFile(5, [rawMarker({ id: 'loc-trap' }), rawMarker({ id: 'ok' })]), {}),
    );
    expect(result.markers.map((m) => m.id)).toEqual(['ok']);
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]?.index).toBe(0);
  });

  it.each([
    [{ name: '' }],
    [{ name: 'x'.repeat(121) }],
    [{ description: 'x'.repeat(4001) }],
    [{ position: { u: 1.5, v: 0.5 } }],
    [{ position: { u: 0.5 } }],
    [{ color: 'rouge' }],
    [{ shape: 'étoile' }],
    [{ size: 3 }],
    [{ size: 99 }],
    [{ size: 16.5 }],
    [{ category: '' }],
    [{ category: 'x'.repeat(41) }],
    [{ category: 'BASE' }],
    [{ category: 42 }],
    [{ createdAt: 'pas une date' }],
    [{ createdAt: T1, updatedAt: T0 }],
    [{ id: '' }],
    [{ id: 'x'.repeat(129) }],
  ])('écarte un marqueur invalide %j sans bloquer le reste', (overrides) => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [rawMarker({ id: 'bad', ...overrides }), rawMarker({ id: 'good' })]),
        {},
      ),
    );
    expect(result.markers.map((m) => m.id)).toEqual(['good']);
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]?.index).toBe(0);
    const reason = result.invalid[0]?.reason;
    expect(reason && translateText('fr-FR', reason).length).toBeGreaterThan(0);
  });
});

describe('clés interdites et pollution de prototype', () => {
  it('écarte les clés interdites, les couleurs non hexadécimales et les relations réflexives en v7', () => {
    const result = accepted(
      analyzeImport(
        rawFile(7, [], {
          customRaces: [
            RACE,
            { ...RACE, id: '__proto__' },
            { ...RACE, id: 'constructor' },
            { ...RACE, id: 'prototype' },
            { ...RACE, id: 'bad-color', color: 'red; background:url(x)' },
            { ...RACE, id: 'bad-key', ['__proto__']: { polluted: true } },
          ],
          diplomacyRelations: [
            RELATION,
            { ...RELATION, id: 'f1->f1', toFactionId: 'f1' },
            { ...RELATION, id: 'f1->__proto__', toFactionId: '__proto__' },
            { ...RELATION, id: 'constructor->f2', fromFactionId: 'constructor' },
          ],
        }),
        {},
      ),
    );
    expect(result.customRaces).toEqual([RACE]);
    expect(result.diplomacyRelations).toEqual([RELATION]);
    expect(result).toMatchObject({ invalidCustomRaceCount: 5, invalidDiplomacyRelationCount: 3 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty'])(
    'refuse un marqueur dont l’identifiant est %s',
    (id) => {
      const result = accepted(analyzeImport(rawFile(5, [rawMarker({ id })]), {}));
      expect(result.markers).toEqual([]);
      expect(result.invalid).toHaveLength(1);
    },
  );

  it('refuse un statut ou des références interdits', () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'a', status: 'constructor' }),
          rawMarker({ id: 'b', ownerPlayerIds: ['__proto__'] }),
          rawMarker({ id: 'c', factionIds: ['prototype'] }),
          rawMarker({ id: 'd' }),
        ]),
        {},
      ),
    );
    expect(result.markers.map((m) => m.id)).toEqual(['d']);
    expect(result.invalid.map((i) => i.index)).toEqual([0, 1, 2]);
  });

  it('refuse joueurs, factions et annotations aux identifiants interdits', () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [], {
          players: [{ ...PLAYER, id: 'constructor' }, PLAYER],
          factions: [{ ...FACTION, id: '__proto__' }, FACTION],
          locationAnnotations: [{ ...ANNOTATION, locationId: 'prototype' }, ANNOTATION],
        }),
        {},
      ),
    );
    expect(result.players.map((p) => p.id)).toEqual(['p1']);
    expect(result.invalidPlayerCount).toBe(1);
    expect(result.factions.map((f) => f.id)).toEqual(['f1']);
    expect(result.invalidFactionCount).toBe(1);
    expect(result.locationAnnotations.map((a) => a.locationId)).toEqual(['loc-abc']);
    expect(result.invalidAnnotationCount).toBe(1);
  });

  it('ne pollue pas Object.prototype avec un champ __proto__ du fichier', () => {
    const text =
      '{"format":"kenshi-map-markers","schemaVersion":5,"__proto__":{"polluted":true},' +
      `"markers":[{"__proto__":{"polluted":true},"id":"m1","name":"A","description":"","position":{"u":0.1,"v":0.1},` +
      `"shape":"circle","color":"#b4532a","size":16,"category":"base","status":"none","icon":"none",` +
      `"iconColor":"#f5f5f5","tags":[],"createdAt":"${T0}","updatedAt":"${T0}"}]}`;
    const result = accepted(analyzeImport(text, {}));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(result.markers).toHaveLength(1);
    expect(result.markers[0]).not.toHaveProperty('polluted');
  });
});

describe('dédoublonnage et fusion par updatedAt', () => {
  it('garde la version la plus récente quand un identifiant est en double', () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'dup', name: 'Ancienne', updatedAt: T0 }),
          rawMarker({ id: 'dup', name: 'Récente', updatedAt: T2 }),
        ]),
        {},
      ),
    );
    expect(result.markers.map((m) => m.name)).toEqual(['Récente']);
    expect(result.invalid).toEqual([{ index: 0, reason: text('import.duplicateId') }]);
  });

  it('garde la première entrée si elle est la plus récente, ou à égalité', () => {
    const newerFirst = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'dup', name: 'Récente', updatedAt: T2 }),
          rawMarker({ id: 'dup', name: 'Ancienne', updatedAt: T0 }),
        ]),
        {},
      ),
    );
    expect(newerFirst.markers.map((m) => m.name)).toEqual(['Récente']);
    expect(newerFirst.invalid).toEqual([{ index: 1, reason: text('import.duplicateId') }]);

    const tie = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'dup', name: 'Première' }),
          rawMarker({ id: 'dup', name: 'Seconde' }),
        ]),
        {},
      ),
    );
    expect(tie.markers.map((m) => m.name)).toEqual(['Première']);
  });

  it("conserve l'ordre du fichier pour les marqueurs retenus", () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [rawMarker({ id: 'c' }), rawMarker({ id: 'a' }), rawMarker({ id: 'b' })]),
        {},
      ),
    );
    expect(result.markers.map((m) => m.id)).toEqual(['c', 'a', 'b']);
  });

  it('garde le joueur ou la faction le plus récent en cas de doublon', () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [], {
          players: [
            { ...PLAYER, name: 'Vieux', updatedAt: T1 },
            { ...PLAYER, name: 'Neuf', updatedAt: T2 },
          ],
          factions: [
            { ...FACTION, name: 'Neuve', updatedAt: T2 },
            { ...FACTION, name: 'Vieille', updatedAt: T1 },
          ],
        }),
        {},
      ),
    );
    expect(result.players.map((p) => p.name)).toEqual(['Neuf']);
    expect(result.factions.map((f) => f.name)).toEqual(['Neuve']);
  });

  it("compte nouveaux marqueurs, conflits et versions plus récentes face à l'existant", () => {
    const existing = {
      same: storedMarker('same', {}, T1),
      older: storedMarker('older', {}, T0),
      newer: storedMarker('newer', {}, T2),
    };
    const result = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'fresh', position: { u: 0.9, v: 0.9 }, name: 'Neuf' }),
          rawMarker({ id: 'same', name: existing.same.name, updatedAt: T1, createdAt: T0 }),
          rawMarker({ id: 'older', name: existing.older.name, updatedAt: T2, createdAt: T0 }),
          rawMarker({ id: 'newer', name: existing.newer.name, updatedAt: T1, createdAt: T0 }),
        ]),
        existing,
      ),
    );
    expect(result.newCount).toBe(1);
    expect(result.conflictCount).toBe(3);
    expect(result.newerCount).toBe(1);
    const toWrite = mergeMarkers(existing, result.markers).map((m) => m.id);
    expect(toWrite).toEqual(['fresh', 'older']);
  });

  it('détecte les quasi-doublons par proximité ou par nom', () => {
    const existing = { a: storedMarker('a', { position: { u: 0.1, v: 0.1 }, name: 'Port' }) };
    const result = accepted(
      analyzeImport(
        rawFile(5, [
          rawMarker({ id: 'near', name: 'Autre', position: { u: 0.102, v: 0.1 } }),
          rawMarker({ id: 'same-name', name: 'PORT', position: { u: 0.8, v: 0.8 } }),
          rawMarker({ id: 'far', name: 'Loin', position: { u: 0.5, v: 0.5 } }),
        ]),
        existing,
      ),
    );
    expect(result.nearDuplicateCount).toBe(2);
  });

  it('ne compte pas comme quasi-doublon un marqueur déjà présent sous le même identifiant', () => {
    const existing = { a: storedMarker('a', { name: 'Port' }) };
    const result = accepted(
      analyzeImport(
        rawFile(5, [rawMarker({ id: 'a', name: 'Port', position: { u: 0.1, v: 0.1 } })]),
        existing,
      ),
    );
    expect(result.nearDuplicateCount).toBe(0);
  });

  it('garde la dernière annotation de chaque lieu, ignore les vides et compte les invalides', () => {
    const result = accepted(
      analyzeImport(
        rawFile(5, [], {
          locationAnnotations: [
            { ...ANNOTATION, status: 'visited', updatedAt: T0 },
            { ...ANNOTATION, status: 'in_progress', updatedAt: T2 },
            { locationId: 'loc-vide', status: 'none', tags: [], dimmed: false, updatedAt: T1 },
            { locationId: 42 },
          ],
        }),
        {},
      ),
    );
    expect(result.locationAnnotations).toHaveLength(1);
    expect(result.locationAnnotations[0]?.status).toBe('in_progress');
    expect(result.invalidAnnotationCount).toBe(1);
  });
});

describe('describeInvalid', () => {
  it('numérote à partir de 1 et limite la liste à 20 lignes', () => {
    expect(MAX_LISTED_INVALID).toBe(20);
    const reason = text('import.duplicateId');
    const invalid = Array.from({ length: 25 }, (_, index) => ({ index, reason }));
    const { lines, more } = describeInvalid(invalid);
    expect(lines).toHaveLength(20);
    expect(translateText('fr-FR', lines[0]!)).toBe('#1 : identifiant en double');
    expect(translateText('fr-FR', lines[19]!)).toBe('#20 : identifiant en double');
    expect(more).toBe(5);
  });

  it('ne signale rien en trop sous la limite', () => {
    expect(describeInvalid([])).toEqual({ lines: [], more: 0 });
  });
});

describe('mergeMarkers', () => {
  it('ne garde que les marqueurs nouveaux ou plus récents', () => {
    const existing = { a: storedMarker('a', {}, T1) };
    const incoming = [
      storedMarker('a', { updatedAt: T1 }, T0),
      storedMarker('a', { updatedAt: T2 }, T0),
      storedMarker('b', {}, T0),
    ];
    expect(mergeMarkers(existing, incoming).map((m) => `${m.id}@${m.updatedAt}`)).toEqual([
      `a@${T2}`,
      `b@${T0}`,
    ]);
  });
});

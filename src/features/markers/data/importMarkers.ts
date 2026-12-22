import { z } from 'zod';
import { text, type LocalizedText } from '@/i18n/text';
import { foldLegacyRefs } from '@/lib/legacyRefs';
import { normalizeText } from '@/lib/normalizeText';
import {
  isAnnotationEmpty,
  MAX_LOCATION_ANNOTATIONS,
  mergeStatusNames,
  parseLocationAnnotation,
  type LocationAnnotation,
} from '@/features/user-annotations/model/annotations';
import {
  MAX_CUSTOM_RACES,
  MAX_DIPLOMACY_RELATIONS,
  MAX_FACTIONS,
  MAX_PLAYERS,
  customRaceSchema,
  diplomacyRelationSchema,
  foldLegacyLocationRef,
  serverFactionSchema,
  serverPlayerSchema,
  type CustomRace,
  type DiplomacyRelation,
  type ServerFaction,
  type ServerPlayer,
} from '@/features/multiplayer/model/multiplayer';
import { mergeCategoryNames } from '../model/customCategories';
import { mergeFilterNames } from '../model/customFilters';
import { MARKER_DEFAULTS, markerById, parseStoredMarker, type UserMarker } from '../model/marker';
import { EXPORT_FORMAT, EXPORT_SCHEMA_VERSION } from './exportMarkers';

export const IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_MARKERS = 5000;
export const NEAR_DUPLICATE_DISTANCE = 0.005;
const DUPLICATE_ID = text('import.duplicateId');
export const MAX_LISTED_INVALID = 20;

export type ImportErrorCode =
  'fileTooLarge' | 'invalidJson' | 'invalidFormat' | 'unsupportedVersion' | 'tooManyMarkers';

export type ImportFailure = {
  ok: false;
  code: ImportErrorCode;
  version?: number;
};

type ExportData = Record<string, unknown>;

export type RawMarkersExport = {
  format: typeof EXPORT_FORMAT;
  schemaVersion: number;
  exportedAt?: string;
  customFilters?: unknown;
  customCategories?: unknown;
  customStatuses?: unknown;
  locationAnnotations?: unknown;
  players?: unknown;
  factions?: unknown;
  customRaces?: unknown;
  diplomacyRelations?: unknown;
  markers: unknown[];
};

export type MigrationSteps = Readonly<Record<number, (data: ExportData) => ExportData>>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const LEGACY_REF_PAIRS = [
  ['ownerPlayerId', 'ownerPlayerIds'],
  ['factionId', 'factionIds'],
] as const;

function mapEntries(list: unknown, convert: (entry: unknown) => unknown): unknown {
  return Array.isArray(list) ? list.map(convert) : list;
}

const MIGRATION_STEPS: MigrationSteps = {
  1: (data) => ({
    ...data,
    markers: Array.isArray(data.markers)
      ? data.markers.map((entry: unknown) =>
          isPlainObject(entry)
            ? {
                icon: MARKER_DEFAULTS.icon,
                iconColor: MARKER_DEFAULTS.iconColor,
                tags: [],
                ...entry,
              }
            : entry,
        )
      : data.markers,
  }),
  2: (data) => ({
    ...data,
    customStatuses: Array.isArray(data.customStatuses) ? data.customStatuses : [],
    locationAnnotations: Array.isArray(data.locationAnnotations) ? data.locationAnnotations : [],
  }),
  3: (data) => ({
    ...data,
    players: Array.isArray(data.players) ? data.players : [],
    factions: Array.isArray(data.factions) ? data.factions : [],
  }),
  4: (data) => ({
    ...data,
    players: mapEntries(data.players, (player) => foldLegacyLocationRef(player)),
    markers: mapEntries(data.markers, (marker) => foldLegacyRefs(marker, LEGACY_REF_PAIRS)),
    locationAnnotations: mapEntries(data.locationAnnotations, (annotation) =>
      foldLegacyRefs(annotation, LEGACY_REF_PAIRS),
    ),
  }),
  5: (data) => ({
    ...data,
    customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
  }),
  6: (data) => ({
    ...data,
    customRaces: Array.isArray(data.customRaces) ? data.customRaces : [],
    diplomacyRelations: Array.isArray(data.diplomacyRelations) ? data.diplomacyRelations : [],
  }),
};

const exportedAtSchema = z.iso.datetime({ offset: true }).optional();

const invalidFormat = (): ImportFailure => ({ ok: false, code: 'invalidFormat' });

const unsupported = (version: number): ImportFailure => ({
  ok: false,
  code: 'unsupportedVersion',
  version,
});

export function migrateExport(
  raw: unknown,
  steps: MigrationSteps = MIGRATION_STEPS,
  target: number = EXPORT_SCHEMA_VERSION,
): { ok: true; data: RawMarkersExport } | ImportFailure {
  if (!isPlainObject(raw) || raw.format !== EXPORT_FORMAT) return invalidFormat();
  const declared = raw.schemaVersion;
  if (typeof declared !== 'number' || !Number.isInteger(declared) || declared < 1) {
    return invalidFormat();
  }
  if (declared > target) return unsupported(declared);
  if (!exportedAtSchema.safeParse(raw.exportedAt).success) return invalidFormat();

  let data: ExportData = raw;
  for (let version = declared; version < target; version += 1) {
    const step = steps[version];
    if (!step) return unsupported(declared);
    data = { ...step(data), schemaVersion: version + 1 };
  }
  if (!Array.isArray(data.markers)) return invalidFormat();
  return { ok: true, data: data as RawMarkersExport };
}

export type InvalidEntry = { index: number; reason: LocalizedText };

export type ImportAnalysis =
  | ImportFailure
  | {
      ok: true;
      markers: UserMarker[];
      customFilters: string[];
      customCategories: string[];
      customStatuses: string[];
      locationAnnotations: LocationAnnotation[];
      invalidAnnotationCount: number;
      players: ServerPlayer[];
      factions: ServerFaction[];
      customRaces: CustomRace[];
      diplomacyRelations: DiplomacyRelation[];
      invalidPlayerCount: number;
      invalidFactionCount: number;
      invalidCustomRaceCount: number;
      invalidDiplomacyRelationCount: number;
      newCount: number;
      conflictCount: number;
      newerCount: number;
      nearDuplicateCount: number;
      invalid: InvalidEntry[];
    };

const isNewer = (incoming: { updatedAt: string }, current: { updatedAt: string }) =>
  Date.parse(incoming.updatedAt) > Date.parse(current.updatedAt);

const isStored = (existing: Readonly<Record<string, UserMarker>>, id: string) =>
  Object.hasOwn(existing, id);

const CELL = NEAR_DUPLICATE_DISTANCE;
const cellKey = (cu: number, cv: number) => `${cu}:${cv}`;

function countNearDuplicates(
  incoming: readonly UserMarker[],
  existing: Readonly<Record<string, UserMarker>>,
): number {
  const stored = Object.values(existing);
  if (stored.length === 0 || incoming.length === 0) return 0;
  const names = new Set(stored.map((m) => normalizeText(m.name)));
  const grid = new Map<string, UserMarker[]>();
  for (const m of stored) {
    const key = cellKey(Math.floor(m.position.u / CELL), Math.floor(m.position.v / CELL));
    const bucket = grid.get(key);
    if (bucket) bucket.push(m);
    else grid.set(key, [m]);
  }
  let count = 0;
  for (const marker of incoming) {
    if (isStored(existing, marker.id)) continue;
    let near = names.has(normalizeText(marker.name));
    const cu = Math.floor(marker.position.u / CELL);
    const cv = Math.floor(marker.position.v / CELL);
    for (let du = -1; du <= 1 && !near; du += 1) {
      for (let dv = -1; dv <= 1 && !near; dv += 1) {
        near = (grid.get(cellKey(cu + du, cv + dv)) ?? []).some(
          (m) =>
            Math.hypot(m.position.u - marker.position.u, m.position.v - marker.position.v) <
            NEAR_DUPLICATE_DISTANCE,
        );
      }
    }
    if (near) count += 1;
  }
  return count;
}

function parseAnnotations(raw: unknown): { kept: LocationAnnotation[]; invalidCount: number } {
  if (!Array.isArray(raw)) return { kept: [], invalidCount: 0 };
  const byId = new Map<string, LocationAnnotation>();
  let invalidCount = 0;
  for (const entry of raw) {
    const annotation = parseLocationAnnotation(entry);
    if (!annotation) {
      invalidCount += 1;
      continue;
    }
    if (isAnnotationEmpty(annotation)) continue;
    const previous = byId.get(annotation.locationId);
    if (previous && !isNewer(annotation, previous)) continue;
    if (!previous && byId.size >= MAX_LOCATION_ANNOTATIONS) {
      invalidCount += 1;
      continue;
    }
    byId.set(annotation.locationId, annotation);
  }
  return { kept: [...byId.values()], invalidCount };
}

function parseEntities<T extends { id: string; updatedAt: string }>(
  raw: unknown,
  parse: (entry: unknown) => T | null,
  max: number,
): { kept: T[]; invalidCount: number } {
  if (!Array.isArray(raw)) return { kept: [], invalidCount: 0 };
  const byId = new Map<string, T>();
  let invalidCount = 0;
  for (const entry of raw) {
    const item = parse(entry);
    if (!item) {
      invalidCount += 1;
      continue;
    }
    const previous = byId.get(item.id);
    if (previous && !isNewer(item, previous)) continue;
    if (!previous && byId.size >= max) {
      invalidCount += 1;
      continue;
    }
    byId.set(item.id, item);
  }
  return { kept: [...byId.values()], invalidCount };
}

function parseServerPlayer(entry: unknown): ServerPlayer | null {
  const result = serverPlayerSchema.safeParse(entry);
  return result.success ? result.data : null;
}

function parseServerFaction(entry: unknown): ServerFaction | null {
  const result = serverFactionSchema.safeParse(entry);
  return result.success ? result.data : null;
}

function parseCustomRace(entry: unknown): CustomRace | null {
  const result = customRaceSchema.safeParse(entry);
  return result.success ? result.data : null;
}

function parseDiplomacyRelation(entry: unknown): DiplomacyRelation | null {
  const result = diplomacyRelationSchema.safeParse(entry);
  return result.success ? result.data : null;
}

export function analyzeImport(
  source: string,
  existing: Readonly<Record<string, UserMarker>>,
): ImportAnalysis {
  if (new Blob([source]).size > IMPORT_MAX_BYTES) {
    return { ok: false, code: 'fileTooLarge' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    // JSON invalide : erreur du fichier, signalée à l'utilisateur, pas une anomalie à tracer.
    return { ok: false, code: 'invalidJson' };
  }
  const migrated = migrateExport(parsed);
  if (!migrated.ok) return migrated;
  const { customRaces: rawRaces, diplomacyRelations: rawRelations } = migrated.data;
  if (
    (rawRaces !== undefined && !Array.isArray(rawRaces)) ||
    (rawRelations !== undefined && !Array.isArray(rawRelations))
  )
    return invalidFormat();
  if (migrated.data.markers.length > MAX_IMPORT_MARKERS) {
    return { ok: false, code: 'tooManyMarkers' };
  }

  const invalid: InvalidEntry[] = [];
  const kept = new Map<string, { index: number; marker: UserMarker }>();

  migrated.data.markers.forEach((entry, index) => {
    const result = parseStoredMarker(entry);
    if (!result.ok) {
      invalid.push({ index, reason: result.reason });
      return;
    }
    const { marker } = result;
    const previous = kept.get(marker.id);
    if (!previous) {
      kept.set(marker.id, { index, marker });
    } else if (isNewer(marker, previous.marker)) {
      invalid.push({ index: previous.index, reason: DUPLICATE_ID });
      kept.set(marker.id, { index, marker });
    } else {
      invalid.push({ index, reason: DUPLICATE_ID });
    }
  });

  const markers = [...kept.values()].sort((a, b) => a.index - b.index).map((k) => k.marker);
  let newCount = 0;
  let conflictCount = 0;
  let newerCount = 0;
  for (const marker of markers) {
    const current = markerById(existing, marker.id);
    if (!current) newCount += 1;
    else {
      conflictCount += 1;
      if (isNewer(marker, current)) newerCount += 1;
    }
  }
  invalid.sort((a, b) => a.index - b.index);
  const declaredFilters = Array.isArray(migrated.data.customFilters)
    ? (migrated.data.customFilters as unknown[])
    : [];
  const customFilters = mergeFilterNames(
    declaredFilters,
    markers.flatMap((m) => m.tags),
  );
  const customCategories = mergeCategoryNames(
    Array.isArray(migrated.data.customCategories)
      ? (migrated.data.customCategories as unknown[])
      : [],
    markers.map((m) => m.category),
  );
  const { kept: locationAnnotations, invalidCount: invalidAnnotationCount } = parseAnnotations(
    migrated.data.locationAnnotations,
  );
  const customStatuses = mergeStatusNames(
    Array.isArray(migrated.data.customStatuses) ? (migrated.data.customStatuses as unknown[]) : [],
    markers.map((m) => m.status),
    locationAnnotations.map((a) => a.status),
  );
  const { kept: players, invalidCount: invalidPlayerCount } = parseEntities(
    migrated.data.players,
    parseServerPlayer,
    MAX_PLAYERS,
  );
  const { kept: factions, invalidCount: invalidFactionCount } = parseEntities(
    migrated.data.factions,
    parseServerFaction,
    MAX_FACTIONS,
  );
  const { kept: customRaces, invalidCount: invalidCustomRaceCount } = parseEntities(
    rawRaces,
    parseCustomRace,
    MAX_CUSTOM_RACES,
  );
  const { kept: diplomacyRelations, invalidCount: invalidDiplomacyRelationCount } = parseEntities(
    rawRelations,
    parseDiplomacyRelation,
    MAX_DIPLOMACY_RELATIONS,
  );
  return {
    ok: true,
    markers,
    customFilters,
    customCategories,
    customStatuses,
    locationAnnotations,
    invalidAnnotationCount,
    players,
    factions,
    customRaces,
    diplomacyRelations,
    invalidPlayerCount,
    invalidFactionCount,
    invalidCustomRaceCount,
    invalidDiplomacyRelationCount,
    newCount,
    conflictCount,
    newerCount,
    nearDuplicateCount: countNearDuplicates(markers, existing),
    invalid,
  };
}

export function mergeMarkers(
  existing: Readonly<Record<string, UserMarker>>,
  incoming: readonly UserMarker[],
): UserMarker[] {
  return incoming.filter((marker) => {
    const current = markerById(existing, marker.id);
    return !current || isNewer(marker, current);
  });
}

export function describeInvalid(invalid: readonly InvalidEntry[]): {
  lines: LocalizedText[];
  more: number;
} {
  return {
    lines: invalid
      .slice(0, MAX_LISTED_INVALID)
      .map(({ index, reason }) => text('import.invalidEntry', { index: index + 1, reason })),
    more: Math.max(0, invalid.length - MAX_LISTED_INVALID),
  };
}

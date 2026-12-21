import type { UserMarkersDb } from '@/features/markers/data/db';
import {
  startSecondaryPersistence,
  type SecondaryHandle,
  type TableWrite,
} from '@/features/markers/data/secondaryPersistence';
import type { TabChannel } from '@/features/markers/data/tabSync';
import { normalizeText } from '@/lib/normalizeText';
import { mergeLists, mergeMaps } from '@/lib/threeWayMerge';
import {
  mergeStatusNames,
  parseLocationAnnotation,
  type LocationAnnotation,
} from '../model/annotations';
import { useAnnotationsStore, type AnnotationsRecord } from '../state/annotationsStore';

export type LoadedAnnotations = { customStatuses: string[]; annotations: LocationAnnotation[] };

export async function loadAnnotations(db: UserMarkersDb): Promise<LoadedAnnotations> {
  const [statusRows, annotationRows] = await Promise.all([
    db.customStatuses.toArray(),
    db.locationAnnotations.toArray(),
  ]);
  const annotations: LocationAnnotation[] = [];
  for (const row of annotationRows) {
    const parsed = parseLocationAnnotation(row);
    if (parsed) annotations.push(parsed);
  }
  return { customStatuses: mergeStatusNames(statusRows.map((row) => row.name)), annotations };
}

function sameAnnotation(a: LocationAnnotation, b: LocationAnnotation): boolean {
  return (
    a.locationId === b.locationId &&
    a.status === b.status &&
    a.dimmed === b.dimmed &&
    sameList(a.ownerPlayerIds ?? [], b.ownerPlayerIds ?? []) &&
    sameList(a.factionIds ?? [], b.factionIds ?? []) &&
    a.labelColor === b.labelColor &&
    a.iconColor === b.iconColor &&
    a.showLabel === b.showLabel &&
    a.updatedAt === b.updatedAt &&
    sameList(a.tags, b.tags)
  );
}

function sameOptionalAnnotation(
  a: LocationAnnotation | undefined,
  b: LocationAnnotation | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return sameAnnotation(a, b);
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function toRecord(list: readonly LocationAnnotation[]): AnnotationsRecord {
  const record: AnnotationsRecord = {};
  for (const annotation of list) record[annotation.locationId] = annotation;
  return record;
}

const asMap = (record: AnnotationsRecord) => new Map(Object.entries(record));

export function startAnnotationsPersistence(
  db: UserMarkersDb,
  opts: { channel?: TabChannel | null } = {},
): SecondaryHandle {
  let persistedStatuses: string[] = [];
  let persistedAnnotations: AnnotationsRecord = {};

  return startSecondaryPersistence(
    db,
    {
      store: 'annotations',
      label: 'le suivi des lieux',
      tables: ['customStatuses', 'locationAnnotations'],

      async load() {
        const loaded = await loadAnnotations(db);
        useAnnotationsStore.getState().hydrateFromDb(loaded.customStatuses, loaded.annotations);
        persistedStatuses = mergeStatusNames(loaded.customStatuses);
        persistedAnnotations = toRecord(loaded.annotations);
      },

      async reload() {
        const loaded = await loadAnnotations(db);
        const remote = toRecord(loaded.annotations);
        const { customStatuses, annotations } = useAnnotationsStore.getState();
        const merged = mergeMaps(
          asMap(persistedAnnotations),
          asMap(annotations),
          asMap(remote),
          sameOptionalAnnotation,
        );
        const statuses = mergeStatusNames(
          mergeLists(persistedStatuses, customStatuses, loaded.customStatuses),
        );
        persistedStatuses = mergeStatusNames(loaded.customStatuses);
        persistedAnnotations = remote;
        useAnnotationsStore.getState().applyRemote(statuses, Object.fromEntries(merged));
      },

      plan() {
        const { customStatuses, annotations } = useAnnotationsStore.getState();
        const statusesChanged = !sameList(customStatuses, persistedStatuses);
        const puts = Object.values(annotations).filter(
          (a) =>
            !Object.hasOwn(persistedAnnotations, a.locationId) ||
            !sameAnnotation(persistedAnnotations[a.locationId]!, a),
        );
        const deletes = Object.keys(persistedAnnotations).filter(
          (id) => !Object.hasOwn(annotations, id),
        );
        if (!statusesChanged && puts.length === 0 && deletes.length === 0) return null;
        const writes: TableWrite[] = [];
        if (statusesChanged) {
          writes.push({
            table: 'customStatuses',
            clear: true,
            puts: customStatuses.map((name) => ({ id: normalizeText(name), name })),
            deletes: [],
          });
        }
        writes.push({ table: 'locationAnnotations', puts, deletes });
        return {
          writes,
          commit() {
            persistedStatuses = customStatuses;
            persistedAnnotations = annotations;
          },
        };
      },

      invalidate() {
        persistedStatuses = [];
        persistedAnnotations = {};
      },

      subscribe(onChange) {
        return useAnnotationsStore.subscribe((state, previous) => {
          if (
            state.customStatuses !== previous.customStatuses ||
            state.annotations !== previous.annotations
          ) {
            onChange();
          }
        });
      },
    },
    opts,
  );
}

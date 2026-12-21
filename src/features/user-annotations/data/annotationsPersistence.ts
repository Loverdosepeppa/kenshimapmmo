import type { UserMarkersDb } from '@/features/markers/data/db';
import { normalizeText } from '@/lib/normalizeText';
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

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function startAnnotationsPersistence(db: UserMarkersDb): () => void {
  let stopped = false;
  let ready = false;
  let persistedStatuses: string[] = [];
  let persistedAnnotations: AnnotationsRecord = {};
  let queue: Promise<void> = Promise.resolve();

  const save = () => {
    queue = queue
      .then(async () => {
        if (stopped) return;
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
        if (!statusesChanged && puts.length === 0 && deletes.length === 0) return;
        await db.transaction('rw', db.customStatuses, db.locationAnnotations, async () => {
          if (statusesChanged) {
            await db.customStatuses.clear();
            await db.customStatuses.bulkPut(
              customStatuses.map((name) => ({ id: normalizeText(name), name })),
            );
          }
          if (deletes.length > 0) await db.locationAnnotations.bulkDelete(deletes);
          if (puts.length > 0) await db.locationAnnotations.bulkPut(puts);
        });
        persistedStatuses = customStatuses;
        persistedAnnotations = annotations;
      })
      .catch(() => undefined);
  };

  const unsubscribe = useAnnotationsStore.subscribe((state, previous) => {
    if (!ready) return;
    if (
      state.customStatuses !== previous.customStatuses ||
      state.annotations !== previous.annotations
    ) {
      save();
    }
  });

  loadAnnotations(db)
    .then((loaded) => {
      if (stopped) return;
      useAnnotationsStore.getState().hydrateFromDb(loaded.customStatuses, loaded.annotations);
      persistedStatuses = mergeStatusNames(loaded.customStatuses);
      persistedAnnotations = {};
      for (const annotation of loaded.annotations) {
        persistedAnnotations[annotation.locationId] = annotation;
      }
      ready = true;
      save();
    })
    .catch(() => {
      ready = false;
    });

  return () => {
    stopped = true;
    unsubscribe();
  };
}

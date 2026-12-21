import { create } from 'zustand';
import { MAX_REF_IDS, dedupeIds, sameIds } from '@/lib/legacyRefs';
import { normalizeText } from '@/lib/normalizeText';
import {
  cleanStatusName,
  isAnnotationEmpty,
  MAX_ANNOTATION_TAG_LENGTH,
  MAX_ANNOTATION_TAGS,
  MAX_CUSTOM_STATUSES,
  MAX_LOCATION_ANNOTATIONS,
  mergeStatusNames,
  parseLocationAnnotation,
  type LocationAnnotation,
} from '../model/annotations';

export type AnnotationsRecord = Record<string, LocationAnnotation>;

type RefField = 'ownerPlayerIds' | 'factionIds';

type AnnotationsState = {
  customStatuses: string[];
  annotations: AnnotationsRecord;
  hydrated: boolean;
};

type AnnotationsActions = {
  addCustomStatus(name: string): boolean;
  removeCustomStatus(name: string): void;
  setLocationStatus(locationId: string, status: string, now?: Date): void;
  toggleLocationTag(locationId: string, tag: string, now?: Date): void;
  setLocationDimmed(locationId: string, dimmed: boolean, now?: Date): void;
  toggleLocationOwner(locationId: string, playerId: string, now?: Date): void;
  setLocationOwners(locationId: string, ids: readonly string[], now?: Date): void;
  toggleLocationFaction(locationId: string, factionId: string, now?: Date): void;
  setLocationFactions(locationId: string, ids: readonly string[], now?: Date): void;
  setLocationLabelColor(locationId: string, color: string | undefined, now?: Date): void;
  setLocationIconColor(locationId: string, color: string | undefined, now?: Date): void;
  setLocationShowLabel(locationId: string, show: boolean | undefined, now?: Date): void;
  clearDeletedPlayerRefs(playerId: string, now?: Date): void;
  clearDeletedFactionRefs(factionId: string, now?: Date): void;
  clearLocationsByStatus(status: string, now?: string): number;
  clearAllDimmedLocations(now?: string): number;
  clearLocationsByTag(tag: string, now?: string): number;
  clearAllLocationAnnotations(): number;
  clearLocationAnnotation(locationId: string): void;
  hydrateFromDb(customStatuses: readonly unknown[], annotations: readonly unknown[]): void;
  mergeFromImport(customStatuses: readonly unknown[], annotations: readonly unknown[]): void;
  replaceFromImport(customStatuses: readonly unknown[], annotations: readonly unknown[]): void;
  applyRemote(customStatuses: string[], annotations: AnnotationsRecord): void;
};

export type AnnotationsStore = AnnotationsState & AnnotationsActions;

function toRecord(list: readonly unknown[]): AnnotationsRecord {
  const record: AnnotationsRecord = {};
  for (const raw of list) {
    const annotation = parseLocationAnnotation(raw);
    if (!annotation || isAnnotationEmpty(annotation)) continue;
    const previous = Object.hasOwn(record, annotation.locationId)
      ? record[annotation.locationId]
      : undefined;
    if (previous && Date.parse(previous.updatedAt) >= Date.parse(annotation.updatedAt)) continue;
    if (!previous && Object.keys(record).length >= MAX_LOCATION_ANNOTATIONS) continue;
    record[annotation.locationId] = annotation;
  }
  return record;
}

function blank(locationId: string, now: Date): LocationAnnotation {
  return { locationId, status: 'none', tags: [], dimmed: false, updatedAt: now.toISOString() };
}

function currentOf(
  annotations: AnnotationsRecord,
  locationId: string,
  now: Date,
): LocationAnnotation {
  return Object.hasOwn(annotations, locationId) ? annotations[locationId]! : blank(locationId, now);
}

function withAnnotation(
  annotations: AnnotationsRecord,
  next: LocationAnnotation,
): AnnotationsRecord | null {
  const parsed = parseLocationAnnotation(next);
  if (!parsed) return null;
  const result = { ...annotations };
  if (isAnnotationEmpty(parsed)) delete result[parsed.locationId];
  else if (
    !Object.hasOwn(result, parsed.locationId) &&
    Object.keys(result).length >= MAX_LOCATION_ANNOTATIONS
  ) {
    return null;
  } else result[parsed.locationId] = parsed;
  return result;
}

function withoutRef(
  annotations: AnnotationsRecord,
  field: RefField,
  id: string,
  now: Date,
): AnnotationsRecord | null {
  const result: AnnotationsRecord = {};
  let changed = false;
  for (const annotation of Object.values(annotations)) {
    const ids = annotation[field];
    if (!ids?.includes(id)) {
      result[annotation.locationId] = annotation;
      continue;
    }
    changed = true;
    const next = { ...annotation, updatedAt: now.toISOString() };
    const remaining = ids.filter((known) => known !== id);
    if (remaining.length > 0) next[field] = remaining;
    else delete next[field];
    if (!isAnnotationEmpty(next)) result[annotation.locationId] = next;
  }
  return changed ? result : null;
}

function withIds(
  annotations: AnnotationsRecord,
  locationId: string,
  field: RefField,
  change: (ids: readonly string[]) => readonly string[],
  now: Date,
): AnnotationsRecord | null {
  const current = currentOf(annotations, locationId, now);
  const before = current[field] ?? [];
  const after = dedupeIds(change(before)).slice(0, MAX_REF_IDS);
  if (sameIds(before, after)) return null;
  const next: LocationAnnotation = { ...current, updatedAt: now.toISOString() };
  if (after.length > 0) next[field] = after;
  else delete next[field];
  return withAnnotation(annotations, next);
}

function toggledId(ids: readonly string[], id: string): readonly string[] {
  return ids.includes(id) ? ids.filter((known) => known !== id) : [...ids, id];
}

function bulkUpdate(
  annotations: AnnotationsRecord,
  matches: (annotation: LocationAnnotation) => boolean,
  change: (annotation: LocationAnnotation) => LocationAnnotation,
  now: string,
): { annotations: AnnotationsRecord; count: number } {
  const result: AnnotationsRecord = {};
  let count = 0;
  for (const annotation of Object.values(annotations)) {
    if (!matches(annotation)) {
      result[annotation.locationId] = annotation;
      continue;
    }
    count += 1;
    const next = { ...change(annotation), updatedAt: now };
    if (!isAnnotationEmpty(next)) result[annotation.locationId] = next;
  }
  return { annotations: result, count };
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export const useAnnotationsStore = create<AnnotationsStore>()((set, get) => ({
  customStatuses: [],
  annotations: {},
  hydrated: false,

  addCustomStatus: (raw) => {
    const name = cleanStatusName(raw);
    const { customStatuses } = get();
    if (name === null || customStatuses.length >= MAX_CUSTOM_STATUSES) return false;
    const key = normalizeText(name);
    if (customStatuses.some((known) => normalizeText(known) === key)) return false;
    set({ customStatuses: mergeStatusNames(customStatuses, [name]) });
    return true;
  },

  removeCustomStatus: (name) =>
    set((s) => {
      if (!s.customStatuses.includes(name)) return s;
      const annotations: AnnotationsRecord = {};
      for (const annotation of Object.values(s.annotations)) {
        if (annotation.status !== name) {
          annotations[annotation.locationId] = annotation;
        } else if (!isAnnotationEmpty({ ...annotation, status: 'none' })) {
          annotations[annotation.locationId] = { ...annotation, status: 'none' };
        }
      }
      return { customStatuses: s.customStatuses.filter((known) => known !== name), annotations };
    }),

  setLocationStatus: (locationId, status, now = new Date()) =>
    set((s) => {
      const current = currentOf(s.annotations, locationId, now);
      if (current.status === status) return s;
      const next = withAnnotation(s.annotations, {
        ...current,
        status,
        updatedAt: now.toISOString(),
      });
      return next ? { annotations: next } : s;
    }),

  toggleLocationTag: (locationId, tag, now = new Date()) =>
    set((s) => {
      const clean = tag.trim();
      if (clean === '' || clean.length > MAX_ANNOTATION_TAG_LENGTH) return s;
      const current = currentOf(s.annotations, locationId, now);
      const has = current.tags.includes(clean);
      if (!has && current.tags.length >= MAX_ANNOTATION_TAGS) return s;
      const tags = has ? current.tags.filter((t) => t !== clean) : [...current.tags, clean];
      const next = withAnnotation(s.annotations, {
        ...current,
        tags,
        updatedAt: now.toISOString(),
      });
      return next ? { annotations: next } : s;
    }),

  setLocationDimmed: (locationId, dimmed, now = new Date()) =>
    set((s) => {
      const current = currentOf(s.annotations, locationId, now);
      if (current.dimmed === dimmed) return s;
      const next = withAnnotation(s.annotations, {
        ...current,
        dimmed,
        updatedAt: now.toISOString(),
      });
      return next ? { annotations: next } : s;
    }),

  toggleLocationOwner: (locationId, playerId, now = new Date()) =>
    set((s) => {
      const change = (ids: readonly string[]) => toggledId(ids, playerId);
      const annotations = withIds(s.annotations, locationId, 'ownerPlayerIds', change, now);
      return annotations ? { annotations } : s;
    }),

  setLocationOwners: (locationId, ids, now = new Date()) =>
    set((s) => {
      const annotations = withIds(s.annotations, locationId, 'ownerPlayerIds', () => ids, now);
      return annotations ? { annotations } : s;
    }),

  toggleLocationFaction: (locationId, factionId, now = new Date()) =>
    set((s) => {
      const change = (ids: readonly string[]) => toggledId(ids, factionId);
      const annotations = withIds(s.annotations, locationId, 'factionIds', change, now);
      return annotations ? { annotations } : s;
    }),

  setLocationFactions: (locationId, ids, now = new Date()) =>
    set((s) => {
      const annotations = withIds(s.annotations, locationId, 'factionIds', () => ids, now);
      return annotations ? { annotations } : s;
    }),

  setLocationLabelColor: (locationId, color, now = new Date()) =>
    set((s) => {
      const current = currentOf(s.annotations, locationId, now);
      const normalized = color?.toLowerCase();
      if (current.labelColor === normalized) return s;
      const next: LocationAnnotation = { ...current, updatedAt: now.toISOString() };
      if (normalized === undefined) delete next.labelColor;
      else next.labelColor = normalized;
      const annotations = withAnnotation(s.annotations, next);
      return annotations ? { annotations } : s;
    }),

  setLocationIconColor: (locationId, color, now = new Date()) =>
    set((s) => {
      const current = currentOf(s.annotations, locationId, now);
      const normalized = color?.toLowerCase();
      if (current.iconColor === normalized) return s;
      const next: LocationAnnotation = { ...current, updatedAt: now.toISOString() };
      if (normalized === undefined) delete next.iconColor;
      else next.iconColor = normalized;
      const annotations = withAnnotation(s.annotations, next);
      return annotations ? { annotations } : s;
    }),

  setLocationShowLabel: (locationId, show, now = new Date()) =>
    set((s) => {
      const current = currentOf(s.annotations, locationId, now);
      if (current.showLabel === show) return s;
      const next: LocationAnnotation = { ...current, updatedAt: now.toISOString() };
      if (show === undefined) delete next.showLabel;
      else next.showLabel = show;
      const annotations = withAnnotation(s.annotations, next);
      return annotations ? { annotations } : s;
    }),

  clearDeletedPlayerRefs: (playerId, now = new Date()) =>
    set((s) => {
      const annotations = withoutRef(s.annotations, 'ownerPlayerIds', playerId, now);
      return annotations ? { annotations } : s;
    }),

  clearDeletedFactionRefs: (factionId, now = new Date()) =>
    set((s) => {
      const annotations = withoutRef(s.annotations, 'factionIds', factionId, now);
      return annotations ? { annotations } : s;
    }),

  clearLocationsByStatus: (status, now = new Date().toISOString()) => {
    if (status === 'none') return 0;
    const result = bulkUpdate(
      get().annotations,
      (a) => a.status === status,
      (a) => ({ ...a, status: 'none' }),
      now,
    );
    if (result.count > 0) set({ annotations: result.annotations });
    return result.count;
  },

  clearAllDimmedLocations: (now = new Date().toISOString()) => {
    const result = bulkUpdate(
      get().annotations,
      (a) => a.dimmed,
      (a) => ({ ...a, dimmed: false }),
      now,
    );
    if (result.count > 0) set({ annotations: result.annotations });
    return result.count;
  },

  clearLocationsByTag: (tag, now = new Date().toISOString()) => {
    const result = bulkUpdate(
      get().annotations,
      (a) => a.tags.includes(tag),
      (a) => ({ ...a, tags: a.tags.filter((known) => known !== tag) }),
      now,
    );
    if (result.count > 0) set({ annotations: result.annotations });
    return result.count;
  },

  clearAllLocationAnnotations: () => {
    const count = Object.keys(get().annotations).length;
    if (count > 0) set({ annotations: Object.create(null) as AnnotationsRecord });
    return count;
  },

  clearLocationAnnotation: (locationId) =>
    set((s) => {
      if (!Object.hasOwn(s.annotations, locationId)) return s;
      const annotations = { ...s.annotations };
      delete annotations[locationId];
      return { annotations };
    }),

  hydrateFromDb: (customStatuses, annotations) =>
    set((s) => {
      const merged = mergeStatusNames(s.customStatuses, customStatuses);
      return {
        customStatuses: sameList(merged, s.customStatuses) ? s.customStatuses : merged,
        annotations: { ...toRecord(annotations), ...s.annotations },
        hydrated: true,
      };
    }),

  mergeFromImport: (customStatuses, annotations) =>
    set((s) => {
      const incoming = toRecord(annotations);
      const merged: AnnotationsRecord = { ...s.annotations };
      for (const annotation of Object.values(incoming)) {
        const current = Object.hasOwn(merged, annotation.locationId)
          ? merged[annotation.locationId]
          : undefined;
        if (current && Date.parse(annotation.updatedAt) <= Date.parse(current.updatedAt)) continue;
        if (!current && Object.keys(merged).length >= MAX_LOCATION_ANNOTATIONS) continue;
        merged[annotation.locationId] = annotation;
      }
      return {
        customStatuses: mergeStatusNames(
          s.customStatuses,
          customStatuses,
          Object.values(merged).map((a) => a.status),
        ),
        annotations: merged,
      };
    }),

  replaceFromImport: (customStatuses, annotations) => {
    const record = toRecord(annotations);
    set({
      customStatuses: mergeStatusNames(
        customStatuses,
        Object.values(record).map((a) => a.status),
      ),
      annotations: record,
    });
  },

  applyRemote: (customStatuses, annotations) =>
    set((s) => ({
      customStatuses: sameList(customStatuses, s.customStatuses)
        ? s.customStatuses
        : customStatuses,
      annotations,
    })),
}));

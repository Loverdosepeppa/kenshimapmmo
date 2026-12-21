import { create } from 'zustand';
import { sameIds } from '@/lib/legacyRefs';
import { readSession } from '@/lib/sessionPersist';
import { clampNormalized, type NormalizedPoint } from '@/map/coords';
import type { MarkerFilters, MarkerSort } from '../model/filterMarkers';
import {
  MAX_CUSTOM_FILTERS,
  cleanFilterName,
  hasFilterName,
  mergeFilterNames,
} from '../model/customFilters';
import {
  MAX_CUSTOM_CATEGORIES,
  cleanCategoryName,
  hasCategoryName,
  mergeCategoryNames,
} from '../model/customCategories';
import { isCreateDraftDirty, isEditDraftDirty } from '../model/draftDirty';
import { MARKERS_FILTERS_KEY, parseMarkerFilters } from '../model/sessionFilters';
import {
  createMarker,
  draftAt,
  draftErrorCode,
  markerById,
  sameMarker,
  sameTags,
  updateMarker,
  userMarkerSchema,
  type DraftErrorCode,
  type MarkerCategory,
  type MarkerDraft,
  type UserMarker,
} from '../model/marker';

export type MarkerMode = 'pan' | 'add';

export type { MarkerFilters };

export type SheetState =
  | { kind: 'closed' }
  | { kind: 'create'; draft: MarkerDraft; confirmingDiscard?: boolean }
  | { kind: 'view'; id: string; confirmDelete?: boolean }
  | {
      kind: 'edit';
      id: string;
      draft: MarkerDraft;
      original: UserMarker;
      confirmingDiscard?: boolean;
    };

export type DraftConflict = { id: string; kind: 'modified' | 'deleted' };

export type DraftConflictChoice = 'overwrite' | 'abandon' | 'back';

type MarkersState = {
  markers: Record<string, UserMarker>;
  hydrated: boolean;
  replaceToken: number;
  mode: MarkerMode;
  sheet: SheetState;
  draftError: DraftErrorCode | null;
  draftConflict: DraftConflict | null;
  filters: MarkerFilters;
  customFilters: string[];
  customCategories: string[];
};

type MarkersActions = {
  setMode(mode: MarkerMode): void;
  toggleAddMode(): void;
  startCreate(position: NormalizedPoint): void;
  movePreview(position: NormalizedPoint): void;
  updateDraft(patch: Partial<MarkerDraft>): void;
  saveDraft(now?: Date): UserMarker | null;
  resolveDraftConflict(choice: DraftConflictChoice, now?: Date): UserMarker | null;
  openMarker(id: string): void;
  startEdit(id: string): void;
  cancelEdit(): void;
  askDiscard(): void;
  dismissDiscard(): void;
  requestDelete(): void;
  cancelDelete(): void;
  closeSheet(): void;
  moveMarker(id: string, position: NormalizedPoint, now?: Date): void;
  deleteMarker(id: string): UserMarker | undefined;
  replaceAll(markers: UserMarker[]): void;
  upsertMany(markers: UserMarker[]): void;
  clearDeletedPlayerRefs(playerId: string, now?: Date): void;
  clearDeletedFactionRefs(factionId: string, now?: Date): void;
  applySync(markers: Readonly<Record<string, UserMarker>>): void;
  setQuery(query: string): void;
  toggleCategory(category: MarkerCategory): void;
  toggleStatus(status: string): void;
  toggleTagFilter(tag: string): void;
  setSortBy(sortBy: MarkerSort): void;
  resetFilters(): void;
  addCustomFilter(name: string): boolean;
  removeCustomFilter(name: string): void;
  hydrateCustomFilters(names: readonly string[]): void;
  replaceCustomFilters(names: readonly string[]): void;
  addCustomCategory(name: string): boolean;
  removeCustomCategory(name: string): void;
  hydrateCustomCategories(names: readonly string[]): void;
  replaceCustomCategories(names: readonly string[]): void;
  hydrate(markers: UserMarker[]): void;
};

export type MarkersStore = MarkersState & MarkersActions;

function toRecord(markers: readonly UserMarker[]): Record<string, UserMarker> {
  const record: Record<string, UserMarker> = {};
  for (const marker of markers) record[marker.id] = marker;
  return record;
}

function toDraft(marker: UserMarker): MarkerDraft {
  return {
    name: marker.name,
    description: marker.description,
    position: { ...marker.position },
    shape: marker.shape,
    color: marker.color,
    size: marker.size,
    category: marker.category,
    status: marker.status,
    icon: marker.icon,
    iconColor: marker.iconColor,
    tags: [...marker.tags],
    ...(marker.labelPosition !== undefined ? { labelPosition: marker.labelPosition } : {}),
    ...(marker.labelSize !== undefined ? { labelSize: marker.labelSize } : {}),
    ...(marker.labelColor !== undefined ? { labelColor: marker.labelColor } : {}),
    ...(marker.labelFont !== undefined ? { labelFont: marker.labelFont } : {}),
    ...(marker.ownerPlayerIds?.length ? { ownerPlayerIds: [...marker.ownerPlayerIds] } : {}),
    ...(marker.factionIds?.length ? { factionIds: [...marker.factionIds] } : {}),
  };
}

function sameContent(a: UserMarker, b: UserMarker): boolean {
  const {
    name,
    description,
    position,
    shape,
    color,
    size,
    category,
    status,
    icon,
    iconColor,
    tags,
    labelPosition,
    labelSize,
    labelColor,
    labelFont,
    ownerPlayerIds,
    factionIds,
  } = toDraft(a);
  return (
    name === b.name &&
    description === b.description &&
    position.u === b.position.u &&
    position.v === b.position.v &&
    shape === b.shape &&
    color === b.color &&
    size === b.size &&
    category === b.category &&
    status === b.status &&
    icon === b.icon &&
    iconColor === b.iconColor &&
    labelPosition === b.labelPosition &&
    labelSize === b.labelSize &&
    labelColor === b.labelColor &&
    labelFont === b.labelFont &&
    sameIds(ownerPlayerIds, b.ownerPlayerIds) &&
    sameIds(factionIds, b.factionIds) &&
    sameTags(tags, b.tags)
  );
}

function recreateMarker(
  original: UserMarker,
  draft: MarkerDraft,
  now: Date = new Date(),
): UserMarker {
  const updatedAt =
    Date.parse(original.createdAt) > now.getTime() ? original.createdAt : now.toISOString();
  return userMarkerSchema.parse({ ...original, ...draft, updatedAt });
}

function clearedRefs(
  markers: Record<string, UserMarker>,
  field: 'ownerPlayerIds' | 'factionIds',
  id: string,
  now: Date,
): { markers: Record<string, UserMarker> } | null {
  const next = { ...markers };
  let changed = false;
  for (const marker of Object.values(markers)) {
    const ids = marker[field];
    if (!ids?.includes(id)) continue;
    const rest = { ...marker };
    const remaining = ids.filter((known) => known !== id);
    if (remaining.length > 0) rest[field] = remaining;
    else delete rest[field];
    next[marker.id] = updateMarker(rest, {}, now);
    changed = true;
  }
  return changed ? { markers: next } : null;
}

function sheetShowing(sheet: SheetState, id: string): boolean {
  return (sheet.kind === 'view' || sheet.kind === 'edit') && sheet.id === id;
}

export function isSheetDirty(sheet: SheetState): boolean {
  if (sheet.kind === 'create') return isCreateDraftDirty(sheet.draft);
  if (sheet.kind === 'edit') return isEditDraftDirty(sheet.draft, sheet.original);
  return false;
}

function withMode(state: MarkersState, mode: MarkerMode): Partial<MarkersState> {
  if (mode === 'add' || state.sheet.kind !== 'create') return { mode };
  if (isSheetDirty(state.sheet)) return { mode };
  return { mode, sheet: { kind: 'closed' }, draftError: null };
}

const emptyFilters = (): MarkerFilters => ({
  query: '',
  categories: new Set(),
  statuses: new Set(),
  tags: new Set(),
  sortBy: 'name',
});

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

export const useMarkersStore = create<MarkersStore>()((set, get) => ({
  markers: {},
  hydrated: false,
  replaceToken: 0,
  mode: 'pan',
  sheet: { kind: 'closed' },
  draftError: null,
  draftConflict: null,
  filters: parseMarkerFilters(readSession(MARKERS_FILTERS_KEY)),
  customFilters: [],
  customCategories: [],

  setMode: (mode) => set((s) => withMode(s, mode)),
  toggleAddMode: () => set((s) => withMode(s, s.mode === 'add' ? 'pan' : 'add')),

  startCreate: (position) =>
    set({
      sheet: { kind: 'create', draft: draftAt(clampNormalized(position)) },
      draftError: null,
    }),

  movePreview: (position) => {
    const { sheet } = get();
    if (sheet.kind !== 'create') return;
    set({
      sheet: { kind: 'create', draft: { ...sheet.draft, position: clampNormalized(position) } },
      draftError: null,
    });
  },

  updateDraft: (patch) =>
    set((s) => {
      if (s.sheet.kind !== 'create' && s.sheet.kind !== 'edit') return s;
      return { sheet: { ...s.sheet, draft: { ...s.sheet.draft, ...patch } }, draftError: null };
    }),

  saveDraft: (now) => {
    const { sheet, markers } = get();
    try {
      if (sheet.kind === 'create') {
        const created = createMarker(sheet.draft, now);
        set({
          markers: { ...markers, [created.id]: created },
          sheet: { kind: 'view', id: created.id },
          mode: 'pan',
          draftError: null,
        });
        return created;
      }
      if (sheet.kind === 'edit') {
        const current = markerById(markers, sheet.id);
        if (!current) {
          set({ draftConflict: { id: sheet.id, kind: 'deleted' } });
          return null;
        }
        if (!sameMarker(current, sheet.original)) {
          set({ draftConflict: { id: sheet.id, kind: 'modified' } });
          return null;
        }
        const updated = updateMarker(current, sheet.draft, now);
        if (sameContent(current, updated)) {
          set({ sheet: { kind: 'view', id: current.id }, draftError: null });
          return current;
        }
        set({
          markers: { ...markers, [updated.id]: updated },
          sheet: { kind: 'view', id: updated.id },
          draftError: null,
        });
        return updated;
      }
      return null;
    } catch (error) {
      set({ draftError: draftErrorCode(error) });
      return null;
    }
  },

  resolveDraftConflict: (choice, now) => {
    const { sheet, markers, draftConflict } = get();
    if (!draftConflict || sheet.kind !== 'edit' || choice === 'back') {
      set({ draftConflict: null });
      return null;
    }
    const current = markerById(markers, sheet.id);
    if (choice === 'abandon') {
      set({
        draftConflict: null,
        draftError: null,
        sheet: current ? { kind: 'view', id: sheet.id } : { kind: 'closed' },
      });
      return null;
    }
    try {
      const saved = current
        ? updateMarker(current, sheet.draft, now)
        : recreateMarker(sheet.original, sheet.draft, now);
      set({
        markers: { ...markers, [saved.id]: saved },
        sheet: { kind: 'view', id: saved.id },
        draftConflict: null,
        draftError: null,
      });
      return saved;
    } catch (error) {
      set({ draftConflict: null, draftError: draftErrorCode(error) });
      return null;
    }
  },

  openMarker: (id) => {
    const { markers, sheet } = get();
    if (sheet.kind === 'edit' || sheet.kind === 'create') return;
    if (markerById(markers, id)) set({ sheet: { kind: 'view', id }, draftError: null });
  },

  startEdit: (id) => {
    const marker = markerById(get().markers, id);
    if (marker) {
      set({
        sheet: { kind: 'edit', id, draft: toDraft(marker), original: marker },
        draftError: null,
        draftConflict: null,
      });
    }
  },

  cancelEdit: () => {
    const { sheet } = get();
    if (sheet.kind === 'edit') {
      set({ sheet: { kind: 'view', id: sheet.id }, draftError: null, draftConflict: null });
    }
  },

  askDiscard: () => {
    const { sheet } = get();
    if (sheet.kind === 'create' || sheet.kind === 'edit') {
      set({ sheet: { ...sheet, confirmingDiscard: true } });
    }
  },

  dismissDiscard: () => {
    const { sheet } = get();
    if ((sheet.kind === 'create' || sheet.kind === 'edit') && sheet.confirmingDiscard) {
      set({ sheet: { ...sheet, confirmingDiscard: false } });
    }
  },

  requestDelete: () => {
    const { sheet } = get();
    if (sheet.kind === 'view') set({ sheet: { kind: 'view', id: sheet.id, confirmDelete: true } });
  },

  cancelDelete: () => {
    const { sheet } = get();
    if (sheet.kind === 'view') set({ sheet: { kind: 'view', id: sheet.id } });
  },

  closeSheet: () => set({ sheet: { kind: 'closed' }, draftError: null, draftConflict: null }),

  moveMarker: (id, position, now) => {
    const { markers } = get();
    const current = markerById(markers, id);
    if (!current) return;
    try {
      const moved = updateMarker(current, { position: clampNormalized(position) }, now);
      set({ markers: { ...markers, [id]: moved } });
    } catch {
      // Position non finie : le marqueur reste où il est.
    }
  },

  deleteMarker: (id) => {
    const { markers, sheet } = get();
    const removed = markerById(markers, id);
    if (!removed) return undefined;
    const rest = { ...markers };
    delete rest[id];
    set({
      markers: rest,
      ...(sheetShowing(sheet, id) ? { sheet: { kind: 'closed' } as const, draftError: null } : {}),
    });
    return removed;
  },

  replaceAll: (list) =>
    set((s) => {
      const markers = toRecord(list);
      const orphaned =
        (s.sheet.kind === 'view' || s.sheet.kind === 'edit') && !Object.hasOwn(markers, s.sheet.id);
      return {
        markers,
        replaceToken: s.replaceToken + 1,
        ...(orphaned ? { sheet: { kind: 'closed' } as const, draftError: null } : {}),
      };
    }),

  upsertMany: (list) => set((s) => ({ markers: { ...s.markers, ...toRecord(list) } })),

  clearDeletedPlayerRefs: (playerId, now = new Date()) =>
    set((s) => clearedRefs(s.markers, 'ownerPlayerIds', playerId, now) ?? s),

  clearDeletedFactionRefs: (factionId, now = new Date()) =>
    set((s) => clearedRefs(s.markers, 'factionIds', factionId, now) ?? s),

  applySync: (markers) =>
    set((s) => {
      const orphaned = s.sheet.kind === 'view' && !Object.hasOwn(markers, s.sheet.id);
      return {
        markers: { ...markers },
        ...(orphaned ? { sheet: { kind: 'closed' } as const, draftError: null } : {}),
      };
    }),

  setQuery: (query) => set((s) => ({ filters: { ...s.filters, query } })),
  toggleCategory: (category) =>
    set((s) => ({
      filters: { ...s.filters, categories: toggled(s.filters.categories, category) },
    })),
  toggleStatus: (status) =>
    set((s) => ({ filters: { ...s.filters, statuses: toggled(s.filters.statuses, status) } })),
  toggleTagFilter: (tag) =>
    set((s) => ({ filters: { ...s.filters, tags: toggled(s.filters.tags, tag) } })),
  setSortBy: (sortBy) =>
    set((s) => (s.filters.sortBy === sortBy ? s : { filters: { ...s.filters, sortBy } })),
  resetFilters: () => set((s) => ({ filters: { ...emptyFilters(), sortBy: s.filters.sortBy } })),

  addCustomFilter: (raw) => {
    const name = cleanFilterName(raw);
    const { customFilters } = get();
    if (name === null || hasFilterName(customFilters, name)) return false;
    if (customFilters.length >= MAX_CUSTOM_FILTERS) return false;
    set({ customFilters: mergeFilterNames(customFilters, [name]) });
    return true;
  },

  removeCustomFilter: (name) =>
    set((s) => {
      if (!s.customFilters.includes(name)) return s;
      return {
        customFilters: s.customFilters.filter((known) => known !== name),
        filters: s.filters.tags.has(name)
          ? { ...s.filters, tags: toggled(s.filters.tags, name) }
          : s.filters,
      };
    }),

  hydrateCustomFilters: (names) =>
    set((s) => {
      const merged = mergeFilterNames(s.customFilters, names);
      return sameTags(merged, s.customFilters) ? s : { customFilters: merged };
    }),

  replaceCustomFilters: (names) =>
    set((s) => {
      const next = mergeFilterNames(names);
      return sameTags(next, s.customFilters) ? s : { customFilters: next };
    }),

  addCustomCategory: (raw) => {
    const name = cleanCategoryName(raw);
    const { customCategories } = get();
    if (name === null || hasCategoryName(customCategories, name)) return false;
    if (customCategories.length >= MAX_CUSTOM_CATEGORIES) return false;
    set({ customCategories: mergeCategoryNames(customCategories, [name]) });
    return true;
  },

  // Comme pour les statuts personnalisés, les marqueurs gardent le nom de la catégorie retirée.
  removeCustomCategory: (name) =>
    set((s) => {
      if (!s.customCategories.includes(name)) return s;
      return {
        customCategories: s.customCategories.filter((known) => known !== name),
        filters: s.filters.categories.has(name)
          ? { ...s.filters, categories: toggled(s.filters.categories, name) }
          : s.filters,
      };
    }),

  hydrateCustomCategories: (names) =>
    set((s) => {
      const merged = mergeCategoryNames(s.customCategories, names);
      return sameTags(merged, s.customCategories) ? s : { customCategories: merged };
    }),

  replaceCustomCategories: (names) =>
    set((s) => {
      const next = mergeCategoryNames(names);
      return sameTags(next, s.customCategories) ? s : { customCategories: next };
    }),

  hydrate: (list) => set((s) => ({ markers: { ...toRecord(list), ...s.markers }, hydrated: true })),
}));

declare global {
  interface Window {
    __kenshiMarkersStore?: typeof useMarkersStore;
  }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__kenshiMarkersStore = useMarkersStore;
}

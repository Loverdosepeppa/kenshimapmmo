import { create } from 'zustand';
import type { GameCategoryId } from '@/data/game/categoryIds';
import { getGameLocation, hasGameLocation } from '@/data/game/loadLocations';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { readSession } from '@/lib/sessionPersist';
import {
  clearFiltersHiding,
  isHiddenByFilters,
  type DimmedMode,
  type LocationPersonalState,
} from '../model/filterLocations';
import { LOCATIONS_FILTERS_KEY, parseLocationFilters } from '../model/sessionFilters';

function currentNaming() {
  const { nomenclature, locale } = useSettingsStore.getState();
  return { mode: nomenclature, locale };
}

function annotationOf(id: string): LocationPersonalState | undefined {
  const { annotations } = useAnnotationsStore.getState();
  return Object.hasOwn(annotations, id) ? annotations[id] : undefined;
}

export type LocationSelectionGuard = (id: string) => boolean;

type GameLocationsState = {
  selectedId: string | null;
  query: string;
  hiddenCategories: ReadonlySet<GameCategoryId>;
  factionIds: ReadonlySet<string>;
  statuses: ReadonlySet<string>;
  tags: ReadonlySet<string>;
  dimmedMode: DimmedMode;
};

type GameLocationsActions = {
  select(id: string | null): boolean;
  setQuery(query: string): void;
  toggleCategory(category: GameCategoryId): void;
  toggleFactionFilter(stringId: string): void;
  setFactionFilter(stringIds: Iterable<string>): void;
  clearFactionFilters(): void;
  toggleStatusFilter(status: string): void;
  toggleTagFilter(tag: string): void;
  setDimmedMode(mode: DimmedMode): void;
  resetFilters(): void;
  showSelection(): void;
};

export type GameLocationsStore = GameLocationsState & GameLocationsActions;

let guard: LocationSelectionGuard | null = null;

export function setLocationSelectionGuard(next: LocationSelectionGuard): () => void {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

const storedFilters = parseLocationFilters(readSession(LOCATIONS_FILTERS_KEY));

export function probeLocationSelection(id: string): boolean {
  return guard === null || guard(id);
}

export const useGameLocationsStore = create<GameLocationsStore>()((set, get) => ({
  selectedId: null,
  query: storedFilters.query,
  hiddenCategories: storedFilters.hiddenCategories,
  factionIds: storedFilters.factionIds ?? new Set(),
  statuses: new Set(),
  tags: new Set(),
  dimmedMode: 'all',

  select: (id) => {
    if (id === get().selectedId) return true;
    if (id !== null && (!hasGameLocation(id) || (guard && !guard(id)))) return false;
    set({ selectedId: id });
    return true;
  },

  setQuery: (query) => set({ query }),

  toggleCategory: (category) =>
    set((s) => {
      const next = new Set(s.hiddenCategories);
      if (!next.delete(category)) next.add(category);
      return { hiddenCategories: next };
    }),

  toggleFactionFilter: (stringId) =>
    set((s) => {
      const next = new Set(s.factionIds);
      if (!next.delete(stringId)) next.add(stringId);
      return { factionIds: next };
    }),

  setFactionFilter: (stringIds) => set({ factionIds: new Set(stringIds) }),

  clearFactionFilters: () => set((s) => (s.factionIds.size === 0 ? s : { factionIds: new Set() })),

  toggleStatusFilter: (status) =>
    set((s) => {
      const next = new Set(s.statuses);
      if (!next.delete(status)) next.add(status);
      return { statuses: next };
    }),

  toggleTagFilter: (tag) =>
    set((s) => {
      const next = new Set(s.tags);
      if (!next.delete(tag)) next.add(tag);
      return { tags: next };
    }),

  setDimmedMode: (dimmedMode) => set({ dimmedMode }),

  resetFilters: () =>
    set({
      query: '',
      hiddenCategories: new Set(),
      factionIds: new Set(),
      statuses: new Set(),
      tags: new Set(),
      dimmedMode: 'all',
    }),

  showSelection: () => {
    const { selectedId, query, hiddenCategories, factionIds, statuses, tags, dimmedMode } = get();
    const location = selectedId === null ? undefined : getGameLocation(selectedId);
    if (!location) return;
    set(
      clearFiltersHiding(
        location,
        { query, hiddenCategories, factionIds, statuses, tags, dimmedMode },
        currentNaming(),
        annotationOf(location.id),
      ),
    );
  },
}));

export function hiddenSelectionId(state: GameLocationsState): string | null {
  const location = state.selectedId === null ? undefined : getGameLocation(state.selectedId);
  return location && isHiddenByFilters(location, state, currentNaming(), annotationOf(location.id))
    ? location.id
    : null;
}

declare global {
  interface Window {
    __kenshiGameLocationsStore?: typeof useGameLocationsStore;
  }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__kenshiGameLocationsStore = useGameLocationsStore;
}

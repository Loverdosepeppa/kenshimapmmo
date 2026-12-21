import { create } from 'zustand';
import type { GameCategoryId } from '@/data/game/categoryIds';
import { getGameLocation, hasGameLocation } from '@/data/game/loadLocations';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { readSession } from '@/lib/sessionPersist';
import { clearFiltersHiding, isHiddenByFilters } from '../model/filterLocations';
import { LOCATIONS_FILTERS_KEY, parseLocationFilters } from '../model/sessionFilters';

function currentNaming() {
  const { nomenclature, locale } = useSettingsStore.getState();
  return { mode: nomenclature, locale };
}

export type LocationSelectionGuard = (id: string) => boolean;

type GameLocationsState = {
  selectedId: string | null;
  query: string;
  hiddenCategories: ReadonlySet<GameCategoryId>;
};

type GameLocationsActions = {
  select(id: string | null): boolean;
  setQuery(query: string): void;
  toggleCategory(category: GameCategoryId): void;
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

  resetFilters: () => set({ query: '', hiddenCategories: new Set() }),

  showSelection: () => {
    const { selectedId, query, hiddenCategories } = get();
    const location = selectedId === null ? undefined : getGameLocation(selectedId);
    if (location) set(clearFiltersHiding(location, { query, hiddenCategories }, currentNaming()));
  },
}));

export function hiddenSelectionId(state: GameLocationsState): string | null {
  const location = state.selectedId === null ? undefined : getGameLocation(state.selectedId);
  return location && isHiddenByFilters(location, state, currentNaming()) ? location.id : null;
}

declare global {
  interface Window {
    __kenshiGameLocationsStore?: typeof useGameLocationsStore;
  }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__kenshiGameLocationsStore = useGameLocationsStore;
}

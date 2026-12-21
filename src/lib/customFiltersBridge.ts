import { create } from 'zustand';

interface SharedFiltersState {
  filters: readonly string[];
  addFilter: (name: string) => void;
  setFilters: (filters: readonly string[]) => void;
  registerAdd: (fn: (name: string) => void) => void;
}

export const useSharedCustomFilters = create<SharedFiltersState>((set) => ({
  filters: [],
  addFilter: () => {},
  setFilters: (filters) => set({ filters }),
  registerAdd: (addFilter) => set({ addFilter }),
}));

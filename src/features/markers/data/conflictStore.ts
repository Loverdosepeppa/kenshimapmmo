import { create } from 'zustand';
import type { SyncConflict } from './syncMarkers';

type ConflictState = {
  conflicts: SyncConflict[];
  promptOpen: boolean;
  setConflicts(conflicts: SyncConflict[]): void;
  openPrompt(): void;
  closePrompt(): void;
  clear(): void;
};

export const useConflictStore = create<ConflictState>()((set) => ({
  conflicts: [],
  promptOpen: false,
  setConflicts: (conflicts) =>
    set((s) => {
      const known = new Set(s.conflicts.map((c) => c.id));
      const added = conflicts.some((c) => !known.has(c.id));
      return {
        conflicts,
        promptOpen: conflicts.length === 0 ? false : added || s.promptOpen,
      };
    }),
  openPrompt: () => set((s) => (s.conflicts.length > 0 ? { promptOpen: true } : s)),
  closePrompt: () => set({ promptOpen: false }),
  clear: () => set({ conflicts: [], promptOpen: false }),
}));

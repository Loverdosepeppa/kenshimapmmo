import { useEffect } from 'react';

declare global {
  interface Window {
    __kenshiRenderCounts?: Record<string, number>;
  }
}

function useDevRenderCount(name: string): void {
  useEffect(() => {
    const counts = (window.__kenshiRenderCounts ??= {});
    counts[name] = (counts[name] ?? 0) + 1;
  });
}

// En production, aucun effet n'est planifié sur les centaines d'ancres de la carte.
export const useRenderCount: (name: string) => void = import.meta.env.DEV
  ? useDevRenderCount
  : () => {};

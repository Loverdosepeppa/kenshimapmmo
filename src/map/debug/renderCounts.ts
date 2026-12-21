import { useEffect } from 'react';

declare global {
  interface Window {
    __kenshiRenderCounts?: Record<string, number>;
  }
}

export function useRenderCount(name: string): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const counts = (window.__kenshiRenderCounts ??= {});
    counts[name] = (counts[name] ?? 0) + 1;
  });
}

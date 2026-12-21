export type OpenOrigin = 'list' | 'map';

export type OpenOriginTracker = {
  set(id: string, origin: OpenOrigin): void;
  take(id: string): OpenOrigin | null;
  clear(): void;
};

export function createOpenOrigin(): OpenOriginTracker {
  let current: { id: string; origin: OpenOrigin } | null = null;
  return {
    set(id, origin) {
      current = { id, origin };
    },
    take(id) {
      const found = current?.id === id ? current.origin : null;
      current = null;
      return found;
    },
    clear() {
      current = null;
    },
  };
}

import { createStore, type StoreApi } from 'zustand/vanilla';

export type RovingItem = { id: string; position: { u: number; v: number } };
export type RovingMove = 'next' | 'previous' | 'first' | 'last';

type KeyLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;

const MOVES: Record<string, RovingMove> = {
  ArrowRight: 'next',
  ArrowDown: 'next',
  ArrowLeft: 'previous',
  ArrowUp: 'previous',
  Home: 'first',
  End: 'last',
};

export function readingOrder(items: readonly RovingItem[]): string[] {
  return [...items]
    .sort(
      (a, b) =>
        a.position.v - b.position.v ||
        a.position.u - b.position.u ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .map((item) => item.id);
}

export function rovingMove(event: KeyLike): RovingMove | null {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  return MOVES[event.key] ?? null;
}

export function rovingTarget(
  order: readonly string[],
  currentId: string | null,
  move: RovingMove,
): string | null {
  if (order.length === 0) return null;
  const last = order.length - 1;
  if (move === 'first') return order[0]!;
  if (move === 'last') return order[last]!;
  const index = currentId === null ? -1 : order.indexOf(currentId);
  if (index === -1) return move === 'next' ? order[0]! : order[last]!;
  return order[Math.min(last, Math.max(0, index + (move === 'next' ? 1 : -1)))]!;
}

export function resolveActive(
  previousOrder: readonly string[],
  order: readonly string[],
  activeId: string | null,
): string | null {
  if (order.length === 0) return null;
  const present = new Set(order);
  if (activeId !== null && present.has(activeId)) return activeId;
  const index = activeId === null ? -1 : previousOrder.indexOf(activeId);
  if (index !== -1) {
    const after = previousOrder.slice(index + 1).find((id) => present.has(id));
    if (after !== undefined) return after;
    const before = previousOrder
      .slice(0, index)
      .reverse()
      .find((id) => present.has(id));
    if (before !== undefined) return before;
  }
  return order[0]!;
}

function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

type RovingState = {
  order: readonly string[];
  activeId: string | null;
  preferredId: string | null;
  sync(order: readonly string[], preferredId: string | null): void;
  activate(id: string): void;
  reset(): void;
};

export type RovingStore = StoreApi<RovingState>;

export function createRovingStore(): RovingStore {
  return createStore<RovingState>()((set, get) => ({
    order: [],
    activeId: null,
    preferredId: null,

    sync: (next, preferredId) => {
      const state = get();
      const order = sameOrder(state.order, next) ? state.order : next;
      const followed =
        preferredId !== null && preferredId !== state.preferredId && order.includes(preferredId);
      const activeId = followed ? preferredId : resolveActive(state.order, order, state.activeId);
      if (order === state.order && activeId === state.activeId && preferredId === state.preferredId)
        return;
      set({ order, activeId, preferredId });
    },

    activate: (id) => {
      const state = get();
      if (id === state.activeId || !state.order.includes(id)) return;
      set({ activeId: id });
    },

    reset: () => set({ order: [], activeId: null, preferredId: null }),
  }));
}

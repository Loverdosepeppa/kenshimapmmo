import { useEffect, useLayoutEffect, type KeyboardEvent } from 'react';
import { useStore } from 'zustand';
import { focusProgrammatically } from './programmaticFocus';
import { rovingMove, rovingTarget, type RovingStore } from './roving';

export function useRovingTabIndex(store: RovingStore, id: string): 0 | -1 {
  return useStore(store, (state) => (state.activeId === id ? 0 : -1));
}

export type RovingSource = {
  get(): { order: readonly string[]; openedId: string | null };
  subscribe(listener: () => void): () => void;
};

export function useRovingSync(store: RovingStore, source: RovingSource): void {
  useLayoutEffect(() => {
    const sync = () => {
      const { order, openedId } = source.get();
      store.getState().sync(order, openedId);
    };
    sync();
    return source.subscribe(sync);
  }, [store, source]);
  useEffect(() => () => store.getState().reset(), [store]);
}

export function activateOnFocus(store: RovingStore, id: string): void {
  store.getState().activate(id);
}

export function rovingKeyDown(
  event: KeyboardEvent<HTMLElement>,
  store: RovingStore,
  id: string,
  locate: (layer: Element, id: string) => HTMLElement | null,
): boolean {
  const move = rovingMove(event);
  if (!move) return false;
  event.preventDefault();
  const state = store.getState();
  const target = rovingTarget(state.order, id, move);
  const layer = event.currentTarget.closest('[data-layer]');
  if (target === null || target === id || !layer) return true;
  state.activate(target);
  const element = locate(layer, target);
  if (!element) return true;
  focusProgrammatically(element, { keyboard: true });
  return true;
}

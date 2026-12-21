import { flushSync } from 'react-dom';
import { createOpenOrigin, type OpenOrigin } from '@/lib/openOrigin';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { useGameLocationsStore } from '../state/gameLocationsStore';

const MAP_VIEWPORT = '[role="application"]';
const TOOLBAR_ADD_BUTTON = '[data-add-marker-button]';

const openOrigin = createOpenOrigin();
useGameLocationsStore.subscribe((state, previous) => {
  if (state.selectedId !== previous.selectedId) openOrigin.clear();
});

export function rememberLocationOrigin(id: string, from: OpenOrigin): void {
  if (useGameLocationsStore.getState().selectedId === id) openOrigin.set(id, from);
}

function focusIfPresent(element: Element | null | undefined): boolean {
  return element instanceof HTMLElement && focusProgrammatically(element);
}

function byAttribute(attribute: string, id: string): Element | undefined {
  return [...document.querySelectorAll(`[${attribute}]`)].find(
    (element) => element.getAttribute(attribute) === id,
  );
}

export function focusLocationPin(id: string): boolean {
  return focusIfPresent(byAttribute('data-location-id', id)?.querySelector('[data-location-hit]'));
}

export function focusLocationSheetTitle(): void {
  focusIfPresent(document.querySelector('[data-location-sheet-title]'));
}

export function closeLocationAndRestoreFocus(id: string): void {
  const from = openOrigin.take(id);
  flushSync(() => useGameLocationsStore.getState().select(null));
  const row = () => focusIfPresent(byAttribute('data-location-row', id));
  if (from === 'list' && row()) return;
  if (focusLocationPin(id)) return;
  if (row()) return;
  if (focusIfPresent(document.querySelector(MAP_VIEWPORT))) return;
  focusIfPresent(document.querySelector(TOOLBAR_ADD_BUTTON));
}

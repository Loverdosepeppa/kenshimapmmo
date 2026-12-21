import { createOpenOrigin, type OpenOrigin } from '@/lib/openOrigin';
import { focusProgrammatically } from '@/lib/programmaticFocus';
import { setRestoreFocusFallback } from '@/lib/restoreFocus';
import { useMarkersStore } from '../state/markersStore';
import { shownSheetId } from '../state/visibleMarkers';

export type FocusTarget = { marker: string | null; row?: boolean } | 'map';

const TOOLBAR_ADD_BUTTON = '[data-add-marker-button]';
const MAP_VIEWPORT = '[role="application"]';

let pending: FocusTarget | null = null;

const openOrigin = createOpenOrigin();
useMarkersStore.subscribe((state, previous) => {
  if (shownSheetId(state.sheet) !== shownSheetId(previous.sheet)) openOrigin.clear();
});

export function rememberMarkerOrigin(id: string, from: OpenOrigin): void {
  if (shownSheetId(useMarkersStore.getState().sheet) === id) openOrigin.set(id, from);
}

export function closeFocusTarget(id: string): FocusTarget {
  return { marker: id, row: openOrigin.take(id) === 'list' };
}

export function focusIfPresent(element: Element | null | undefined): boolean {
  return element instanceof HTMLElement && focusProgrammatically(element);
}

function markerRow(id: string): Element | undefined {
  return [...document.querySelectorAll('[data-marker-row]')].find(
    (element) => element.getAttribute('data-marker-row') === id,
  );
}

function markerHit(id: string): Element | null {
  const anchor = [...document.querySelectorAll('[data-marker-id]')].find(
    (element) => element.getAttribute('data-marker-id') === id,
  );
  return anchor?.querySelector('[data-marker-hit]') ?? null;
}

export function focusMap(): void {
  if (focusIfPresent(document.querySelector(MAP_VIEWPORT))) return;
  focusIfPresent(document.querySelector(TOOLBAR_ADD_BUTTON));
}

setRestoreFocusFallback(focusMap);

// Le focus était dans une fiche ou un formulaire que la fermeture a démonté (suppression distante,
// conflit résolu) : il est tombé sur <body>. Un focus ailleurs n'est pas touché.
export function focusMapIfLost(): void {
  const active = document.activeElement;
  if (!active || active === document.body) focusMap();
}

export function focusTarget(target: FocusTarget): void {
  if (target === 'map') return focusMap();
  if (target.marker !== null) {
    if (target.row && focusIfPresent(markerRow(target.marker))) return;
    if (focusIfPresent(markerHit(target.marker))) return;
  }
  focusIfPresent(document.querySelector(TOOLBAR_ADD_BUTTON));
}

export function requestFocusReturn(target: FocusTarget): void {
  pending = target;
}

export function runPendingFocusReturn(): boolean {
  const target = pending;
  pending = null;
  if (!target) return false;
  focusTarget(target);
  return true;
}

export function focusSheetTitle(): void {
  focusIfPresent(document.querySelector('[data-marker-sheet-title]'));
}

import type { KeyboardEvent } from 'react';

type KeyLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;

// 'horizontal' : barre d'outils (gauche/droite) ; 'both' : groupe de boutons radio (les quatre flèches).
export type GroupAxis = 'horizontal' | 'both';

const HORIZONTAL: Record<string, 1 | -1> = { ArrowRight: 1, ArrowLeft: -1 };
const BOTH: Record<string, 1 | -1> = { ...HORIZONTAL, ArrowDown: 1, ArrowUp: -1 };

export function groupStep(event: KeyLike, axis: GroupAxis): 1 | -1 | null {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  return (axis === 'both' ? BOTH : HORIZONTAL)[event.key] ?? null;
}

export function wrapIndex(count: number, index: number, step: 1 | -1): number {
  if (count <= 0) return -1;
  if (index < 0 || index >= count) return step === 1 ? 0 : count - 1;
  return (index + step + count) % count;
}

export function tabStopIndex(count: number, activeIndex: number): number {
  if (count <= 0) return -1;
  return activeIndex >= 0 && activeIndex < count ? activeIndex : 0;
}

/** Groupe radio : seul le bouton coché est tabulable, ou le premier si aucun ne l'est. */
export function radioTabIndex(checked: boolean, index: number, groupHasChecked: boolean): 0 | -1 {
  return checked || (!groupHasChecked && index === 0) ? 0 : -1;
}

function itemsOf(container: Element, selector: string): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(selector)];
}

/** Une seule tabulation par groupe : l'élément actif reçoit 0, les autres -1. */
export function syncTabStops(container: Element | null, selector: string, activeIndex: number) {
  if (!container) return;
  const items = itemsOf(container, selector);
  const stop = tabStopIndex(items.length, activeIndex);
  items.forEach((item, index) => {
    const value = index === stop ? '0' : '-1';
    if (item.getAttribute('tabindex') !== value) item.setAttribute('tabindex', value);
  });
}

export function indexInGroup(container: Element, selector: string, target: EventTarget | null) {
  if (!(target instanceof Element)) return -1;
  const item = target.closest<HTMLElement>(selector);
  return item ? itemsOf(container, selector).indexOf(item) : -1;
}

/** Déplace le focus vers l'élément voisin (avec bouclage) ; renvoie l'élément focalisé. */
export function focusNeighbour(
  event: KeyboardEvent<HTMLElement>,
  selector: string,
  axis: GroupAxis,
): HTMLElement | null {
  const step = groupStep(event, axis);
  if (step === null) return null;
  const container = event.currentTarget;
  const items = itemsOf(container, selector);
  const index = indexInGroup(container, selector, event.target);
  if (index === -1) return null;
  event.preventDefault();
  const next = items[wrapIndex(items.length, index, step)];
  if (!next) return null;
  next.focus();
  return next;
}

const RADIO = '[role="radio"]';

/** Motif APG des boutons radio : les flèches cochent et focalisent le voisin, en bouclant. */
export function onRadioGroupKeyDown(event: KeyboardEvent<HTMLElement>): void {
  focusNeighbour(event, RADIO, 'both')?.click();
}

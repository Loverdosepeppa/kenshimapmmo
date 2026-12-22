const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const TYPING_ROLES = new Set(['textbox', 'searchbox', 'spinbutton', 'combobox']);

const SHEET_OR_CONTROL = [
  '[data-slot="marker-sheet"]',
  '[data-slot="location-sheet"]',
  '[data-slot="player-sheet"]',
  '[data-slot="faction-sheet"]',
  '[data-slot="game-faction-sheet"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="listbox"]',
  '[role="menu"]',
  'button',
  'a[href]',
  '[role="button"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="slider"]',
].join(',');

export function isImeComposing(event: KeyboardEvent | React.KeyboardEvent): boolean {
  const native = 'nativeEvent' in event ? event.nativeEvent : event;
  return native.isComposing || native.keyCode === 229;
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.isContentEditable ||
    target.closest('[contenteditable=""], [contenteditable="true"]')
  ) {
    return true;
  }
  if (TYPING_TAGS.has(target.tagName)) {
    if (target instanceof HTMLInputElement) {
      const nonTextTypes = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file']);
      if (nonTextTypes.has(target.type)) return false;
    }
    return true;
  }
  const role = target.getAttribute('role');
  return role !== null && TYPING_ROLES.has(role);
}

export function isInsideModalDialog(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('[role="dialog"], [role="alertdialog"]'));
}

// Zones qui consomment elles-mêmes les touches (fiches, dialogues, listes, onglets, curseurs).
const SHEET_OR_WIDGET = [
  '[data-slot="marker-sheet"]',
  '[data-slot="location-sheet"]',
  '[data-slot="player-sheet"]',
  '[data-slot="faction-sheet"]',
  '[data-slot="game-faction-sheet"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[role="tab"]',
  '[role="radio"]',
  '[role="slider"]',
].join(',');

const ACTIVATABLE = ['button', 'a[href]', '[role="button"]', '[role="checkbox"]', 'summary'].join(
  ',',
);
const ACTIVATION_KEYS = new Set(['Enter', ' ', 'Spacebar']);
const ERASE_KEYS = new Set(['Delete', 'Backspace']);

function isSheetTitle(target: Element): boolean {
  return (
    target.hasAttribute('data-marker-sheet-title') ||
    target.hasAttribute('data-location-sheet-title')
  );
}

export function isInsideSheetOrControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (isSheetTitle(target)) return false;
  return Boolean(target.closest(SHEET_OR_CONTROL));
}

/**
 * Raccourcis globaux (M, /, B, Début, Maj+P, etc.) : actifs aussi depuis un bouton de la barre d'outils,
 * du zoom ou une pastille ; jamais Entrée/Espace sur un élément activable ni Suppr dans un formulaire.
 */
export function blocksGlobalShortcut(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof Element)) return false;
  if (isSheetTitle(target)) return false;
  if (target.closest(SHEET_OR_WIDGET)) return true;
  if (ERASE_KEYS.has(key) && target.closest('form')) return true;
  return ACTIVATION_KEYS.has(key) && Boolean(target.closest(ACTIVATABLE));
}

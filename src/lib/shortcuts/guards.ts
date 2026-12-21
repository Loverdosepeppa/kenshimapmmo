const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const TYPING_ROLES = new Set(['textbox', 'searchbox', 'spinbutton', 'combobox']);

const SHEET_OR_CONTROL = [
  '[data-slot="marker-sheet"]',
  '[data-slot="location-sheet"]',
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

export function isInsideSheetOrControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.hasAttribute('data-marker-sheet-title') ||
    target.hasAttribute('data-location-sheet-title')
  ) {
    return false;
  }
  return Boolean(target.closest(SHEET_OR_CONTROL));
}

const ATTRIBUTE = 'data-programmatic-focus';
const KEYBOARD_ATTRIBUTE = 'data-keyboard-focus';

// Les infobulles prennent un `focus()` ordinaire pour un focus clavier : le focus par programme est
// reconnu par `isProgrammaticFocus` et elles restent muettes. Jamais de défilement natif
// (`preventScroll`) : la carte bouge par la bibliothèque seulement.
export function focusProgrammatically(
  element: HTMLElement,
  options: { keyboard?: boolean; scroll?: boolean } = {},
): boolean {
  element.setAttribute(ATTRIBUTE, '');
  if (options.keyboard) element.setAttribute(KEYBOARD_ATTRIBUTE, '');
  try {
    element.focus({ preventScroll: !options.scroll });
  } finally {
    element.removeAttribute(ATTRIBUTE);
    element.removeAttribute(KEYBOARD_ATTRIBUTE);
  }
  return document.activeElement === element;
}

export function isProgrammaticFocus(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`[${ATTRIBUTE}]`) !== null;
}

export function isKeyboardFocus(element: Element): boolean {
  if (element.hasAttribute(KEYBOARD_ATTRIBUTE)) return true;
  try {
    return element.matches(':focus-visible');
  } catch {
    return false;
  }
}

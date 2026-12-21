import { focusProgrammatically } from '@/lib/programmaticFocus';

const FORM = 'form[data-slot="marker-sheet"]';
const FIRST_FIELD = 'input:not([type="hidden"]), textarea, select, [role="combobox"]';

let lastField: HTMLElement | null = null;

export function rememberFormField(element: EventTarget | null): void {
  if (!(element instanceof HTMLElement) || element.closest('[data-form-footer]') !== null) return;
  lastField = element;
}

export function formIsOpen(): boolean {
  return document.querySelector(FORM) !== null;
}

export function focusForm(): boolean {
  const form = document.querySelector(FORM);
  if (!form) return false;
  if (lastField?.isConnected && form.contains(lastField) && focusProgrammatically(lastField)) {
    return true;
  }
  const first = form.querySelector<HTMLElement>(FIRST_FIELD);
  return first !== null && focusProgrammatically(first);
}

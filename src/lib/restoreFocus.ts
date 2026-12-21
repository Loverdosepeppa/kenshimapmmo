import { useRef } from 'react';
import { focusProgrammatically } from './programmaticFocus';

type AutoFocusHandler = (event: Event) => void;

let fallback: (() => void) | null = null;
export function setRestoreFocusFallback(next: (() => void) | null): void {
  fallback = next;
}

// Radix rend le focus par un `focus()` ordinaire que les infobulles prennent pour un focus clavier :
// ce remplaçant passe par `focusProgrammatically`.
export function useRestoreFocus(handlers: {
  onOpenAutoFocus?: AutoFocusHandler;
  onCloseAutoFocus?: AutoFocusHandler;
}): { onOpenAutoFocus: AutoFocusHandler; onCloseAutoFocus: AutoFocusHandler } {
  const previous = useRef<Element | null>(null);
  const { onOpenAutoFocus, onCloseAutoFocus } = handlers;
  return {
    onOpenAutoFocus: (event) => {
      previous.current = document.activeElement;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: (event) => {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      const target = previous.current;
      previous.current = null;
      if (!(target instanceof HTMLElement) || target === document.body) return;
      if (!target.isConnected) {
        if (!fallback) return;
        event.preventDefault();
        fallback();
        return;
      }
      event.preventDefault();
      focusProgrammatically(target);
    },
  };
}

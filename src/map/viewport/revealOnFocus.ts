import type { NormalizedPoint } from '@/map/coords';
import { isKeyboardFocus } from '@/lib/programmaticFocus';
import { viewportBridge } from '@/map/viewport/viewportBridge';

export function revealOnKeyboardFocus(element: HTMLElement, position: NormalizedPoint): void {
  if (isKeyboardFocus(element)) viewportBridge.reveal(position);
}

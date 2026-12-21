import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { createClickTracker } from './interaction';

type Handlers<E extends Element> = {
  onPointerDown: (event: PointerEvent<E>) => void;
  onClick: (event: MouseEvent<E>) => void;
};

export function usePanThroughClick<E extends Element>(
  onActivate: (event: MouseEvent<E>) => void,
): Handlers<E> {
  const suppressed = useRef(false);

  const onPointerDown = (event: PointerEvent<E>) => {
    suppressed.current = false;
    if (!event.isPrimary || event.button !== 0) return;
    const current = createClickTracker();
    current.begin({ x: event.clientX, y: event.clientY });

    const stop = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId === event.pointerId) current.move({ x: move.clientX, y: move.clientY });
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      stop();
      suppressed.current = !current.end({ x: up.clientX, y: up.clientY });
      setTimeout(() => {
        suppressed.current = false;
      }, 0);
    };
    const onCancel = () => {
      stop();
      current.cancel();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const onClick = (event: MouseEvent<E>) => {
    if (suppressed.current) {
      suppressed.current = false;
      return;
    }
    onActivate(event);
  };

  return { onPointerDown, onClick };
}

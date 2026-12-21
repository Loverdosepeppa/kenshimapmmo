import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { useMarkersStore } from '../state/markersStore';

export type PreviewDrag = {
  onPointerDown(event: PointerEvent<HTMLElement>): void;
  dragging: boolean;
};

export function usePreviewDrag(): PreviewDrag {
  const [dragging, setDragging] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || stopRef.current) return;
    const { sheet } = useMarkersStore.getState();
    if (sheet.kind !== 'create') return;
    const origin = { ...sheet.draft.position };
    const grab = viewportBridge.screenToNormalized(event.clientX, event.clientY);
    if (!grab) return;

    const target = event.currentTarget;
    const pointerId = event.pointerId;
    const offsetU = origin.u - grab.u;
    const offsetV = origin.v - grab.v;
    let last = { x: event.clientX, y: event.clientY };
    let moved = false;
    let frame: number | null = null;

    const apply = () => {
      frame = null;
      const p = viewportBridge.screenToNormalized(last.x, last.y);
      if (!p) return;
      const next = { u: p.u + offsetU, v: p.v + offsetV };
      if (Number.isFinite(next.u) && Number.isFinite(next.v)) {
        useMarkersStore.getState().movePreview(next);
      }
    };

    const finish = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onAbort);
      window.removeEventListener('lostpointercapture', onAbort, true);
      window.removeEventListener('keydown', onKeyDown, true);
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      stopRef.current = null;
      if (moved) document.body.style.cursor = '';
      setDragging(false);
      try {
        if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
      } catch {
        // Capture déjà relâchée.
      }
    };

    const onMove = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      if (!moved) {
        moved = true;
        document.body.style.cursor = 'grabbing';
        setDragging(true);
      }
      if (frame === null) frame = requestAnimationFrame(apply);
    };

    const onUp = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      const shouldApply = moved;
      finish();
      if (shouldApply) apply();
    };

    const onAbort = (e: globalThis.PointerEvent) => {
      if (e.pointerId === pointerId) finish();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !moved) return;
      e.preventDefault();
      e.stopPropagation();
      finish();
      useMarkersStore.getState().movePreview(origin);
    };

    try {
      target.setPointerCapture?.(pointerId);
    } catch {
      // Capture déjà relâchée.
    }
    event.stopPropagation();
    stopRef.current = finish;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onAbort);
    window.addEventListener('lostpointercapture', onAbort, true);
    window.addEventListener('keydown', onKeyDown, true);
  }, []);

  return { onPointerDown, dragging };
}

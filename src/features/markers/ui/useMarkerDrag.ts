import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { clampNormalized, type NormalizedPoint } from '@/map/coords';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { markerById } from '../model/marker';
import { useMarkersStore, type SheetState } from '../state/markersStore';

export const DRAG_THRESHOLD_PX = 3;
const CLICK_GUARD_MS = 100;

type Gesture = {
  pointerId: number;
  startX: number;
  startY: number;
  offsetU: number;
  offsetV: number;
  lastX: number;
  lastY: number;
  active: boolean;
  cancelled: boolean;
  frame: number | null;
  stop: () => void;
};

export function canDragMarker(sheet: SheetState, id: string): boolean {
  switch (sheet.kind) {
    case 'create':
      return false;
    case 'edit':
      return sheet.id === id;
    default:
      return true;
  }
}

function currentPosition(id: string): NormalizedPoint | null {
  const { markers, sheet } = useMarkersStore.getState();
  if (sheet.kind === 'edit' && sheet.id === id) return sheet.draft.position;
  return markerById(markers, id)?.position ?? null;
}

function pointAt(gesture: Gesture, clientX: number, clientY: number): NormalizedPoint | null {
  const p = viewportBridge.screenToNormalized(clientX, clientY);
  if (!p) return null;
  const target = { u: p.u + gesture.offsetU, v: p.v + gesture.offsetV };
  if (!Number.isFinite(target.u) || !Number.isFinite(target.v)) return null;
  return clampNormalized(target);
}

export type MarkerDrag = {
  onPointerDown(event: PointerEvent<HTMLElement>): void;
  onClickCapture(event: MouseEvent<HTMLElement>): void;
  livePosition: NormalizedPoint | null;
  dragging: boolean;
};

export function useMarkerDrag(id: string): MarkerDrag {
  const [livePosition, setLivePosition] = useState<NormalizedPoint | null>(null);
  const [dragging, setDragging] = useState(false);
  const gestureRef = useRef<Gesture | null>(null);
  const lastLiveRef = useRef<NormalizedPoint | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suppressNextClick = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, CLICK_GUARD_MS);
  }, []);

  useEffect(
    () => () => {
      gestureRef.current?.stop();
      if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current);
    },
    [],
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary || gestureRef.current) return;
      if (!canDragMarker(useMarkersStore.getState().sheet, id)) return;
      const origin = currentPosition(id);
      const grab = viewportBridge.screenToNormalized(event.clientX, event.clientY);
      if (!origin || !grab) return;

      const target = event.currentTarget;
      const pointerId = event.pointerId;
      const gesture: Gesture = {
        pointerId,
        startX: event.clientX,
        startY: event.clientY,
        offsetU: origin.u - grab.u,
        offsetV: origin.v - grab.v,
        lastX: event.clientX,
        lastY: event.clientY,
        active: false,
        cancelled: false,
        frame: null,
        stop: () => undefined,
      };

      const cancelFrame = () => {
        if (gesture.frame === null) return;
        cancelAnimationFrame(gesture.frame);
        gesture.frame = null;
      };

      const resetVisuals = () => {
        cancelFrame();
        if (gesture.active) document.body.style.cursor = '';
        lastLiveRef.current = null;
        setLivePosition(null);
        setDragging(false);
      };

      const onMove = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId || gesture.cancelled) return;
        gesture.lastX = e.clientX;
        gesture.lastY = e.clientY;
        if (!gesture.active) {
          if (
            Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) < DRAG_THRESHOLD_PX
          )
            return;
          gesture.active = true;
          document.body.style.cursor = 'grabbing';
          setDragging(true);
        }
        if (gesture.frame !== null) return;
        gesture.frame = requestAnimationFrame(() => {
          gesture.frame = null;
          const p = pointAt(gesture, gesture.lastX, gesture.lastY);
          if (!p) return;
          lastLiveRef.current = p;
          setLivePosition(p);
        });
      };

      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onAbort);
        window.removeEventListener('lostpointercapture', onAbort, true);
        window.removeEventListener('keydown', onKeyDown, true);
        if (gestureRef.current === gesture) gestureRef.current = null;
        try {
          if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
        } catch {
          // Capture déjà relâchée.
        }
      };

      const onUp = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        const { active, cancelled } = gesture;
        finish();
        if (!active) return;
        suppressNextClick();
        if (!cancelled) {
          const final = pointAt(gesture, e.clientX, e.clientY) ?? lastLiveRef.current;
          const store = useMarkersStore.getState();
          if (final && canDragMarker(store.sheet, id)) {
            if (store.sheet.kind === 'edit') store.updateDraft({ position: final });
            else store.moveMarker(id, final);
          }
        }
        resetVisuals();
      };

      const onAbort = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        finish();
        resetVisuals();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !gesture.active || gesture.cancelled) return;
        e.preventDefault();
        e.stopPropagation();
        gesture.cancelled = true;
        window.removeEventListener('keydown', onKeyDown, true);
        resetVisuals();
      };

      gesture.stop = () => {
        finish();
        resetVisuals();
      };

      try {
        target.setPointerCapture?.(pointerId);
      } catch {
        // Capture déjà relâchée.
      }
      event.stopPropagation();
      gestureRef.current = gesture;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onAbort);
      window.addEventListener('lostpointercapture', onAbort, true);
      window.addEventListener('keydown', onKeyDown, true);
    },
    [id, suppressNextClick],
  );

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  return { onPointerDown, onClickCapture, livePosition, dragging };
}

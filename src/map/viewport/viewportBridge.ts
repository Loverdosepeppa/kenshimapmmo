import { screenToNormalized, type NormalizedPoint, type Size } from '@/map/coords';
import type { Insets } from '@/map/viewport/viewMath';

export type ViewState = { scale: number; positionX: number; positionY: number };
export type ViewportBounds = { minScale: number; maxScale: number };
export type ViewportController = {
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
  centerOn(p: NormalizedPoint, scale?: number, insets?: Insets): void;
  reveal(p: NormalizedPoint, insets?: Insets): void;
  getContentSize(): Size;
  getOrigin(): { left: number; top: number };
  getTargetScale?(): number | null;
};

export type ViewportListener = (v: ViewState | null) => void;
export type MapClickListener = (p: NormalizedPoint) => void;

export type ViewportBridge = {
  get(): ViewState | null;
  getBounds(): ViewportBounds | null;
  getContentSize(): Size | null;
  getTargetScale(): number | null;
  screenToNormalized(clientX: number, clientY: number): NormalizedPoint | null;
  subscribe(fn: ViewportListener): () => void;
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
  centerOn(p: NormalizedPoint, scale?: number, insets?: Insets): void;
  reveal(p: NormalizedPoint, insets?: Insets): void;
  onMapClick(fn: MapClickListener): () => void;
  emitMapClick(p: NormalizedPoint): void;
  attach(c: ViewportController, bounds: ViewportBounds): void;
  detach(): void;
  publish(v: ViewState): void;
};

const BOUND_EPSILON = 1e-3;

export function isAtMinScale(scale: number, bounds: ViewportBounds): boolean {
  return scale <= bounds.minScale + BOUND_EPSILON;
}

export function isAtMaxScale(scale: number, bounds: ViewportBounds): boolean {
  return scale >= bounds.maxScale - BOUND_EPSILON;
}

export function createViewportBridge(): ViewportBridge {
  let view: ViewState | null = null;
  let bounds: ViewportBounds | null = null;
  let controller: ViewportController | null = null;
  const listeners = new Set<ViewportListener>();
  const clickListeners = new Set<MapClickListener>();

  const current = () => (controller ? view : null);

  return {
    get: current,
    getBounds: () => (controller ? bounds : null),
    getContentSize: () => controller?.getContentSize() ?? null,
    getTargetScale: () => controller?.getTargetScale?.() ?? null,
    screenToNormalized(clientX, clientY) {
      const state = current();
      if (!controller || !state) return null;
      return screenToNormalized(
        { x: clientX, y: clientY },
        state,
        controller.getOrigin(),
        controller.getContentSize(),
      );
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    zoomIn: () => controller?.zoomIn(),
    zoomOut: () => controller?.zoomOut(),
    fit: () => controller?.fit(),
    centerOn: (p, scale, insets) => controller?.centerOn(p, scale, insets),
    reveal: (p, insets) => controller?.reveal(p, insets),
    onMapClick(fn) {
      clickListeners.add(fn);
      return () => {
        clickListeners.delete(fn);
      };
    },
    emitMapClick(p) {
      clickListeners.forEach((fn) => fn(p));
    },
    attach(c, b) {
      controller = c;
      bounds = b;
    },
    detach() {
      if (!controller) return;
      controller = null;
      bounds = null;
      view = null;
      listeners.forEach((fn) => fn(null));
    },
    publish(v) {
      view = v;
      listeners.forEach((fn) => fn(v));
    },
  };
}

export const viewportBridge = createViewportBridge();

export function formatZoom(scale: number): string {
  return `${Math.round(scale * 100)}\u00a0%`;
}

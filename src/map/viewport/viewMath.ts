import {
  fitScale,
  normalizedToScreen,
  screenToNormalized,
  type NormalizedPoint,
  type Size,
  type ViewTransform,
} from '@/map/coords';

export const MAX_SCALE = 4;
export const WHEEL_ZOOM_FACTOR = 1.2;

const MIN_SCALE_FLOOR = 0.01;
const WHEEL_NOTCH_PX = 100;
const WHEEL_LINE_PX = 16;
const ZONE_ORIGIN = { left: 0, top: 0 };

type Point = { x: number; y: number };
export type Insets = { top?: number; right?: number; bottom?: number; left?: number };

export function minScaleFor(zone: Size, image: Size): number {
  try {
    return Math.min(Math.max(fitScale(zone, image), MIN_SCALE_FLOOR), MAX_SCALE);
  } catch {
    return MIN_SCALE_FLOOR;
  }
}

export function wheelDeltaPixels(
  event: { deltaY: number; deltaMode: number },
  zoneHeight: number,
): number {
  if (event.deltaMode === 1) return event.deltaY * WHEEL_LINE_PX;
  if (event.deltaMode === 2) return event.deltaY * zoneHeight;
  return event.deltaY;
}

// Pastilles de lieux (hors villes) : 22 px de diamètre à partir de 30 % de zoom, 14 px à l'échelle
// minimale, interpolation linéaire entre les deux. La zone cliquable ne descend jamais sous 16 px.
export const PIN_FULL_SCALE = 0.3;
export const PIN_MIN_FACTOR = 14 / 22;
const PIN_MIN_HIT_FACTOR = 16 / 22;

export function pinFactor(scale: number, minScale: number): number {
  if (!Number.isFinite(scale) || !Number.isFinite(minScale)) return 1;
  if (scale >= PIN_FULL_SCALE || minScale >= PIN_FULL_SCALE) return 1;
  const t = Math.max(0, (scale - minScale) / (PIN_FULL_SCALE - minScale));
  return PIN_MIN_FACTOR + (1 - PIN_MIN_FACTOR) * t;
}

// Pas de 1/48 (≈ 0,5 px sur 22 px) : la plupart des crans de molette ne changent pas la valeur écrite.
// 14/22 (zoom minimal) et 1 (à partir de 30 %) restent exacts.
export const PIN_FACTOR_STEPS = 48;

export function quantizePinFactor(factor: number): number {
  if (factor <= PIN_MIN_FACTOR) return PIN_MIN_FACTOR;
  if (factor >= 1) return 1;
  return Math.round(factor * PIN_FACTOR_STEPS) / PIN_FACTOR_STEPS;
}

export function pinHitFactor(factor: number): number {
  return Math.max(factor, PIN_MIN_HIT_FACTOR);
}

export function pinVisualFactor(factor: number): number {
  return factor / pinHitFactor(factor);
}

export type ScaleBounds = { minScale: number; maxScale: number };

export function scaleByFactor(scale: number, factor: number, bounds: ScaleBounds): number {
  return Math.min(bounds.maxScale, Math.max(bounds.minScale, scale * factor));
}

export function wheelZoomScale(scale: number, deltaPixels: number, bounds: ScaleBounds): number {
  return scaleByFactor(scale, WHEEL_ZOOM_FACTOR ** (-deltaPixels / WHEEL_NOTCH_PX), bounds);
}

function clampAxis(
  position: number,
  zoneLength: number,
  contentLength: number,
  start = 0,
  end = 0,
): number {
  const free = Math.max(1, zoneLength - start - end);
  if (contentLength <= free) return start + (free - contentLength) / 2;
  return start + Math.min(0, Math.max(free - contentLength, position - start));
}

export function clampView(
  view: ViewTransform,
  zone: Size,
  content: Size,
  insets: Insets = {},
): ViewTransform {
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
  return {
    scale: view.scale,
    positionX: clampAxis(view.positionX, zone.width, content.width * view.scale, left, right),
    positionY: clampAxis(view.positionY, zone.height, content.height * view.scale, top, bottom),
  };
}

export function panView(
  view: ViewTransform,
  delta: Point,
  zone: Size,
  content: Size,
  insets: Insets = {},
): ViewTransform {
  return clampView(
    { ...view, positionX: view.positionX + delta.x, positionY: view.positionY + delta.y },
    zone,
    content,
    insets,
  );
}
function placeAt(
  point: NormalizedPoint,
  screen: Point,
  scale: number,
  content: Size,
): ViewTransform {
  const origin = normalizedToScreen(
    point,
    { scale, positionX: 0, positionY: 0 },
    ZONE_ORIGIN,
    content,
  );
  return { scale, positionX: screen.x - origin.x, positionY: screen.y - origin.y };
}

export function zoomAround(
  view: ViewTransform,
  scale: number,
  anchor: Point,
  zone: Size,
  content: Size,
): ViewTransform {
  const point = screenToNormalized(anchor, view, ZONE_ORIGIN, content);
  return clampView(placeAt(point, anchor, scale, content), zone, content);
}

export function recenterView(
  view: ViewTransform,
  previousZone: Size,
  nextZone: Size,
  content: Size,
): ViewTransform {
  const centre = screenToNormalized(
    { x: previousZone.width / 2, y: previousZone.height / 2 },
    view,
    ZONE_ORIGIN,
    content,
  );
  const target = { x: nextZone.width / 2, y: nextZone.height / 2 };
  return clampView(placeAt(centre, target, view.scale, content), nextZone, content);
}

function uncovered(zone: Size, insets: Insets): { area: Size; left: number; top: number } {
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
  return {
    area: {
      width: Math.max(1, zone.width - left - right),
      height: Math.max(1, zone.height - top - bottom),
    },
    left,
    top,
  };
}

export function centerOnPoint(
  point: NormalizedPoint,
  scale: number,
  zone: Size,
  content: Size,
  insets: Insets = {},
  boundInsets: Insets = {},
): ViewTransform {
  const { area, left, top } = uncovered(zone, insets);
  const target = { x: left + area.width / 2, y: top + area.height / 2 };
  return clampView(placeAt(point, target, scale, content), zone, content, boundInsets);
}

export function isPointVisible(
  point: NormalizedPoint,
  view: ViewTransform,
  zone: Size,
  content: Size,
  insets: Insets = {},
  margin = 0,
): boolean {
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
  const screen = normalizedToScreen(point, view, { left: 0, top: 0 }, content);
  return (
    screen.x >= left + margin &&
    screen.x <= zone.width - right - margin &&
    screen.y >= top + margin &&
    screen.y <= zone.height - bottom - margin
  );
}

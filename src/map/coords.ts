import { MAP_WORLD_FRAME, type WorldFrame } from './calibration';

export { WORLD_MAX, WORLD_MIN, WORLD_SIZE } from './calibration';

export type NormalizedPoint = { u: number; v: number };
export type WorldPoint = { x: number; z: number };
export type Size = { width: number; height: number };
export type ViewTransform = { scale: number; positionX: number; positionY: number };

type Origin = { left: number; top: number };

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isUnitInterval(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isNormalizedPoint(p: unknown): p is NormalizedPoint {
  if (typeof p !== 'object' || p === null) return false;
  const { u, v } = p as Record<string, unknown>;
  return isUnitInterval(u) && isUnitInterval(v);
}

export function clampNormalized(p: NormalizedPoint): NormalizedPoint {
  if (!Number.isFinite(p.u) || !Number.isFinite(p.v)) {
    throw new RangeError('Coordonnée normalisée invalide');
  }
  return { u: Math.min(1, Math.max(0, p.u)), v: Math.min(1, Math.max(0, p.v)) };
}

function assertValidFrame(frame: WorldFrame): void {
  if (
    !isPositiveFinite(frame.width) ||
    !isPositiveFinite(frame.height) ||
    !Number.isFinite(frame.xMin) ||
    !Number.isFinite(frame.zMin)
  ) {
    throw new RangeError('Cadre du monde invalide');
  }
}

export function worldToNormalized(
  p: WorldPoint,
  frame: WorldFrame = MAP_WORLD_FRAME,
): NormalizedPoint {
  assertValidFrame(frame);
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) {
    throw new RangeError('Coordonnée du monde invalide');
  }
  return { u: (p.x - frame.xMin) / frame.width, v: (p.z - frame.zMin) / frame.height };
}

export function normalizedToWorld(
  p: NormalizedPoint,
  frame: WorldFrame = MAP_WORLD_FRAME,
): WorldPoint {
  assertValidFrame(frame);
  if (!Number.isFinite(p.u) || !Number.isFinite(p.v)) {
    throw new RangeError('Coordonnée normalisée invalide');
  }
  return { x: frame.xMin + p.u * frame.width, z: frame.zMin + p.v * frame.height };
}

export function normalizedToContent(p: NormalizedPoint, size: Size): { x: number; y: number } {
  return { x: p.u * size.width, y: p.v * size.height };
}

export function contentToNormalized(c: { x: number; y: number }, size: Size): NormalizedPoint {
  return { u: c.x / size.width, v: c.y / size.height };
}

export function screenToNormalized(
  screen: { x: number; y: number },
  view: ViewTransform,
  origin: Origin,
  size: Size,
): NormalizedPoint {
  return contentToNormalized(
    {
      x: (screen.x - origin.left - view.positionX) / view.scale,
      y: (screen.y - origin.top - view.positionY) / view.scale,
    },
    size,
  );
}

export function normalizedToScreen(
  p: NormalizedPoint,
  view: ViewTransform,
  origin: Origin,
  size: Size,
): { x: number; y: number } {
  const content = normalizedToContent(p, size);
  return {
    x: origin.left + view.positionX + content.x * view.scale,
    y: origin.top + view.positionY + content.y * view.scale,
  };
}

export function fitScale(container: Size, image: Size): number {
  if (
    !isPositiveFinite(container.width) ||
    !isPositiveFinite(container.height) ||
    !isPositiveFinite(image.width) ||
    !isPositiveFinite(image.height)
  ) {
    throw new RangeError('Dimensions invalides');
  }
  return Math.min(container.width / image.width, container.height / image.height);
}

import type { ReactZoomPanPinchContentRef } from 'react-zoom-pan-pinch';
import type { NormalizedPoint, Size, ViewTransform } from '@/map/coords';
import {
  MAX_SCALE,
  centerOnPoint,
  isPointVisible,
  minScaleFor,
  panView,
  recenterView,
  zoomAround,
  type Insets,
  type ScaleBounds,
} from '@/map/viewport/viewMath';
import { isAtMinScale } from '@/map/viewport/viewportBridge';

export type Engine = ReactZoomPanPinchContentRef;
type Point = { x: number; y: number };

export function stopAnimation(engine: Engine) {
  const { instance } = engine;
  if (instance.animationFrame !== null) cancelAnimationFrame(instance.animationFrame);
  instance.animationFrame = null;
  instance.animation = null;
  instance.isAnimating = false;
}

type Frame = { zone: Size; free: Size; rect: DOMRect };

function frameOf(engine: Engine, sheetInset: number): Frame | null {
  const wrapper = engine.instance.wrapperComponent;
  if (!wrapper) return null;
  const rect = wrapper.getBoundingClientRect();
  const free = { width: rect.width, height: rect.height };
  return { zone: { width: free.width + sheetInset, height: free.height }, free, rect };
}

function withSheet(insets: Insets, sheetInset: number): Insets {
  return { ...insets, right: Math.max(insets.right ?? 0, sheetInset) };
}

// Cible de la dernière animation : des commandes rapprochées s'additionnent au lieu de repartir de la position intermédiaire.
type Target = { view: ViewTransform };
const animationTargets = new WeakMap<object, Target>();

function startingView(engine: Engine): ViewTransform {
  const { scale, positionX, positionY } = engine.instance.state;
  return animationTargets.get(engine.instance)?.view ?? { scale, positionX, positionY };
}

function transformTo(engine: Engine, view: ViewTransform, animationTime: number) {
  stopAnimation(engine);
  const { instance } = engine;
  if (animationTime <= 0) {
    animationTargets.delete(instance);
    void engine.setTransform(view.positionX, view.positionY, view.scale, 0);
    return;
  }
  const target: Target = { view };
  animationTargets.set(instance, target);
  const finished = engine.setTransform(view.positionX, view.positionY, view.scale, animationTime);
  void Promise.resolve(finished).then(() => {
    if (animationTargets.get(instance) === target) animationTargets.delete(instance);
  });
}
export function forgetTarget(engine: Engine) {
  animationTargets.delete(engine.instance);
}

export function targetScale(engine: Engine): number | null {
  return animationTargets.get(engine.instance)?.view.scale ?? null;
}

export function fitEngine(engine: Engine, content: Size, minScale: number, animationTime: number) {
  const frame = frameOf(engine, 0);
  if (!frame) return;
  const view = centerOnPoint({ u: 0.5, v: 0.5 }, minScale, frame.free, content);
  transformTo(engine, view, animationTime);
}

export function zoomEngine(
  engine: Engine,
  content: Size,
  nextScale: (current: number, bounds: ScaleBounds) => number,
  anchorIn: (zone: DOMRect) => Point,
  animationTime: number,
  sheetInset = 0,
) {
  const frame = frameOf(engine, sheetInset);
  if (!frame) return;
  const from = animationTime > 0 ? startingView(engine) : engine.instance.state;
  const target = nextScale(from.scale, {
    minScale: minScaleFor(frame.zone, content),
    maxScale: MAX_SCALE,
  });
  const view = zoomAround(
    { scale: from.scale, positionX: from.positionX, positionY: from.positionY },
    target,
    anchorIn(frame.rect),
    frame.free,
    content,
  );
  transformTo(engine, view, animationTime);
}

export function panEngineBy(
  engine: Engine,
  content: Size,
  dx: number,
  dy: number,
  animationTime: number,
) {
  const frame = frameOf(engine, 0);
  if (!frame) return;
  const view = panView(startingView(engine), { x: dx, y: dy }, frame.free, content);
  transformTo(engine, view, animationTime);
}

export function adaptToResize(
  engine: Engine,
  image: Size,
  previous: Size,
  next: Size,
  sheetInset = 0,
) {
  const { scale, positionX, positionY } = engine.instance.state;
  const previousMin = minScaleFor(previous, image);
  const nextMin = minScaleFor(next, image);
  forgetTarget(engine);
  stopAnimation(engine);

  const wasFitted = isAtMinScale(scale, { minScale: previousMin, maxScale: MAX_SCALE });
  if (wasFitted || scale < nextMin) {
    void engine.centerView(nextMin, 0);
    return;
  }
  const free = (zone: Size) => ({
    width: Math.max(1, zone.width - sheetInset),
    height: zone.height,
  });
  const view = recenterView({ scale, positionX, positionY }, free(previous), free(next), image);
  void engine.setTransform(view.positionX, view.positionY, view.scale, 0);
}

export function centerEngineOn(
  engine: Engine,
  content: Size,
  point: NormalizedPoint,
  scale: number | undefined,
  animationTime: number,
  insets?: Insets,
  sheetInset = 0,
) {
  const frame = frameOf(engine, sheetInset);
  if (!frame) return;
  const current = startingView(engine).scale;
  const target = Math.min(MAX_SCALE, Math.max(minScaleFor(frame.zone, content), scale ?? current));
  const view = centerOnPoint(
    point,
    target,
    frame.zone,
    content,
    withSheet(insets ?? {}, sheetInset),
    { right: sheetInset },
  );
  transformTo(engine, view, animationTime);
}

export function revealEngine(
  engine: Engine,
  content: Size,
  point: NormalizedPoint,
  insets: Insets,
  margin: number,
  animationTime: number,
  sheetInset = 0,
) {
  const frame = frameOf(engine, sheetInset);
  if (!frame) return;
  const { scale, positionX, positionY } = startingView(engine);
  const covered = withSheet(insets, sheetInset);
  if (
    isPointVisible(point, { scale, positionX, positionY }, frame.zone, content, covered, margin)
  ) {
    return;
  }
  centerEngineOn(engine, content, point, undefined, animationTime, insets, sheetInset);
}

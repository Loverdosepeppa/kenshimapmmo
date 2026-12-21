import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
} from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { layerVisibilityFromSearch, visibleLayers } from '@/layers/registry';
import {
  clampNormalized,
  isNormalizedPoint,
  screenToNormalized,
  type Size,
  type ViewTransform,
} from '@/map/coords';
import { useMapImage } from '@/map/useMapImage';
import {
  adaptToResize,
  centerEngineOn,
  fitEngine,
  forgetTarget,
  panEngineBy,
  targetScale,
  revealEngine,
  zoomEngine,
  type Engine,
} from '@/map/viewport/engineActions';
import {
  MAP_PAN_EXCLUDED_CLASSES,
  createClickTracker,
  isBackgroundTarget,
} from '@/map/viewport/interaction';
import type { Insets } from '@/map/viewport/viewMath';
import { setInverseScale } from '@/map/viewport/inverseScale';
import {
  refreshLabelMetrics,
  setLabelContext,
  setLabelView,
  type LabelContext,
} from '@/map/viewport/labelFlip';
import { mapKeyCommand } from '@/map/viewport/keyboard';
import { animationMs } from '@/map/viewport/motion';
import { setPinFactor } from '@/map/viewport/pinScale';
import {
  MAX_SCALE,
  minScaleFor,
  pinFactor,
  scaleByFactor,
  wheelDeltaPixels,
  wheelZoomScale,
} from '@/map/viewport/viewMath';
import { ZoomControls } from '@/map/viewport/ZoomControls';
import { viewportBridge } from '@/map/viewport/viewportBridge';

const BUTTON_ZOOM_FACTOR = 1.5;
const BUTTON_ZOOM_MS = 200;
const REVEAL_MARGIN_PX = 24;
const KEY_PAN_MS = 90;
const RESIZE_ALIGN_MS = 200;

const contentProps = { 'data-testid': 'map-content' } as HTMLAttributes<HTMLDivElement>;
const panningOptions = {
  velocityDisabled: true,
  allowRightClickPan: false,
  allowMiddleClickPan: false,
  excluded: MAP_PAN_EXCLUDED_CLASSES,
};
const pinchOptions = { excluded: MAP_PAN_EXCLUDED_CLASSES };
const wheelOptions = { disabled: true, excluded: [] };
const doubleClickOptions = { disabled: true };

function measureZone(element: HTMLElement): Size {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
}

function sameSize(a: Size, b: Size): boolean {
  return a.width === b.width && a.height === b.height;
}

type PendingRun = { run: (() => void) | null; frame: number };

function runPending(pending: PendingRun) {
  cancelAnimationFrame(pending.frame);
  const { run } = pending;
  pending.run = null;
  pending.frame = 0;
  run?.();
}

function writeScaleDependents(
  ref: ReactZoomPanPinchRef,
  view: ViewTransform,
  minScale: number | null,
) {
  const inverse = 1 / view.scale;
  ref.instance.contentComponent?.style.setProperty('--inv-scale', String(inverse));
  setInverseScale(inverse);
  if (minScale !== null) setPinFactor(pinFactor(view.scale, minScale));
  setLabelView(view);
}

const LABEL_AVOID_MARGIN = 4;

function measureLabelContext(
  container: HTMLElement,
  wrapper: HTMLElement,
  content: Size,
): LabelContext {
  const origin = container.getBoundingClientRect();
  const free = wrapper.getBoundingClientRect();
  const controls = container.querySelector('[data-zoom-controls]')?.getBoundingClientRect();
  return {
    content,
    bounds: { left: 0, top: 0, right: free.width, bottom: free.height },
    avoid: controls
      ? [
          {
            left: controls.left - origin.left - LABEL_AVOID_MARGIN,
            top: controls.top - origin.top - LABEL_AVOID_MARGIN,
            right: controls.right - origin.left + LABEL_AVOID_MARGIN,
            bottom: controls.bottom - origin.top + LABEL_AVOID_MARGIN,
          },
        ]
      : [],
  };
}

export function MapViewport({
  crosshair = false,
  sheetInset = 0,
}: {
  crosshair?: boolean;
  sheetInset?: number;
}) {
  const mapImage = useMapImage();
  const helpId = useId();
  const sheetInsetRef = useRef(sheetInset);
  const pendingRef = useRef<PendingRun>({ run: null, frame: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine>(null);
  const zoneRef = useRef<Size | null>(null);
  const imageSizeRef = useRef<Size | null>(null);
  const minScaleRef = useRef<number | null>(null);
  const [zone, setZone] = useState<Size | null>(null);
  const [initialInverseScale, setInitialInverseScale] = useState<number | null>(null);

  const image = mapImage.status === 'ready' ? mapImage.image : null;
  const imageSize = image?.size ?? null;
  const minScale = zone && imageSize ? minScaleFor(zone, imageSize) : null;
  if (minScale !== null && initialInverseScale === null) setInitialInverseScale(1 / minScale);
  const visibility = useMemo(() => layerVisibilityFromSearch(window.location.search), []);
  const wrapperStyle = useMemo(
    () =>
      ({
        width: sheetInset > 0 ? `calc(100% - ${sheetInset}px)` : '100%',
        height: '100%',
        overflow: 'visible',
        touchAction: 'none',
      }) satisfies CSSProperties,
    [sheetInset],
  );

  const refreshLabels = useCallback(() => {
    const container = containerRef.current;
    const wrapper = engineRef.current?.instance.wrapperComponent;
    const content = imageSizeRef.current;
    setLabelContext(
      container && wrapper && content ? measureLabelContext(container, wrapper, content) : null,
    );
  }, []);

  useLayoutEffect(() => {
    minScaleRef.current = minScale;
    if (minScale === null) return;
    setPinFactor(pinFactor(engineRef.current?.instance.state.scale ?? minScale, minScale));
  }, [minScale]);

  useLayoutEffect(() => {
    if (sheetInsetRef.current === sheetInset) return;
    sheetInsetRef.current = sheetInset;
    const instance = engineRef.current?.instance;
    instance?.onSizeChange();
    refreshLabels();
    // Un clic de carte ouvre la fiche pendant le relâchement du pointeur : la bibliothèque finit
    // alors son geste en annulant toute animation. La demande attend dans ce cas l'image suivante.
    if (instance && (instance.isPanning || instance.isPinching)) return;
    runPending(pendingRef.current);
  }, [sheetInset, refreshLabels]);

  useLayoutEffect(() => {
    imageSizeRef.current = imageSize;
  }, [imageSize]);

  const engineMounted = minScale !== null;
  useLayoutEffect(() => {
    if (!engineMounted || !imageSize) return;
    refreshLabels();
    let current = true;
    void document.fonts?.ready.then(() => {
      if (current) refreshLabelMetrics();
    });
    return () => {
      current = false;
      setLabelContext(null);
    };
  }, [engineMounted, imageSize, refreshLabels]);

  useLayoutEffect(() => {
    if (initialInverseScale !== null) setInverseScale(initialInverseScale);
  }, [initialInverseScale]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const next = measureZone(container);
      const previous = zoneRef.current;
      zoneRef.current = next;
      const engine = engineRef.current;
      const image = imageSizeRef.current;
      if (previous && engine && image && !sameSize(previous, next)) {
        adaptToResize(engine, image, previous, next, sheetInsetRef.current);
        refreshLabels();
      }
      setZone((current) => (current && sameSize(current, next) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [refreshLabels]);

  useEffect(() => {
    const engine = engineRef.current;
    const container = containerRef.current;
    if (minScale === null || !engine || !container || !imageSize) return;

    const zoomButton = (factor: number) =>
      zoomEngine(
        engine,
        imageSize,
        (scale, bounds) => scaleByFactor(scale, factor, bounds),
        (rect) => ({ x: rect.width / 2, y: rect.height / 2 }),
        animationMs(BUTTON_ZOOM_MS),
        sheetInsetRef.current,
      );

    const afterSheetLayout = (insets: Insets | undefined, run: () => void) => {
      const pending = pendingRef.current;
      cancelAnimationFrame(pending.frame);
      pending.frame = 0;
      if ((insets?.right ?? 0) > sheetInsetRef.current) {
        pending.run = run;
        pending.frame = requestAnimationFrame(() => runPending(pending));
      } else {
        pending.run = null;
        run();
      }
    };
    viewportBridge.attach(
      {
        zoomIn: () => zoomButton(BUTTON_ZOOM_FACTOR),
        zoomOut: () => zoomButton(1 / BUTTON_ZOOM_FACTOR),
        fit: () => fitEngine(engine, imageSize, minScale, animationMs(BUTTON_ZOOM_MS)),
        getTargetScale: () => targetScale(engine),
        centerOn: (point, scale, insets) =>
          afterSheetLayout(insets, () =>
            centerEngineOn(
              engine,
              imageSize,
              point,
              scale,
              animationMs(BUTTON_ZOOM_MS),
              insets,
              sheetInsetRef.current,
            ),
          ),
        reveal: (point, insets) =>
          afterSheetLayout(insets, () =>
            revealEngine(
              engine,
              imageSize,
              point,
              insets ?? {},
              REVEAL_MARGIN_PX,
              animationMs(BUTTON_ZOOM_MS),
              sheetInsetRef.current,
            ),
          ),
        getContentSize: () => imageSize,
        getOrigin: () => {
          const { left, top } = container.getBoundingClientRect();
          return { left, top };
        },
      },
      { minScale, maxScale: MAX_SCALE },
    );
    const { scale, positionX, positionY } = engine.instance.state;
    viewportBridge.publish({ scale, positionX, positionY });
  }, [minScale, imageSize]);

  useEffect(
    () => () => {
      const pending = pendingRef.current;
      cancelAnimationFrame(pending.frame);
      pending.run = null;
      viewportBridge.detach();
    },
    [],
  );

  useEffect(() => {
    const engine = engineRef.current;
    const wrapper = engine?.instance.wrapperComponent;
    if (!engineMounted || !engine || !wrapper) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const content = imageSizeRef.current;
      if (!content || engine.instance.isPanning || event.deltaY === 0) return;

      zoomEngine(
        engine,
        content,
        (scale, bounds) =>
          wheelZoomScale(scale, wheelDeltaPixels(event, wrapper.clientHeight), bounds),
        (rect) => ({ x: event.clientX - rect.left, y: event.clientY - rect.top }),
        0,
        sheetInsetRef.current,
      );
    };
    wrapper.addEventListener('wheel', onWheel, { passive: false });
    return () => wrapper.removeEventListener('wheel', onWheel);
  }, [engineMounted]);

  // Filet de sécurité : la position de la carte est celle de la bibliothèque. Un défilement natif des
  // conteneurs overflow: hidden (focus d'un élément hors zone) la désynchroniserait des clics et de
  // l'aperçu : il est annulé aussitôt, sans effet visible.
  useEffect(() => {
    const wrapper = engineRef.current?.instance.wrapperComponent;
    const targets = [containerRef.current, wrapper].filter((element) => element != null);
    if (!engineMounted || targets.length === 0) return;
    const resetScroll = (element: HTMLElement) => {
      if (element.scrollLeft !== 0) element.scrollLeft = 0;
      if (element.scrollTop !== 0) element.scrollTop = 0;
    };
    const onScroll = (event: Event) => resetScroll(event.currentTarget as HTMLElement);
    for (const element of targets) {
      resetScroll(element);
      element.addEventListener('scroll', onScroll);
    }
    return () => {
      for (const element of targets) element.removeEventListener('scroll', onScroll);
    };
  }, [engineMounted]);

  useEffect(() => {
    const engine = engineRef.current;
    const wrapper = engine?.instance.wrapperComponent;
    if (!engineMounted || !engine || !wrapper) return;

    const tracker = createClickTracker();
    let activePointer: number | null = null;
    const abandon = () => {
      tracker.cancel();
      activePointer = null;
    };

    const onPointerDown = (event: PointerEvent) => {
      const pending = pendingRef.current;
      cancelAnimationFrame(pending.frame);
      pending.frame = 0;
      pending.run = null;
      forgetTarget(engine);
      if (!event.isPrimary || event.button !== 0) return abandon();
      if (!isBackgroundTarget(event.target)) return abandon();
      activePointer = event.pointerId;
      tracker.begin({ x: event.clientX, y: event.clientY });
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId === activePointer) tracker.move({ x: event.clientX, y: event.clientY });
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      if (!tracker.end({ x: event.clientX, y: event.clientY })) return;
      const point = viewportBridge.screenToNormalized(event.clientX, event.clientY);
      if (!point || !isNormalizedPoint(point)) return;
      viewportBridge.emitMapClick(clampNormalized(point));
    };

    wrapper.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', abandon);
    return () => {
      wrapper.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', abandon);
    };
  }, [engineMounted]);

  const { t } = useI18n();
  const layers = visibleLayers(visibility);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (
      crosshair &&
      event.key === 'Enter' &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const container = containerRef.current;
      const engine = engineRef.current;
      const content = imageSizeRef.current;
      if (!container || !engine || !content) return;
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      const freeWidth = Math.max(0, rect.width - sheetInset);
      const center = clampNormalized(
        screenToNormalized(
          { x: freeWidth / 2, y: rect.height / 2 },
          {
            positionX: engine.state.positionX,
            positionY: engine.state.positionY,
            scale: engine.state.scale,
          },
          { left: 0, top: 0 },
          content,
        ),
      );
      viewportBridge.emitMapClick(center);
      return;
    }
    const command = mapKeyCommand(event);
    if (!command) return;
    event.preventDefault();
    if (command.kind === 'zoom') {
      if (command.direction === 'in') viewportBridge.zoomIn();
      else viewportBridge.zoomOut();
    } else if (command.kind === 'fit') {
      viewportBridge.fit();
    } else {
      const engine = engineRef.current;
      const content = imageSizeRef.current;
      if (!engine || !content) return;
      panEngineBy(
        engine,
        content,
        command.dx,
        command.dy,
        event.repeat ? 0 : animationMs(KEY_PAN_MS),
      );
    }
  };
  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={t('map.aria')}
      aria-describedby={helpId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn(
        'group relative size-full touch-none overflow-hidden bg-ink outline-none select-none',
        crosshair ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing',
      )}
    >
      {mapImage.status === 'error' && (
        <p className="absolute top-1/2 left-1/2 m-0 -translate-x-1/2 -translate-y-1/2 text-sm whitespace-nowrap text-sand">
          {t('map.loadError')}
        </p>
      )}
      {minScale !== null && image && (
        <TransformWrapper
          ref={engineRef}
          minScale={minScale}
          maxScale={MAX_SCALE}
          initialScale={minScale}
          limitToBounds
          centerOnInit
          centerZoomedOut
          disablePadding
          autoAlignment={{ animationTime: animationMs(RESIZE_ALIGN_MS) }}
          doubleClick={doubleClickOptions}
          wheel={wheelOptions}
          panning={panningOptions}
          pinch={pinchOptions}
          onInit={(ref) => writeScaleDependents(ref, ref.state, minScaleRef.current)}
          onTransform={(ref, state) => {
            writeScaleDependents(ref, state, minScaleRef.current);
            viewportBridge.publish(state);
          }}
        >
          <TransformComponent
            wrapperStyle={wrapperStyle}
            contentStyle={
              {
                width: image.size.width,
                height: image.size.height,
                position: 'relative',
                '--inv-scale': initialInverseScale ?? 1,
              } as CSSProperties
            }
            contentProps={contentProps}
          >
            {layers.map(({ id, zIndex, Renderer }) => (
              <div
                key={id}
                data-layer-id={id}
                className="pointer-events-none absolute inset-0"
                style={{ zIndex }}
              >
                <Renderer imageSize={image.size} />
              </div>
            ))}
          </TransformComponent>
        </TransformWrapper>
      )}
      <ZoomControls />
      <p id={helpId} className="sr-only">
        {t('map.keysHelp')}
      </p>
      <div
        data-map-focus-ring
        aria-hidden="true"
        style={{ right: sheetInset }}
        className="pointer-events-none absolute inset-0 z-10 hidden ring-2 ring-ring ring-inset group-focus-visible:block"
      />
    </div>
  );
}

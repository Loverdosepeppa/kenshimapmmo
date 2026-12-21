import { useEffect, useMemo, useRef, type ComponentType } from 'react';
import { getGameLocation } from '@/data/game/loadLocations';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import type { LayerRenderProps } from '@/layers/types';
import { useRouteSelectionStore, type MapTargetRef } from '@/lib/routeSelectionStore';
import { contrastRatio } from '@/lib/color';
import { normalizedToContent, type NormalizedPoint } from '@/map/coords';
import { MapAnchor } from '@/map/viewport/MapAnchor';
import { viewportBridge } from '@/map/viewport/viewportBridge';

const DEFAULT_DASH = [10, 6];

const DARK_TEXT = '#111111';
const LIGHT_TEXT = '#ffffff';

function hexContrastText(hex: string): string {
  return contrastRatio(hex, DARK_TEXT) > contrastRatio(hex, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}

function readDashNumbers(): number[] {
  if (typeof document === 'undefined') return DEFAULT_DASH;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--route-dash').trim();
  if (!raw) return DEFAULT_DASH;
  const parsed = raw
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  return parsed.length > 0 ? parsed : DEFAULT_DASH;
}

export const ConnectionLinesLayer: ComponentType<LayerRenderProps> = ({ imageSize }) => {
  const routePoints = useRouteSelectionStore((s) => s.points);
  const mapHighlight = useMultiplayerStore((s) => s.mapHighlight);
  const markers = useMarkersStore((s) => s.markers);
  const themeId = useSettingsStore((s) => s.themeId);

  const casingRef = useRef<SVGPolylineElement>(null);
  const dashRef = useRef<SVGPolylineElement>(null);

  const active = useMemo(() => {
    let refs: readonly MapTargetRef[];
    let color = 'var(--rust)';
    let badgeText = 'var(--rust-contrast)';

    if (routePoints.length >= 2) {
      refs = routePoints;
    } else if (mapHighlight.kind !== 'none' && mapHighlight.chain.length >= 2) {
      refs = mapHighlight.chain;
      color = mapHighlight.color;
      badgeText = hexContrastText(mapHighlight.color);
    } else {
      return null;
    }

    const resolved: { ref: MapTargetRef; pos: NormalizedPoint }[] = [];
    for (const ref of refs) {
      const pos =
        ref.kind === 'location'
          ? getGameLocation(ref.id)?.position
          : Object.hasOwn(markers, ref.id)
            ? markers[ref.id]?.position
            : undefined;
      if (pos) resolved.push({ ref, pos });
    }
    if (resolved.length < 2) return null;
    return { points: resolved, color, badgeText };
  }, [routePoints, mapHighlight, markers]);

  // Épaisseur et pointillés divisés par l'échelle dans le DOM : traits nets à tout zoom, sans rendu.
  useEffect(() => {
    if (!active) return;
    const dashBase = readDashNumbers();
    const applyScale = (scale: number) => {
      const inv = scale > 0 ? 1 / scale : 1;
      if (casingRef.current) {
        casingRef.current.setAttribute('stroke-width', String(6 * inv));
      }
      if (dashRef.current) {
        dashRef.current.setAttribute('stroke-width', String(3 * inv));
        dashRef.current.setAttribute(
          'stroke-dasharray',
          dashBase.map((n) => (n * inv).toFixed(2)).join(' '),
        );
      }
    };
    applyScale(viewportBridge.get()?.scale ?? 1);
    return viewportBridge.subscribe((view) => {
      if (view) applyScale(view.scale);
    });
  }, [active, themeId]);

  if (!active) return null;

  const polylinePoints = active.points
    .map(({ pos }) => {
      const { x, y } = normalizedToContent(pos, imageSize);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      data-layer="connection-lines"
      data-theme-id={themeId}
      className="pointer-events-none absolute inset-0"
    >
      <svg
        width={imageSize.width}
        height={imageSize.height}
        viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full"
      >
        <polyline
          ref={casingRef}
          fill="none"
          stroke="var(--ink)"
          strokeOpacity={0.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        <polyline
          ref={dashRef}
          data-connection-polyline=""
          fill="none"
          stroke={active.color}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
      </svg>
      {active.points.map(({ ref, pos }, index) => (
        <MapAnchor
          key={`${ref.kind}:${ref.id}`}
          position={pos}
          data-route-step={index + 1}
          className="z-20"
        >
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: 'translate(8px, -22px)',
              minWidth: 18,
              height: 18,
              padding: '0 4px',
              borderRadius: 9999,
              backgroundColor: active.color,
              color: active.badgeText,
              border: '1.5px solid var(--ink)',
              fontSize: 11,
              fontWeight: 600,
              lineHeight: '15px',
              textAlign: 'center',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            {index + 1}
          </span>
        </MapAnchor>
      ))}
    </div>
  );
};

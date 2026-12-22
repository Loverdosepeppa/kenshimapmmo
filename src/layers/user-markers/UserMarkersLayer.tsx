import { memo, type ComponentType, type KeyboardEvent, type SyntheticEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useI18n } from '@/i18n';
import { refuseWhileDrafting } from '@/features/markers/ui/draftGuard';
import { rememberMarkerOrigin } from '@/features/markers/ui/focusReturn';
import { MarkerShape } from '@/features/markers/ui/MarkerShape';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import {
  shownSheetId,
  visibleMarkerIds,
  visibleReadingOrder,
} from '@/features/markers/state/visibleMarkers';
import { createRovingStore } from '@/lib/roving';
import { cn } from '@/lib/utils';
import {
  activateOnFocus,
  rovingKeyDown,
  useRovingSync,
  useRovingTabIndex,
  type RovingSource,
} from '@/lib/useRoving';
import { wantsRouteToggle } from '@/layers/connection-lines/routeClick';
import type { LayerRenderProps } from '@/layers/types';
import { indexOfTarget, useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { useRenderCount } from '@/map/debug/renderCounts';
import { MapAnchor } from '@/map/viewport/MapAnchor';
import { revealOnKeyboardFocus } from '@/map/viewport/revealOnFocus';
import { markerById, type MarkerDraft } from '@/features/markers/model/marker';
import { fontStackFor } from '@/themes/fontCatalog';
import { useMarkerDrag } from '@/features/markers/ui/useMarkerDrag';
import { usePreviewDrag } from '@/features/markers/ui/usePreviewDrag';

const MIN_HIT_SIZE = 16;
const LABEL_GAP = 4;

const rovingStore = createRovingStore();
const markersSource: RovingSource = {
  get: () => {
    const state = useMarkersStore.getState();
    return { order: visibleReadingOrder(state), openedId: shownSheetId(state.sheet) };
  },
  subscribe: (listener) => useMarkersStore.subscribe(listener),
};

function locateMarker(layer: Element, id: string): HTMLElement | null {
  const anchor = [...layer.querySelectorAll('[data-marker-id]')].find(
    (element) => element.getAttribute('data-marker-id') === id,
  );
  return anchor?.querySelector<HTMLElement>('[data-marker-hit]') ?? null;
}

type LabelSource = Pick<
  MarkerDraft,
  'name' | 'size' | 'labelPosition' | 'labelSize' | 'labelColor' | 'labelFont'
>;

function MarkerLabel({ source }: { source: LabelSource }) {
  const defaults = useSettingsStore((s) => s.markerLabelDefaults);
  const position = source.labelPosition ?? defaults.position;
  if (position === 'hidden' || source.name.trim() === '') return null;
  const font = source.labelFont ?? defaults.font;
  const offset = source.size / 2 + 6;
  return (
    <span
      data-marker-label=""
      data-label-pos={position}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        transform: 'translateX(-50%)',
        ...(position === 'top' ? { bottom: offset } : { top: offset }),
        fontSize: source.labelSize ?? defaults.size,
        color: source.labelColor ?? defaults.color,
        fontFamily: font ? fontStackFor(font) : undefined,
        background: 'color-mix(in srgb, var(--ink) 82%, transparent)',
        padding: '1px 5px',
        borderRadius: '3px',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      {source.name}
    </span>
  );
}

function hitStyle(size: number) {
  const side = Math.max(size, MIN_HIT_SIZE);
  return {
    position: 'absolute',
    left: 0,
    top: 0,
    width: side,
    height: side,
    transform: 'translate(-50%, -50%)',
    touchAction: 'none',
    userSelect: 'none',
  } as const;
}

const MarkerItem = memo(function MarkerItem({ id }: { id: string }) {
  useRenderCount('MarkerItem');
  useRenderCount(`MarkerItem#${id}`);
  const { t } = useI18n();
  const marker = useMarkersStore((s) => markerById(s.markers, id));
  const selected = useMarkersStore(
    (s) => (s.sheet.kind === 'view' || s.sheet.kind === 'edit') && s.sheet.id === id,
  );
  const draft = useMarkersStore((s) =>
    s.sheet.kind === 'edit' && s.sheet.id === id ? s.sheet.draft : null,
  );
  const inRoute = useRouteSelectionStore(
    (s) => indexOfTarget(s.points, { kind: 'marker', id }) >= 0,
  );
  const routeMode = useRouteSelectionStore((s) => s.modeActive);
  const showDiplomacyOnMap = useSettingsStore((s) => s.showDiplomacyOnMap);
  const diplomacyColors = useSettingsStore((s) => s.diplomacyColors);
  const playerColor = useMultiplayerStore((s): string | undefined => {
    const highlight = s.mapHighlight;
    if (highlight.kind === 'none') return undefined;
    if (highlight.markerIds.has(id)) return highlight.color;
    if (showDiplomacyOnMap && (highlight.kind === 'faction' || highlight.kind === 'gameFaction')) {
      if (highlight.warMarkerIds?.has(id)) return diplomacyColors.war;
      if (highlight.allyMarkerIds?.has(id)) return diplomacyColors.ally;
      if (highlight.peaceMarkerIds?.has(id)) return diplomacyColors.peace;
    }
    return undefined;
  });
  const highlightColor = inRoute ? 'var(--rust)' : playerColor;
  const openStore = useMarkersStore((s) => s.openMarker);
  const openMarker = (id: string, event: SyntheticEvent<Element>) => {
    if (wantsRouteToggle(event)) {
      useRouteSelectionStore.getState().togglePoint({ kind: 'marker', id });
      return;
    }
    if (refuseWhileDrafting()) return;
    openStore(id);
    rememberMarkerOrigin(id, 'map');
  };
  const defaultLabelPosition = useSettingsStore((s) => s.markerLabelDefaults.position);
  const tabIndex = useRovingTabIndex(rovingStore, id);
  const { onPointerDown, onClickCapture, livePosition, dragging } = useMarkerDrag(id);
  if (!marker) return null;
  const shown = draft ?? marker;

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (rovingKeyDown(event, rovingStore, id, locateMarker)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      openMarker(id, event);
    } else if (event.key === ' ') {
      event.preventDefault();
    }
  };
  const onKeyUp = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    openMarker(id, event);
  };

  return (
    <MapAnchor
      position={livePosition ?? shown.position}
      interactive
      data-marker-id={id}
      data-dragging={dragging || undefined}
      className={cn('focus-within:z-10 hover:z-10', (selected || highlightColor) && 'z-10')}
    >
      <span
        data-marker-hit
        data-editing={draft ? true : undefined}
        className="peer"
        role="button"
        tabIndex={tabIndex}
        title={shown.name}
        aria-label={t('markers.ariaPrefix', { name: marker.name })}
        aria-pressed={selected}
        style={hitStyle(shown.size)}
        onPointerDown={routeMode ? undefined : onPointerDown}
        onClickCapture={onClickCapture}
        onClick={(event) => openMarker(id, event)}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onFocus={(event) => {
          activateOnFocus(rovingStore, id);
          revealOnKeyboardFocus(event.currentTarget, livePosition ?? shown.position);
        }}
      />
      <MarkerShape
        shape={shown.shape}
        color={shown.color}
        size={shown.size}
        icon={shown.icon}
        iconColor={shown.iconColor}
        selected={selected}
        highlightColor={highlightColor}
      />
      <MarkerLabel source={shown} />
      {(shown.labelPosition ?? defaultLabelPosition) === 'hidden' && (
        <span
          aria-hidden="true"
          className="border-rule-strong pointer-events-none absolute left-0 max-w-48 -translate-x-1/2 truncate rounded-sm border bg-ink px-1.5 py-0.5 text-xs whitespace-nowrap text-sand opacity-0 peer-hover:opacity-100 peer-focus-visible:opacity-100"
          style={{ top: Math.max(shown.size, MIN_HIT_SIZE) / 2 + LABEL_GAP }}
        >
          {shown.name}
        </span>
      )}
    </MapAnchor>
  );
});

function PreviewMarker() {
  const draft = useMarkersStore((s) => (s.sheet.kind === 'create' ? s.sheet.draft : null));
  const { onPointerDown, dragging } = usePreviewDrag();
  if (!draft) return null;
  return (
    <MapAnchor
      position={draft.position}
      interactive
      data-preview
      data-dragging={dragging || undefined}
    >
      <span
        data-preview-hit
        aria-hidden="true"
        style={{ ...hitStyle(draft.size), cursor: dragging ? 'grabbing' : 'grab' }}
        onPointerDown={onPointerDown}
      />
      <MarkerShape
        shape={draft.shape}
        color={draft.color}
        size={draft.size}
        icon={draft.icon}
        iconColor={draft.iconColor}
        preview
      />
      <MarkerLabel source={draft} />
    </MapAnchor>
  );
}

export const UserMarkersLayer: ComponentType<LayerRenderProps> = () => {
  useRenderCount('UserMarkersLayer');
  const { t } = useI18n();
  const ids = useMarkersStore(useShallow(visibleMarkerIds));
  useRovingSync(rovingStore, markersSource);
  const dragScope = useMarkersStore((s) =>
    s.sheet.kind === 'create' ? 'none' : s.sheet.kind === 'edit' ? 'edit' : 'all',
  );

  return (
    <div
      data-layer="user-markers"
      data-drag-scope={dragScope}
      role="group"
      aria-label={t('map.layer.userMarkers')}
      className="absolute inset-0"
    >
      {ids.map((id) => (
        <MarkerItem key={id} id={id} />
      ))}
      <PreviewMarker />
    </div>
  );
};

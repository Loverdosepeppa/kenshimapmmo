import {
  memo,
  useEffect,
  useMemo,
  useRef,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type SyntheticEvent,
} from 'react';
import { GAME_CATEGORIES } from '@/data/game/categories';
import { GAME_LOCATIONS, getGameLocation } from '@/data/game/loadLocations';
import {
  displayLocationName,
  hasActiveLocationFilters,
  matchesLocationFilters,
} from '@/features/game-locations/model/filterLocations';
import { personalTint } from '@/features/game-locations/model/personalTint';
import {
  hiddenSelectionId,
  probeLocationSelection,
  useGameLocationsStore,
} from '@/features/game-locations/state/gameLocationsStore';
import { rememberLocationOrigin } from '@/features/game-locations/ui/focusLocation';
import { LocationIcon } from '@/features/game-locations/ui/LocationIcon';
import { useMultiplayerStore } from '@/features/multiplayer/state/multiplayerStore';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { useI18n, type MessageKey } from '@/i18n';
import { wantsRouteToggle } from '@/layers/connection-lines/routeClick';
import type { LayerRenderProps } from '@/layers/types';
import { indexOfTarget, useRouteSelectionStore } from '@/lib/routeSelectionStore';
import { normalizeText } from '@/lib/normalizeText';
import { createRovingStore, readingOrder } from '@/lib/roving';
import {
  activateOnFocus,
  rovingKeyDown,
  useRovingSync,
  useRovingTabIndex,
  type RovingSource,
} from '@/lib/useRoving';
import { useRenderCount } from '@/map/debug/renderCounts';
import { refreshLabelMetrics, trackLabel } from '@/map/viewport/labelFlip';
import { MapAnchor } from '@/map/viewport/MapAnchor';
import { trackPin } from '@/map/viewport/pinScale';
import { revealOnKeyboardFocus } from '@/map/viewport/revealOnFocus';
import { usePanThroughClick } from '@/map/viewport/usePanThroughClick';
import './gameLocations.css';

const PIN_SIZE = 22;
const ICON_SIZE = 14;

function trackPinRef(element: HTMLElement | null): (() => void) | undefined {
  return element ? trackPin(element) : undefined;
}

function trackLabelRef(element: HTMLElement | null): (() => void) | undefined {
  if (!element) return undefined;
  const id = element.closest('[data-location-id]')?.getAttribute('data-location-id');
  const location = id ? getGameLocation(id) : undefined;
  return location ? trackLabel(element, location.position) : undefined;
}

const DRAW_ORDER = new Map(GAME_CATEGORIES.map((category, index) => [category.id, index]));
const DRAWN_LOCATION_IDS: readonly string[] = [...GAME_LOCATIONS]
  .sort((a, b) => (DRAW_ORDER.get(b.category) ?? 0) - (DRAW_ORDER.get(a.category) ?? 0))
  .map((location) => location.id);
const READING_LOCATION_IDS: readonly string[] = readingOrder(GAME_LOCATIONS);
const rovingStore = createRovingStore();

function locatePin(layer: Element, id: string): HTMLElement | null {
  const anchor = [...layer.querySelectorAll('[data-location-id]')].find(
    (element) => element.getAttribute('data-location-id') === id,
  );
  return anchor?.querySelector<HTMLElement>('[data-location-hit]') ?? null;
}

function inAddMode(event: SyntheticEvent<Element>): boolean {
  return event.currentTarget.closest('[data-map-mode="add"]') !== null;
}

const LocationItem = memo(function LocationItem({ id }: { id: string }) {
  useRenderCount('LocationItem');
  const location = getGameLocation(id);
  const selected = useGameLocationsStore((s) => s.selectedId === id);
  const select = useGameLocationsStore((s) => s.select);
  const inRoute = useRouteSelectionStore(
    (s) => indexOfTarget(s.points, { kind: 'location', id }) >= 0,
  );
  const showDiplomacyOnMap = useSettingsStore((s) => s.showDiplomacyOnMap);
  const diplomacyColors = useSettingsStore((s) => s.diplomacyColors);
  const highlightKind = useMultiplayerStore((s): 'own' | 'war' | 'ally' | 'peace' | null => {
    const highlight = s.mapHighlight;
    if (highlight.kind === 'none') return null;
    if (highlight.locationIds.has(id)) return 'own';
    if (showDiplomacyOnMap && (highlight.kind === 'faction' || highlight.kind === 'gameFaction')) {
      if (highlight.warLocationIds?.has(id)) return 'war';
      if (highlight.allyLocationIds?.has(id)) return 'ally';
      if (highlight.peaceLocationIds?.has(id)) return 'peace';
    }
    return null;
  });
  const ownHighlightColor = useMultiplayerStore((s): string | undefined =>
    s.mapHighlight.kind !== 'none' && s.mapHighlight.locationIds.has(id)
      ? s.mapHighlight.color
      : undefined,
  );
  const resolvedHighlightColor =
    highlightKind === 'own'
      ? ownHighlightColor
      : highlightKind === 'war'
        ? diplomacyColors.war
        : highlightKind === 'ally'
          ? diplomacyColors.ally
          : highlightKind === 'peace'
            ? diplomacyColors.peace
            : undefined;
  const pinColor = inRoute ? 'var(--rust)' : resolvedHighlightColor;
  const diplomacyKind =
    !inRoute && (highlightKind === 'war' || highlightKind === 'ally' || highlightKind === 'peace')
      ? highlightKind
      : undefined;
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const cityLabelColor = useSettingsStore((s) => s.cityLabelColor);
  const annotation = useAnnotationsStore((s) =>
    Object.hasOwn(s.annotations, id) ? s.annotations[id] : undefined,
  );
  const statusColors = useSettingsStore((s) => s.statusColors);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const { locale, t } = useI18n();
  const tabIndex = useRovingTabIndex(rovingStore, id);
  const spaceDown = useRef(false);

  const open = () => {
    select(id);
    rememberLocationOrigin(id, 'map');
  };
  const activate = (event: SyntheticEvent<Element>) => {
    if (inAddMode(event)) probeLocationSelection(id);
    else if (wantsRouteToggle(event)) {
      useRouteSelectionStore.getState().togglePoint({ kind: 'location', id });
    } else open();
  };
  const pointer = usePanThroughClick<HTMLSpanElement>(activate);
  if (!location) return null;

  const isTown = location.category === 'town';
  const showLabel = annotation?.showLabel !== undefined ? annotation.showLabel : isTown;
  const name = displayLocationName(location, { mode: nomenclature, locale });
  const categoryLabel = t(`locations.category.${location.category}` as MessageKey);

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (rovingKeyDown(event, rovingStore, id, locatePin)) return;
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      activate(event);
    } else if (event.key === ' ') {
      event.preventDefault();
      spaceDown.current = true;
    }
  };
  const onKeyUp = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== ' ' || !spaceDown.current) return;
    spaceDown.current = false;
    event.preventDefault();
    activate(event);
  };

  const dimmed = Boolean(annotation?.dimmed);
  const tintColor = personalTint(annotation, statusColors, tagColors);
  const hitStyle = {
    width: PIN_SIZE,
    height: PIN_SIZE,
    ...(tintColor ? { '--pin-tint': tintColor } : null),
    ...(pinColor ? { '--highlight-color': pinColor } : null),
  } as CSSProperties;

  return (
    <MapAnchor
      position={location.position}
      panThrough
      data-location-id={id}
      data-dimmed={dimmed ? 'true' : undefined}
      data-tinted={tintColor ? 'true' : undefined}
      data-multiplayer-highlight={pinColor ? 'true' : undefined}
      data-diplomacy-highlight={diplomacyKind}
      className={pinColor ? 'z-20' : selected ? 'z-10' : undefined}
    >
      <span
        ref={isTown ? undefined : trackPinRef}
        data-location-hit
        role="button"
        tabIndex={tabIndex}
        title={name}
        aria-label={`${categoryLabel} : ${name}`}
        aria-pressed={selected}
        style={hitStyle}
        onPointerDown={pointer.onPointerDown}
        onClick={pointer.onClick}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => {
          spaceDown.current = false;
        }}
        onFocus={(event) => {
          activateOnFocus(rovingStore, id);
          revealOnKeyboardFocus(event.currentTarget, location.position);
        }}
      >
        <span data-pin-visual>
          <LocationIcon
            category={location.category}
            sourceType={location.sourceType}
            size={ICON_SIZE}
            colorOverride={annotation?.iconColor}
          />
        </span>
      </span>
      {showLabel && (
        <span
          ref={trackLabelRef}
          data-location-label
          aria-hidden="true"
          style={{ pointerEvents: 'none', color: annotation?.labelColor ?? cityLabelColor }}
        >
          {name}
        </span>
      )}
    </MapAnchor>
  );
});

export const GameLocationsLayer: ComponentType<LayerRenderProps> = () => {
  useRenderCount('GameLocationsLayer');
  const query = useGameLocationsStore((s) => s.query);
  const hiddenCategories = useGameLocationsStore((s) => s.hiddenCategories);
  const factionIds = useGameLocationsStore((s) => s.factionIds);
  const statuses = useGameLocationsStore((s) => s.statuses);
  const tags = useGameLocationsStore((s) => s.tags);
  const dimmedMode = useGameLocationsStore((s) => s.dimmedMode);
  const keptId = useGameLocationsStore(hiddenSelectionId);
  const annotations = useAnnotationsStore((s) => s.annotations);
  const nomenclature = useSettingsStore((s) => s.nomenclature);
  const { locale, t } = useI18n();

  useEffect(() => {
    refreshLabelMetrics();
  }, [nomenclature, locale]);

  const { ids, order } = useMemo(() => {
    const filters = { query, hiddenCategories, factionIds, statuses, tags, dimmedMode };
    if (!hasActiveLocationFilters(filters)) {
      return { ids: DRAWN_LOCATION_IDS, order: READING_LOCATION_IDS };
    }
    const normalizedQuery = normalizeText(query);
    const naming = { mode: nomenclature, locale };
    const shown = new Set<string>();
    for (const id of DRAWN_LOCATION_IDS) {
      const location = getGameLocation(id);
      if (
        location !== undefined &&
        (id === keptId ||
          matchesLocationFilters(
            location,
            filters,
            normalizedQuery,
            naming,
            Object.hasOwn(annotations, id) ? annotations[id] : undefined,
          ))
      ) {
        shown.add(id);
      }
    }
    return {
      ids: DRAWN_LOCATION_IDS.filter((id) => shown.has(id)),
      order: READING_LOCATION_IDS.filter((id) => shown.has(id)),
    };
  }, [
    query,
    hiddenCategories,
    factionIds,
    statuses,
    tags,
    dimmedMode,
    annotations,
    keptId,
    nomenclature,
    locale,
  ]);

  const source = useMemo<RovingSource>(
    () => ({
      get: () => ({ order, openedId: useGameLocationsStore.getState().selectedId }),
      subscribe: (listener) => useGameLocationsStore.subscribe(listener),
    }),
    [order],
  );
  useRovingSync(rovingStore, source);

  return (
    <div
      data-layer="game-locations"
      role="group"
      aria-label={t('map.layer.gameLocations')}
      className="absolute inset-0"
    >
      {ids.map((id) => (
        <LocationItem key={id} id={id} />
      ))}
    </div>
  );
};

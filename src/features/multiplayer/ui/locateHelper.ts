import { getGameLocation, hasGameLocation } from '@/data/game/loadLocations';
import { displayLocationName, type LocationNaming } from '@/features/game-locations/model/filterLocations';
import type { UserMarker } from '@/features/markers/model/marker';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { refuseWhileDrafting } from '@/features/markers/ui/draftGuard';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import type { LocationAnnotation } from '@/features/user-annotations/model/annotations';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import type { NormalizedPoint } from '@/map/coords';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import type { PlayerLocationRef, ServerPlayer } from '../model/multiplayer';
import { useMultiplayerStore, type PlayerRecord } from '../state/multiplayerStore';

export const NEW_ENTITY_ID = '__new__';

const LOCATE_MIN_SCALE = 1;

type MarkerRecord = Record<string, UserMarker>;
type AnnotationRecord = Record<string, LocationAnnotation>;

export type FactionTargets = {
  playerIds: string[];
  markerIds: string[];
  locationIds: string[];
};

function own<T>(record: Readonly<Record<string, T>>, id: string): T | undefined {
  return Object.hasOwn(record, id) ? record[id] : undefined;
}

export function currentNaming(): LocationNaming {
  const { nomenclature, locale } = useSettingsStore.getState();
  return { mode: nomenclature, locale };
}

export function refPosition(ref: PlayerLocationRef): NormalizedPoint | null {
  if (!ref) return null;
  if (ref.kind === 'marker') return own(useMarkersStore.getState().markers, ref.id)?.position ?? null;
  return getGameLocation(ref.id)?.position ?? null;
}

export function refLabel(
  ref: PlayerLocationRef,
  naming: LocationNaming,
  markers: MarkerRecord = useMarkersStore.getState().markers,
): string | null {
  if (!ref) return null;
  if (ref.kind === 'marker') return own(markers, ref.id)?.name ?? null;
  const location = getGameLocation(ref.id);
  return location ? displayLocationName(location, naming) : null;
}

export function collectFactionTargets(
  factionId: string,
  players: PlayerRecord,
  markers: MarkerRecord,
  annotations: AnnotationRecord,
): FactionTargets {
  const members = Object.values(players).filter((p) => p.factionId === factionId);
  const memberIds = new Set(members.map((p) => p.id));
  const markerIds = new Set<string>();
  const locationIds = new Set<string>();

  for (const [id, marker] of Object.entries(markers)) {
    const owned = marker.ownerPlayerId !== undefined && memberIds.has(marker.ownerPlayerId);
    if (marker.factionId === factionId || owned) markerIds.add(id);
  }
  for (const annotation of Object.values(annotations)) {
    const owned = annotation.ownerPlayerId !== undefined && memberIds.has(annotation.ownerPlayerId);
    if ((annotation.factionId === factionId || owned) && hasGameLocation(annotation.locationId)) {
      locationIds.add(annotation.locationId);
    }
  }
  for (const member of members) {
    const ref = member.locationRef;
    if (!ref) continue;
    if (ref.kind === 'marker' && Object.hasOwn(markers, ref.id)) markerIds.add(ref.id);
    if (ref.kind === 'location' && hasGameLocation(ref.id)) locationIds.add(ref.id);
  }
  return {
    playerIds: members.map((p) => p.id),
    markerIds: [...markerIds],
    locationIds: [...locationIds],
  };
}

export function currentFactionTargets(factionId: string): FactionTargets {
  return collectFactionTargets(
    factionId,
    useMultiplayerStore.getState().players,
    useMarkersStore.getState().markers,
    useAnnotationsStore.getState().annotations,
  );
}

function currentScale(): number {
  return viewportBridge.getTargetScale() ?? viewportBridge.get()?.scale ?? LOCATE_MIN_SCALE;
}

function centerOnPoint(position: NormalizedPoint, zoomIn: boolean): void {
  const scale = zoomIn ? Math.max(currentScale(), LOCATE_MIN_SCALE) : undefined;
  viewportBridge.centerOn(position, scale, { right: SHEET_WIDTH_PX });
}

export function locateRef(ref: PlayerLocationRef): boolean {
  const position = refPosition(ref);
  if (!position) return false;
  centerOnPoint(position, true);
  return true;
}

export function locatePlayer(player: ServerPlayer): boolean {
  return locateRef(player.locationRef);
}

export function locateAndHighlightFaction(factionId: string): boolean {
  const targets = currentFactionTargets(factionId);
  useMultiplayerStore
    .getState()
    .highlightFaction(factionId, targets.markerIds, targets.locationIds);
  const markers = useMarkersStore.getState().markers;
  const points: NormalizedPoint[] = [
    ...targets.markerIds.flatMap((id) => own(markers, id)?.position ?? []),
    ...targets.locationIds.flatMap((id) => getGameLocation(id)?.position ?? []),
  ];
  const first = points[0];
  if (!first) return false;
  if (points.length === 1) {
    centerOnPoint(first, true);
    return true;
  }
  const sum = points.reduce((acc, p) => ({ u: acc.u + p.u, v: acc.v + p.v }), { u: 0, v: 0 });
  centerOnPoint({ u: sum.u / points.length, v: sum.v / points.length }, false);
  return true;
}

export function openPlayer(id: string): boolean {
  if (refuseWhileDrafting()) return false;
  const store = useMultiplayerStore.getState();
  store.selectFaction(null);
  if (id === NEW_ENTITY_ID) useMultiplayerStore.setState({ selectedPlayerId: NEW_ENTITY_ID });
  else store.selectPlayer(id);
  if (id !== NEW_ENTITY_ID) store.highlightPlayer(id);
  return true;
}

export function openFaction(id: string): boolean {
  if (refuseWhileDrafting()) return false;
  const store = useMultiplayerStore.getState();
  store.selectPlayer(null);
  if (id === NEW_ENTITY_ID) useMultiplayerStore.setState({ selectedFactionId: NEW_ENTITY_ID });
  else store.selectFaction(id);
  return true;
}

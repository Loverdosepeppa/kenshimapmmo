import {
  fromGameFactionKey,
  getGameFaction,
  getGameLocationsByFaction,
  toGameFactionKey,
} from '@/data/game/gameFactions';
import { getGameLocation, hasGameLocation } from '@/data/game/loadLocations';
import {
  displayLocationName,
  type LocationNaming,
} from '@/features/game-locations/model/filterLocations';
import type { UserMarker } from '@/features/markers/model/marker';
import { useMarkersStore } from '@/features/markers/state/markersStore';
import { refuseWhileDrafting } from '@/features/markers/ui/draftGuard';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import type { LocationAnnotation } from '@/features/user-annotations/model/annotations';
import { useAnnotationsStore } from '@/features/user-annotations/state/annotationsStore';
import { SHEET_WIDTH_PX } from '@/lib/sheetLayout';
import type { NormalizedPoint } from '@/map/coords';
import { viewportBridge } from '@/map/viewport/viewportBridge';
import { resolveOutgoingRelations } from '../model/diplomacy';
import {
  dedupeLocationRefs,
  type PlayerLocationRef,
  type ServerPlayer,
} from '../model/multiplayer';
import {
  useMultiplayerStore,
  type DiplomaticHighlightTargets,
  type PlayerRecord,
} from '../state/multiplayerStore';

export const NEW_ENTITY_ID = '__new__';

const LOCATE_MIN_SCALE = 1;

type MarkerRecord = Record<string, UserMarker>;
type AnnotationRecord = Record<string, LocationAnnotation>;

export type FactionTargets = {
  playerIds: string[];
  markerIds: string[];
  locationIds: string[];
  chain: PlayerLocationRef[];
};

type TargetSource = {
  players: PlayerRecord;
  markers: MarkerRecord;
  annotations: AnnotationRecord;
};

function own<T>(record: Readonly<Record<string, T>>, id: string): T | undefined {
  return Object.hasOwn(record, id) ? record[id] : undefined;
}

export function currentNaming(): LocationNaming {
  const { nomenclature, locale } = useSettingsStore.getState();
  return { mode: nomenclature, locale };
}

export function refPosition(ref: PlayerLocationRef): NormalizedPoint | null {
  if (ref.kind === 'marker')
    return own(useMarkersStore.getState().markers, ref.id)?.position ?? null;
  return getGameLocation(ref.id)?.position ?? null;
}

export function refLabel(
  ref: PlayerLocationRef,
  naming: LocationNaming,
  markers: MarkerRecord = useMarkersStore.getState().markers,
): string | null {
  if (ref.kind === 'marker') return own(markers, ref.id)?.name ?? null;
  const location = getGameLocation(ref.id);
  return location ? displayLocationName(location, naming) : null;
}

export function orderChainNearestNeighbor(refs: readonly PlayerLocationRef[]): PlayerLocationRef[] {
  const remaining = dedupeLocationRefs(refs).flatMap((ref) => {
    const position = refPosition(ref);
    return position ? [{ ref, position }] : [];
  });
  const ordered: PlayerLocationRef[] = [];
  let current = remaining.reduce<(typeof remaining)[number] | undefined>(
    (best, item) => (best === undefined || item.position.u < best.position.u ? item : best),
    undefined,
  );
  while (current) {
    const from = current.position;
    ordered.push(current.ref);
    remaining.splice(remaining.indexOf(current), 1);
    let nearest: (typeof remaining)[number] | undefined;
    let nearestDistance = Infinity;
    for (const item of remaining) {
      const distance = (item.position.u - from.u) ** 2 + (item.position.v - from.v) ** 2;
      if (distance < nearestDistance) {
        nearest = item;
        nearestDistance = distance;
      }
    }
    current = nearest;
  }
  return ordered;
}

function currentSource(): TargetSource {
  return {
    players: useMultiplayerStore.getState().players,
    markers: useMarkersStore.getState().markers,
    annotations: useAnnotationsStore.getState().annotations,
  };
}

export function collectFactionTargets(
  factionId: string,
  source: TargetSource = currentSource(),
): FactionTargets {
  const { players, markers, annotations } = source;
  const members = Object.values(players).filter((p) => p.factionId === factionId);
  const memberIds = new Set(members.map((p) => p.id));
  const markerIds = new Set<string>();
  const locationIds = new Set<string>();

  for (const [id, marker] of Object.entries(markers)) {
    const owned = marker.ownerPlayerIds?.some((playerId) => memberIds.has(playerId)) ?? false;
    if (marker.factionIds?.includes(factionId) || owned) markerIds.add(id);
  }
  for (const annotation of Object.values(annotations)) {
    const owned = annotation.ownerPlayerIds?.some((playerId) => memberIds.has(playerId)) ?? false;
    if (
      (annotation.factionIds?.includes(factionId) || owned) &&
      hasGameLocation(annotation.locationId)
    ) {
      locationIds.add(annotation.locationId);
    }
  }
  for (const member of members) {
    for (const ref of member.locationRefs) {
      if (ref.kind === 'marker' && Object.hasOwn(markers, ref.id)) markerIds.add(ref.id);
      if (ref.kind === 'location' && hasGameLocation(ref.id)) locationIds.add(ref.id);
    }
  }
  const chain = orderChainNearestNeighbor([
    ...[...markerIds].map((id): PlayerLocationRef => ({ kind: 'marker', id })),
    ...[...locationIds].map((id): PlayerLocationRef => ({ kind: 'location', id })),
  ]);
  return {
    playerIds: members.map((p) => p.id),
    markerIds: [...markerIds],
    locationIds: [...locationIds],
    chain,
  };
}

function currentScale(): number {
  return viewportBridge.getTargetScale() ?? viewportBridge.get()?.scale ?? LOCATE_MIN_SCALE;
}

function centerOnPoint(position: NormalizedPoint, zoomIn: boolean): void {
  const scale = zoomIn ? Math.max(currentScale(), LOCATE_MIN_SCALE) : undefined;
  viewportBridge.centerOn(position, scale, { right: SHEET_WIDTH_PX });
}

function centerOnPoints(points: readonly NormalizedPoint[]): boolean {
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

function positionsOf(
  markerIds: readonly string[],
  locationIds: readonly string[],
): NormalizedPoint[] {
  const markers = useMarkersStore.getState().markers;
  return [
    ...markerIds.flatMap((id) => own(markers, id)?.position ?? []),
    ...locationIds.flatMap((id) => getGameLocation(id)?.position ?? []),
  ];
}

export function locateRef(ref: PlayerLocationRef): boolean {
  const position = refPosition(ref);
  if (!position) return false;
  centerOnPoint(position, true);
  return true;
}

export function locateRefs(refs: readonly PlayerLocationRef[]): boolean {
  return centerOnPoints(refs.flatMap((ref) => refPosition(ref) ?? []));
}

export function locatePlayer(player: ServerPlayer): boolean {
  const { markers } = useMarkersStore.getState();
  const { annotations } = useAnnotationsStore.getState();
  const ownedMarkerIds = Object.values(markers)
    .filter((marker) => marker.ownerPlayerIds?.includes(player.id))
    .map((marker) => marker.id);
  const ownedLocationIds = Object.values(annotations)
    .filter((a) => a.ownerPlayerIds?.includes(player.id) && hasGameLocation(a.locationId))
    .map((a) => a.locationId);

  const store = useMultiplayerStore.getState();
  store.highlightPlayer(player.id, ownedMarkerIds, ownedLocationIds);
  const highlight = useMultiplayerStore.getState().mapHighlight;
  if (highlight.kind === 'player' && highlight.playerId === player.id) {
    useMultiplayerStore.setState({
      mapHighlight: { ...highlight, chain: orderChainNearestNeighbor(player.locationRefs) },
    });
  }

  const refMarkerIds = player.locationRefs.filter((r) => r.kind === 'marker').map((r) => r.id);
  const refLocationIds = player.locationRefs.filter((r) => r.kind === 'location').map((r) => r.id);
  return centerOnPoints(
    positionsOf(
      [...new Set([...refMarkerIds, ...ownedMarkerIds])],
      [...new Set([...refLocationIds, ...ownedLocationIds])],
    ),
  );
}

export function collectDiplomaticHighlightTargets(
  fromFactionId: string,
  ownMarkerIds: ReadonlySet<string>,
  ownLocationIds: ReadonlySet<string>,
  source: TargetSource = currentSource(),
): DiplomaticHighlightTargets {
  const { diplomacyRelations, factions } = useMultiplayerStore.getState();
  const relations = resolveOutgoingRelations(fromFactionId, diplomacyRelations);
  const warMarkerIds = new Set<string>();
  const warLocationIds = new Set<string>();
  const allyMarkerIds = new Set<string>();
  const allyLocationIds = new Set<string>();
  const peaceMarkerIds = new Set<string>();
  const peaceLocationIds = new Set<string>();

  const buckets = {
    war: { markers: warMarkerIds, locations: warLocationIds },
    ally: { markers: allyMarkerIds, locations: allyLocationIds },
    peace: { markers: peaceMarkerIds, locations: peaceLocationIds },
  } as const;

  for (const relation of relations) {
    if (relation.stance === 'neutral') continue;
    const bucket = buckets[relation.stance];
    const gameStringId = fromGameFactionKey(relation.toFactionId);
    if (gameStringId !== null) {
      for (const locId of getGameLocationsByFaction(gameStringId)) {
        if (!ownLocationIds.has(locId)) bucket.locations.add(locId);
      }
    } else if (Object.hasOwn(factions, relation.toFactionId)) {
      const target = collectFactionTargets(relation.toFactionId, source);
      for (const markerId of target.markerIds) {
        if (!ownMarkerIds.has(markerId)) bucket.markers.add(markerId);
      }
      for (const locId of target.locationIds) {
        if (!ownLocationIds.has(locId)) bucket.locations.add(locId);
      }
    }
  }

  for (const id of warMarkerIds) {
    allyMarkerIds.delete(id);
    peaceMarkerIds.delete(id);
  }
  for (const id of warLocationIds) {
    allyLocationIds.delete(id);
    peaceLocationIds.delete(id);
  }
  for (const id of allyMarkerIds) peaceMarkerIds.delete(id);
  for (const id of allyLocationIds) peaceLocationIds.delete(id);

  return {
    warMarkerIds,
    warLocationIds,
    allyMarkerIds,
    allyLocationIds,
    peaceMarkerIds,
    peaceLocationIds,
  };
}

type LocateOptions = { center?: boolean };

export function locateAndHighlightFaction(
  factionId: string,
  { center = true }: LocateOptions = {},
): boolean {
  const source = currentSource();
  const { markerIds, locationIds, chain } = collectFactionTargets(factionId, source);
  const diplomacy = collectDiplomaticHighlightTargets(
    factionId,
    new Set(markerIds),
    new Set(locationIds),
    source,
  );
  useMultiplayerStore
    .getState()
    .highlightFaction(factionId, markerIds, locationIds, chain, diplomacy);
  return center ? centerOnPoints(positionsOf(markerIds, locationIds)) : true;
}

export function locateAndHighlightGameFaction(
  stringId: string,
  { center = true }: LocateOptions = {},
): boolean {
  const faction = getGameFaction(stringId);
  if (!faction) return false;
  const locationIds = [...getGameLocationsByFaction(stringId)];
  const diplomacy = collectDiplomaticHighlightTargets(
    toGameFactionKey(stringId),
    new Set(),
    new Set(locationIds),
  );
  useMultiplayerStore
    .getState()
    .highlightGameFaction(stringId, faction.color, locationIds, [], diplomacy);
  return center ? centerOnPoints(positionsOf([], locationIds)) : true;
}

export function openPlayer(id: string): boolean {
  if (refuseWhileDrafting()) return false;
  const store = useMultiplayerStore.getState();
  store.selectFaction(null);
  store.selectGameFaction(null);
  if (id === NEW_ENTITY_ID) useMultiplayerStore.setState({ selectedPlayerId: NEW_ENTITY_ID });
  else store.selectPlayer(id);
  if (id !== NEW_ENTITY_ID) store.highlightPlayer(id);
  return true;
}

export function openFaction(id: string): boolean {
  if (refuseWhileDrafting()) return false;
  const store = useMultiplayerStore.getState();
  store.selectPlayer(null);
  store.selectGameFaction(null);
  if (id === NEW_ENTITY_ID) useMultiplayerStore.setState({ selectedFactionId: NEW_ENTITY_ID });
  else store.selectFaction(id);
  return true;
}

export function openGameFaction(stringId: string): boolean {
  if (refuseWhileDrafting()) return false;
  const store = useMultiplayerStore.getState();
  store.selectPlayer(null);
  store.selectFaction(null);
  store.selectGameFaction(stringId);
  return true;
}

import { BaseMapLayer } from '@/layers/base-map/BaseMapLayer';
import { ConnectionLinesLayer } from '@/layers/connection-lines/ConnectionLinesLayer';
import { GameLocationsLayer } from '@/layers/game-locations/GameLocationsLayer';
import type { LayerDefinition } from '@/layers/types';
import { UserMarkersLayer } from '@/layers/user-markers/UserMarkersLayer';
import { AnchorsDebugLayer } from '@/map/debug/AnchorsDebugLayer';

const definitions: LayerDefinition[] = [
  {
    id: 'base-map',
    label: 'Fond de carte',
    kind: 'raster',
    origin: 'game',
    defaultVisible: true,
    zIndex: 0,
    exclusiveGroup: 'base',
    Renderer: BaseMapLayer,
  },
  {
    id: 'game-locations',
    label: 'Lieux du jeu',
    kind: 'points',
    origin: 'game',
    defaultVisible: true,
    zIndex: 10,
    Renderer: GameLocationsLayer,
  },
  {
    id: 'connection-lines',
    label: 'Liaisons en pointillés',
    kind: 'polylines',
    origin: 'user',
    defaultVisible: true,
    zIndex: 15,
    Renderer: ConnectionLinesLayer,
  },
  {
    id: 'user-markers',
    label: 'Mes marqueurs',
    kind: 'points',
    origin: 'user',
    defaultVisible: true,
    zIndex: 20,
    Renderer: UserMarkersLayer,
  },
];

// Repères de contrôle : outil de développement, absent du build de production.
const debugDefinitions: LayerDefinition[] = import.meta.env.DEV
  ? [
      {
        id: 'anchors-debug',
        label: 'Repères de contrôle',
        kind: 'points',
        origin: 'user',
        defaultVisible: false,
        zIndex: 90,
        Renderer: AnchorsDebugLayer,
      },
    ]
  : [];

export const layers: readonly LayerDefinition[] = [...definitions, ...debugDefinitions].sort(
  (a, b) => a.zIndex - b.zIndex,
);

export function resolveVisibleLayers(
  list: readonly LayerDefinition[],
  visibility: Partial<Record<string, boolean>> = {},
): LayerDefinition[] {
  const takenGroups = new Set<string>();
  return list.filter((layer) => {
    if (!(visibility[layer.id] ?? layer.defaultVisible)) return false;
    if (layer.exclusiveGroup) {
      if (takenGroups.has(layer.exclusiveGroup)) return false;
      takenGroups.add(layer.exclusiveGroup);
    }
    return true;
  });
}

export function visibleLayers(visibility?: Partial<Record<string, boolean>>): LayerDefinition[] {
  return resolveVisibleLayers(layers, visibility);
}

export function layerVisibilityFromSearch(search: string): Partial<Record<string, boolean>> {
  if (!import.meta.env.DEV) return {};
  return new URLSearchParams(search).get('debug') === 'anchors' ? { 'anchors-debug': true } : {};
}

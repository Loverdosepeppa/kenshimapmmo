import { useEffect, useState } from 'react';
import { useSettingsStore } from '@/features/settings/state/settingsStore';
import {
  browserImageLoader,
  loadMapImage,
  type ImageLoader,
  type LoadedMapImage,
} from '@/map/mapImage';

export type MapImageState =
  | { status: 'loading' }
  | { status: 'ready'; image: LoadedMapImage }
  | { status: 'error'; message: string };

type CacheEntry = { settled: MapImageState | null; done: Promise<MapImageState> };

const LOADING: MapImageState = { status: 'loading' };
let cache = new WeakMap<ImageLoader, Map<string, CacheEntry>>();

function entryFor(loader: ImageLoader, mapId: string): CacheEntry {
  let byMap = cache.get(loader);
  if (!byMap) {
    byMap = new Map();
    cache.set(loader, byMap);
  }
  const existing = byMap.get(mapId);
  if (existing) return existing;

  const entry: CacheEntry = { settled: null, done: Promise.resolve(LOADING) };
  entry.done = loadMapImage(mapId, loader).then(
    (image): MapImageState => (entry.settled = { status: 'ready', image }),
    (error: unknown): MapImageState =>
      (entry.settled = {
        status: 'error',
        message: error instanceof Error ? error.message : 'No map image available',
      }),
  );
  byMap.set(mapId, entry);
  return entry;
}

export function resetMapImageCache(): void {
  cache = new WeakMap();
}

export function useMapImage(loader: ImageLoader = browserImageLoader): MapImageState {
  const mapId = useSettingsStore((s) => s.mapId);
  const entry = entryFor(loader, mapId);
  const [held, setHeld] = useState<MapImageState>(() => entry.settled ?? LOADING);

  useEffect(() => {
    if (entry.settled) return;
    let active = true;
    void entry.done.then((settled) => {
      if (active) setHeld(settled);
    });
    return () => {
      active = false;
    };
  }, [entry]);

  return entry.settled ?? held;
}

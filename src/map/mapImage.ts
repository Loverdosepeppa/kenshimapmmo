import type { Size } from '@/map/coords';
import { DEFAULT_MAP_ID, getMapById, resolvePublicAssetUrl } from '@/map/mapCatalog';

export const PLACEHOLDER_IMAGE_URL = resolvePublicAssetUrl('map/placeholder.svg');

export type LoadedMapImage = {
  mapId: string;
  mapName: string;
  url: string;
  size: Size;
  isPlaceholder: boolean;
  usedFallback: boolean;
};

export type ImageLoader = (url: string) => Promise<Size>;

export const browserImageLoader: ImageLoader = async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return { width: image.naturalWidth, height: image.naturalHeight };
};

function hasUsableSize(size: Size): boolean {
  return (
    Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0
  );
}

async function tryLoad(loader: ImageLoader, url: string): Promise<Size | null> {
  try {
    const size = await loader(url);
    return hasUsableSize(size) ? size : null;
  } catch {
    return null;
  }
}

export async function loadMapImage(
  mapId: string = DEFAULT_MAP_ID,
  loader: ImageLoader = browserImageLoader,
): Promise<LoadedMapImage> {
  const entry = getMapById(mapId);
  const url = resolvePublicAssetUrl(entry.image);
  const mapSize = await tryLoad(loader, url);
  if (mapSize) {
    return {
      mapId: entry.id,
      mapName: entry.defaultName,
      url,
      size: mapSize,
      isPlaceholder: false,
      usedFallback: false,
    };
  }

  if (entry.id !== DEFAULT_MAP_ID) {
    const fallbackEntry = getMapById(DEFAULT_MAP_ID);
    const fallbackUrl = resolvePublicAssetUrl(fallbackEntry.image);
    const fallbackSize = await tryLoad(loader, fallbackUrl);
    if (fallbackSize) {
      return {
        mapId: fallbackEntry.id,
        mapName: fallbackEntry.defaultName,
        url: fallbackUrl,
        size: fallbackSize,
        isPlaceholder: false,
        usedFallback: true,
      };
    }
  }

  const placeholderUrl = resolvePublicAssetUrl('map/placeholder.svg');
  const placeholderSize = await tryLoad(loader, placeholderUrl);
  if (placeholderSize) {
    return {
      mapId: entry.id,
      mapName: entry.defaultName,
      url: placeholderUrl,
      size: placeholderSize,
      isPlaceholder: true,
      usedFallback: true,
    };
  }
  throw new Error('No map image available');
}

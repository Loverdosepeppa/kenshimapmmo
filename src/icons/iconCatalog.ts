import rawCatalog from '../../public/assets/icons/catalog.json';
import { resolvePublicAssetUrl } from '@/map/mapCatalog';

export interface IconPackEntry {
  readonly id: string;
  readonly order: number;
  readonly name: string;
  readonly kind: 'lucide' | 'image';
  readonly author: string;
  readonly basePath: string | null;
  readonly locations: Readonly<Record<string, string>>;
  readonly markers: Readonly<Record<string, string>>;
}

export const ICON_PACK_CATALOG: readonly IconPackEntry[] = [
  ...(rawCatalog as IconPackEntry[]),
].sort((a, b) => a.order - b.order);

export const DEFAULT_ICON_PACK_ID =
  ICON_PACK_CATALOG.find((p) => p.id === 'icons-1')?.id ?? ICON_PACK_CATALOG[0]?.id ?? 'icons-0';

const PACK_BY_ID = new Map<string, IconPackEntry>(ICON_PACK_CATALOG.map((p) => [p.id, p]));

export function getIconPackById(id: string): IconPackEntry {
  return PACK_BY_ID.get(id) ?? ICON_PACK_CATALOG[0]!;
}

export function isKnownIconPackId(id: string): boolean {
  return PACK_BY_ID.has(id);
}

export function resolveLocationIconUrl(
  packId: string,
  category: string,
  sourceType?: string,
): string | null {
  const pack = getIconPackById(packId);
  if (pack.kind !== 'image' || !pack.basePath) return null;
  const file =
    sourceType === 'TOWN_NEST_MARKER' && pack.locations.nest
      ? pack.locations.nest
      : pack.locations[category];
  if (!file) return null;
  return resolvePublicAssetUrl(`${pack.basePath}/${file}`);
}

export function resolveMarkerIconUrl(packId: string, iconId: string): string | null {
  const pack = getIconPackById(packId);
  if (pack.kind !== 'image' || !pack.basePath) return null;
  const file = pack.markers[iconId];
  if (!file) return null;
  return resolvePublicAssetUrl(`${pack.basePath}/${file}`);
}

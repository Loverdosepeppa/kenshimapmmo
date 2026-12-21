import rawCatalog from '../../public/assets/maps/catalog.json';

export interface MapCatalogEntry {
  readonly id: string;
  readonly order: number;
  readonly defaultName: string;
  readonly author: string;
  readonly workshopId: string | null;
  readonly sourceDimensions: { readonly width: number; readonly height: number };
  readonly image: string;
  readonly preview: string;
  readonly dimensions: { readonly width: number; readonly height: number };
  readonly alignment: {
    readonly offsetX: number;
    readonly offsetY: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly verified: boolean;
  };
}

export const MAP_CATALOG: readonly MapCatalogEntry[] = [...(rawCatalog as MapCatalogEntry[])].sort(
  (a, b) => a.order - b.order,
);

export const DEFAULT_MAP_ID = MAP_CATALOG[0]?.id ?? 'map-0';

const MAP_BY_ID = new Map<string, MapCatalogEntry>(MAP_CATALOG.map((m) => [m.id, m]));

export function getMapById(id: string): MapCatalogEntry {
  return MAP_BY_ID.get(id) ?? MAP_CATALOG[0]!;
}

export function isKnownMapId(id: string): boolean {
  return MAP_BY_ID.has(id);
}

export function resolvePublicAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleaned = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}${cleaned}`;
}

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
  ICON_PACK_CATALOG.find((p) => p.id === 'icons-s1-0')?.id ?? ICON_PACK_CATALOG[0]!.id;

export const CATEGORY_ICON_SLOTS = [
  'town',
  'village',
  'outpost',
  'ruins',
  'ancient',
  'camp',
  'military',
  'trade',
  'other',
  'nest',
] as const;
export type CategoryIconSlot = (typeof CATEGORY_ICON_SLOTS)[number];

export const ACTIVE_PACK_ID = '__active__';

export type CategoryIconOverride = { packId: string; key: CategoryIconSlot; color?: string };
export type CategoryIconOverrides = Partial<Record<CategoryIconSlot, CategoryIconOverride>>;

export type CustomIconPack = {
  id: string;
  name: string;
  basePackId: string;
  slots: Partial<Record<CategoryIconSlot, CategoryIconOverride>>;
};

export type ResolvedLocationIcon =
  | { kind: 'image'; url: string; color?: string }
  | { kind: 'lucide'; slot: CategoryIconSlot; color?: string };

const PACK_BY_ID = new Map<string, IconPackEntry>(ICON_PACK_CATALOG.map((p) => [p.id, p]));

export function getIconPackById(id: string): IconPackEntry {
  return PACK_BY_ID.get(id) ?? ICON_PACK_CATALOG[0]!;
}

export function isBuiltinIconPackId(id: string): boolean {
  return PACK_BY_ID.has(id);
}

export type IconPackListEntry = {
  id: string;
  name: string;
  author: string | null;
  isCustom: boolean;
};

export function allIconPacks(customPacks: readonly CustomIconPack[] = []): IconPackListEntry[] {
  return [
    ...ICON_PACK_CATALOG.map((pack) => ({
      id: pack.id,
      name: pack.name,
      author: pack.author,
      isCustom: false,
    })),
    ...customPacks.map((pack) => ({ id: pack.id, name: pack.name, author: null, isCustom: true })),
  ];
}

export function isKnownIconPackId(
  id: string,
  customPacks: readonly CustomIconPack[] = [],
): boolean {
  return PACK_BY_ID.has(id) || customPacks.some((pack) => pack.id === id);
}

export function resolveCategorySlot(category: string, sourceType?: string): CategoryIconSlot {
  return sourceType === 'TOWN_NEST_MARKER' ? 'nest' : (category as CategoryIconSlot);
}

function resolveInPack(
  packId: string,
  key: CategoryIconSlot,
  category: string,
): { kind: 'image'; url: string } | { kind: 'lucide'; slot: CategoryIconSlot } {
  const pack = getIconPackById(packId);
  if (pack.kind !== 'image' || !pack.basePath) return { kind: 'lucide', slot: key };
  const file = pack.locations[key] ?? (key === 'nest' ? pack.locations[category] : undefined);
  if (!file) return { kind: 'lucide', slot: key };
  return { kind: 'image', url: resolvePublicAssetUrl(`${pack.basePath}/${file}`) };
}

export function resolveLocationIcon(
  packId: string,
  category: string,
  sourceType?: string,
  overrides?: CategoryIconOverrides,
  customPacks?: readonly CustomIconPack[],
): ResolvedLocationIcon {
  const slot = resolveCategorySlot(category, sourceType);
  let basePackId = packId;
  let key = slot;
  let color: string | undefined;

  const custom = customPacks?.find((pack) => pack.id === packId);
  if (custom) {
    const entry = custom.slots[slot];
    basePackId = entry?.packId ?? custom.basePackId;
    key = entry?.key ?? slot;
    color = entry?.color;
  }

  const override = overrides?.[slot];
  if (override) {
    if (override.packId !== ACTIVE_PACK_ID) {
      basePackId = override.packId;
      key = override.key;
    }
    color = override.color ?? color;
  }

  const resolved = resolveInPack(basePackId, key, category);
  return color === undefined ? resolved : { ...resolved, color };
}

export function resolveLocationIconUrl(
  packId: string,
  category: string,
  sourceType?: string,
  overrides?: CategoryIconOverrides,
  customPacks?: readonly CustomIconPack[],
): string | null {
  const icon = resolveLocationIcon(packId, category, sourceType, overrides, customPacks);
  return icon.kind === 'image' ? icon.url : null;
}

export function resolveMarkerIconUrl(packId: string, iconId: string): string | null {
  const pack = getIconPackById(packId);
  if (pack.kind !== 'image' || !pack.basePath) return null;
  const file = pack.markers[iconId];
  if (!file) return null;
  return resolvePublicAssetUrl(`${pack.basePath}/${file}`);
}

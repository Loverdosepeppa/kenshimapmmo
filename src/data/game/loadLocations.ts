import { isNormalizedPoint, worldToNormalized, type NormalizedPoint } from '@/map/coords';
import rawLocations from './locations.json';
import { gameLocationSchema, gameLocationsFileSchema, type GameLocation } from './schema';

export type LoadedGameLocation = Readonly<GameLocation & { position: NormalizedPoint }>;

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null && !Object.isFrozen(child)) deepFreeze(child);
  }
  return Object.freeze(value);
}

export function loadGameLocations(raw: unknown): {
  locations: readonly LoadedGameLocation[];
  rejected: number;
} {
  const file = gameLocationsFileSchema.parse(raw);
  const seen = new Set<string>();
  const locations: LoadedGameLocation[] = [];
  let rejected = 0;

  for (const entry of file.locations) {
    const parsed = gameLocationSchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data.id)) {
      rejected += 1;
      continue;
    }
    const position = worldToNormalized(parsed.data.world);
    if (!isNormalizedPoint(position)) {
      rejected += 1;
      continue;
    }
    seen.add(parsed.data.id);
    locations.push(deepFreeze({ ...parsed.data, position }));
  }
  return { locations: Object.freeze(locations), rejected };
}

const loaded = loadGameLocations(rawLocations);

if (import.meta.env.DEV && loaded.rejected > 0) {
  console.warn(`Lieux du jeu : ${loaded.rejected} entrée(s) invalide(s) ignorée(s).`);
}

export const GAME_LOCATIONS: readonly LoadedGameLocation[] = loaded.locations;

const LOCATION_BY_ID = new Map<string, LoadedGameLocation>(
  GAME_LOCATIONS.map((location) => [location.id, location]),
);

export function getGameLocation(id: string): LoadedGameLocation | undefined {
  return LOCATION_BY_ID.get(id);
}

export function hasGameLocation(id: string): boolean {
  return LOCATION_BY_ID.has(id);
}

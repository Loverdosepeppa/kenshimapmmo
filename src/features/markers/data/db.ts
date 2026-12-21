import Dexie, { type Table } from 'dexie';
import type {
  LocalBackup,
  ServerFaction,
  ServerPlayer,
} from '@/features/multiplayer/model/multiplayer';
import type { UserMarker } from '../model/marker';

export const USER_DB_NAME = 'kenshi-map-user';

export type CustomFilterRow = { id: string; name: string };
export type CustomStatusRow = { id: string; name: string };
export type LocationAnnotationRow = {
  locationId: string;
  status: string;
  tags: string[];
  dimmed: boolean;
  ownerPlayerIds?: string[];
  factionIds?: string[];
  ownerPlayerId?: string;
  factionId?: string;
  updatedAt: string;
};

export class UserMarkersDb extends Dexie {
  markers!: Table<UserMarker, string>;
  customFilters!: Table<CustomFilterRow, string>;
  customStatuses!: Table<CustomStatusRow, string>;
  locationAnnotations!: Table<LocationAnnotationRow, string>;
  players!: Table<ServerPlayer, string>;
  factions!: Table<ServerFaction, string>;
  backups!: Table<LocalBackup, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ markers: 'id, updatedAt' });
    this.version(2)
      .stores({ markers: 'id, updatedAt', customFilters: 'id, name' })
      .upgrade((tx) =>
        tx
          .table('markers')
          .toCollection()
          .modify((marker: Partial<UserMarker>) => {
            marker.icon ??= 'none';
            marker.iconColor ??= '#f5f5f5';
            marker.tags ??= [];
          }),
      );
    this.version(3).stores({
      markers: 'id, updatedAt',
      customFilters: 'id, name',
      customStatuses: 'id, name',
      locationAnnotations: 'locationId, updatedAt',
    });
    this.version(4).stores({
      markers: 'id, updatedAt',
      customFilters: 'id, name',
      customStatuses: 'id, name',
      locationAnnotations: 'locationId, updatedAt',
      players: 'id, updatedAt',
      factions: 'id, updatedAt',
      backups: 'id, createdAt',
    });
  }
}

export function openUserMarkersDb(name: string = USER_DB_NAME): UserMarkersDb {
  return new UserMarkersDb(name);
}

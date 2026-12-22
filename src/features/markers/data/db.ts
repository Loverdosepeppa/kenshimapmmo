import Dexie, { type Table } from 'dexie';
import type {
  CustomRace,
  DiplomacyRelation,
  LocalBackup,
  ServerFaction,
  ServerPlayer,
} from '@/features/multiplayer/model/multiplayer';
import type { UserMarker } from '../model/marker';

export const USER_DB_NAME = 'kenshi-map-user';

export type CustomFilterRow = { id: string; name: string };
export type CustomStatusRow = { id: string; name: string };
export type CustomCategoryRow = { id: string; name: string };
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
  customCategories!: Table<CustomCategoryRow, string>;
  customRaces!: Table<CustomRace, string>;
  diplomacyRelations!: Table<DiplomacyRelation, string>;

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
    this.version(5).stores({
      markers: 'id, updatedAt',
      customFilters: 'id, name',
      customStatuses: 'id, name',
      locationAnnotations: 'locationId, updatedAt',
      players: 'id, updatedAt',
      factions: 'id, updatedAt',
      backups: 'id, createdAt',
      customCategories: 'id, name',
    });
    this.version(6).stores({
      markers: 'id, updatedAt',
      customFilters: 'id, name',
      customStatuses: 'id, name',
      locationAnnotations: 'locationId, updatedAt',
      players: 'id, updatedAt',
      factions: 'id, updatedAt',
      backups: 'id, createdAt',
      customCategories: 'id, name',
      customRaces: 'id, updatedAt',
      diplomacyRelations: 'id, updatedAt',
    });
  }
}

export function openUserMarkersDb(name: string = USER_DB_NAME): UserMarkersDb {
  return new UserMarkersDb(name);
}

const deletionListeners = new WeakMap<UserMarkersDb, Set<() => void>>();

// Un seul abonné Dexie par base : renvoyer false (pour éviter la fermeture par défaut) arrête la
// chaîne, les abonnés suivants ne seraient jamais appelés.
export function onDatabaseDeleted(db: UserMarkersDb, listener: () => void): () => void {
  let listeners = deletionListeners.get(db);
  if (!listeners) {
    const registered = new Set<() => void>();
    listeners = registered;
    deletionListeners.set(db, registered);
    db.on('versionchange', (event: IDBVersionChangeEvent) => {
      db.close({ disableAutoOpen: false });
      if (!event.newVersion) for (const notify of [...registered]) notify();
      return false;
    });
  }
  const own = listeners;
  own.add(listener);
  return () => {
    own.delete(listener);
  };
}

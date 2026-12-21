import Dexie, { type Table } from 'dexie';
import type { UserMarker } from '../model/marker';

export const USER_DB_NAME = 'kenshi-map-user';

export type CustomFilterRow = { id: string; name: string };

export class UserMarkersDb extends Dexie {
  markers!: Table<UserMarker, string>;
  customFilters!: Table<CustomFilterRow, string>;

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
  }
}

export function openUserMarkersDb(name: string = USER_DB_NAME): UserMarkersDb {
  return new UserMarkersDb(name);
}

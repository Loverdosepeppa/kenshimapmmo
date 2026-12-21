import Dexie, { type Table } from 'dexie';
import type { UserMarker } from '../model/marker';

export const USER_DB_NAME = 'kenshi-map-user';

export type CustomFilterRow = { id: string; name: string };
export type CustomStatusRow = { id: string; name: string };
export type LocationAnnotationRow = {
  locationId: string;
  status: string;
  tags: string[];
  dimmed: boolean;
  updatedAt: string;
};

export class UserMarkersDb extends Dexie {
  markers!: Table<UserMarker, string>;
  customFilters!: Table<CustomFilterRow, string>;
  customStatuses!: Table<CustomStatusRow, string>;
  locationAnnotations!: Table<LocationAnnotationRow, string>;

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
  }
}

export function openUserMarkersDb(name: string = USER_DB_NAME): UserMarkersDb {
  return new UserMarkersDb(name);
}

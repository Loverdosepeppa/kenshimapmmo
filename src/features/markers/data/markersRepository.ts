import { parseStoredMarker, sameMarker, type UserMarker } from '../model/marker';
import type { UserMarkersDb } from './db';

export type LoadResult = {
  markers: UserMarker[];
  rejected: { id: unknown; reason: string }[];
};

export type ExpectedRows = Readonly<Record<string, UserMarker | null>>;

export type WriteConflict = { id: string; remote: UserMarker | null };

export type WriteResult = { conflicts: WriteConflict[] };

export type MarkersRepository = ReturnType<typeof createMarkersRepository>;

function readRow(raw: unknown): UserMarker | null {
  if (raw === undefined) return null;
  const parsed = parseStoredMarker(raw);
  return parsed.ok ? parsed.marker : null;
}

const NO_CONFLICT: WriteResult = { conflicts: [] };

export function createMarkersRepository(db: UserMarkersDb) {
  return {
    async loadAll(): Promise<LoadResult> {
      const rows: unknown[] = await db.markers.toArray();
      const markers: UserMarker[] = [];
      const rejected: LoadResult['rejected'] = [];
      for (const row of rows) {
        const parsed = parseStoredMarker(row);
        if (parsed.ok) {
          markers.push(parsed.marker);
        } else {
          const id =
            typeof row === 'object' && row !== null ? (row as { id?: unknown }).id : undefined;
          rejected.push({ id, reason: parsed.reason });
        }
      }
      return { markers, rejected };
    },

    async putMany(markers: UserMarker[], expected?: ExpectedRows): Promise<WriteResult> {
      if (!expected) {
        await db.markers.bulkPut(markers);
        return NO_CONFLICT;
      }
      return db.transaction('rw', db.markers, async () => {
        const rows: unknown[] = await db.markers.bulkGet(markers.map((m) => m.id));
        const writable: UserMarker[] = [];
        const conflicts: WriteConflict[] = [];
        markers.forEach((marker, index) => {
          const current = readRow(rows[index]);
          const guarded = Object.hasOwn(expected, marker.id);
          const unchanged =
            !guarded ||
            sameMarker(current ?? undefined, marker) ||
            sameMarker(current ?? undefined, expected[marker.id] ?? undefined);
          if (unchanged) writable.push(marker);
          else conflicts.push({ id: marker.id, remote: current });
        });
        if (writable.length > 0) await db.markers.bulkPut(writable);
        return { conflicts };
      });
    },

    async deleteMany(ids: string[], expected?: ExpectedRows): Promise<WriteResult> {
      if (!expected) {
        await db.markers.bulkDelete(ids);
        return NO_CONFLICT;
      }
      return db.transaction('rw', db.markers, async () => {
        const rows: unknown[] = await db.markers.bulkGet(ids);
        const deletable: string[] = [];
        const conflicts: WriteConflict[] = [];
        ids.forEach((id, index) => {
          const raw = rows[index];
          if (raw === undefined) return;
          const current = readRow(raw);
          if (current === null) return;
          if (!Object.hasOwn(expected, id) || sameMarker(current, expected[id] ?? undefined)) {
            deletable.push(id);
          } else {
            conflicts.push({ id, remote: current });
          }
        });
        if (deletable.length > 0) await db.markers.bulkDelete(deletable);
        return { conflicts };
      });
    },

    async replaceAll(markers: UserMarker[]): Promise<void> {
      await db.transaction('rw', db.markers, async () => {
        await db.markers.clear();
        await db.markers.bulkPut(markers);
      });
    },

    // Dexie rejette toutes les opérations après un échec d'ouverture : refermer la connexion permet un nouvel essai.
    async reconnect(): Promise<void> {
      db.close({ disableAutoOpen: false });
    },

    onReset(listener: () => void): () => void {
      const onVersionChange = (event: IDBVersionChangeEvent) => {
        db.close({ disableAutoOpen: false });
        if (!event.newVersion) listener();
        return false;
      };
      db.on('versionchange', onVersionChange);
      return () => {
        db.on('versionchange').unsubscribe(onVersionChange);
      };
    },
  };
}

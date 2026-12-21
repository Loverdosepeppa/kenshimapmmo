import { z } from 'zod';
import type { UserMarkersDb } from '@/features/markers/data/db';
import {
  MAX_BACKUP_NAME_LENGTH,
  localBackupSchema,
  summarizeBackup,
  type LocalBackup,
  type ServerFaction,
  type ServerPlayer,
} from '../model/multiplayer';
import { useMultiplayerStore } from '../state/multiplayerStore';

export type BackupSnapshot = {
  markers: unknown[];
  customFilters: string[];
  customStatuses: string[];
  locationAnnotations: unknown[];
};

export type BackupAdapter = {
  capture(): Promise<BackupSnapshot> | BackupSnapshot;
  restore(snapshot: BackupSnapshot): Promise<void> | void;
};

const backupPayloadSchema = z.object({
  markers: z.array(z.unknown()),
  customFilters: z.array(z.string()).default([]),
  customStatuses: z.array(z.string()).default([]),
  locationAnnotations: z.array(z.unknown()).default([]),
  players: z.array(z.unknown()).default([]),
  factions: z.array(z.unknown()).default([]),
});

let adapter: BackupAdapter | null = null;

export function registerLocalBackupAdapter(next: BackupAdapter | null): void {
  adapter = next;
}

export async function createLocalBackup(
  name: string,
  now: Date = new Date(),
): Promise<LocalBackup | null> {
  if (!adapter) return null;
  const snapshot = await adapter.capture();
  const { players, factions } = useMultiplayerStore.getState();
  const payload = {
    markers: snapshot.markers,
    customFilters: snapshot.customFilters,
    customStatuses: snapshot.customStatuses,
    locationAnnotations: snapshot.locationAnnotations,
    players: Object.values(players),
    factions: Object.values(factions),
  };
  const parsed = localBackupSchema.safeParse({
    id: crypto.randomUUID(),
    name: name.slice(0, MAX_BACKUP_NAME_LENGTH),
    createdAt: now.toISOString(),
    summary: summarizeBackup(payload),
    payload,
  });
  if (!parsed.success) return null;
  return useMultiplayerStore.getState().addBackupEntry(parsed.data) ? parsed.data : null;
}

export async function restoreLocalBackup(backupId: string): Promise<boolean> {
  const backup = useMultiplayerStore.getState().backups.find((b) => b.id === backupId);
  if (!backup || !adapter) return false;
  const payload = backupPayloadSchema.safeParse(backup.payload);
  if (!payload.success) return false;
  const { players, factions, ...snapshot } = payload.data;
  try {
    await adapter.restore(snapshot);
  } catch {
    return false;
  }
  useMultiplayerStore.getState().replaceFromImport(players, factions);
  return true;
}

export function deleteLocalBackup(backupId: string): boolean {
  return useMultiplayerStore.getState().removeBackupEntry(backupId);
}

type Identified = { id: string };

function byId<T extends Identified>(list: readonly T[]): Map<string, T> {
  return new Map(list.map((item) => [item.id, item]));
}

type Snapshot = {
  players: Map<string, ServerPlayer>;
  factions: Map<string, ServerFaction>;
  backups: Map<string, LocalBackup>;
};

function currentSnapshot(): Snapshot {
  const { players, factions, backups } = useMultiplayerStore.getState();
  return {
    players: byId(Object.values(players)),
    factions: byId(Object.values(factions)),
    backups: byId(backups),
  };
}

function diff<T>(persisted: ReadonlyMap<string, T>, current: ReadonlyMap<string, T>) {
  const puts = [...current].filter(([id, value]) => persisted.get(id) !== value).map(([, v]) => v);
  const deletes = [...persisted.keys()].filter((id) => !current.has(id));
  return { puts, deletes };
}

export function startMultiplayerPersistence(db: UserMarkersDb): () => void {
  let stopped = false;
  let ready = false;
  let persisted: Snapshot = { players: new Map(), factions: new Map(), backups: new Map() };
  let queue: Promise<void> = Promise.resolve();

  const save = () => {
    queue = queue
      .then(async () => {
        if (stopped) return;
        const current = currentSnapshot();
        const players = diff(persisted.players, current.players);
        const factions = diff(persisted.factions, current.factions);
        const backups = diff(persisted.backups, current.backups);
        const changed = [players, factions, backups].some(
          (d) => d.puts.length > 0 || d.deletes.length > 0,
        );
        if (!changed) return;
        await db.transaction('rw', db.players, db.factions, db.backups, async () => {
          if (players.deletes.length > 0) await db.players.bulkDelete(players.deletes);
          if (players.puts.length > 0) await db.players.bulkPut(players.puts);
          if (factions.deletes.length > 0) await db.factions.bulkDelete(factions.deletes);
          if (factions.puts.length > 0) await db.factions.bulkPut(factions.puts);
          if (backups.deletes.length > 0) await db.backups.bulkDelete(backups.deletes);
          if (backups.puts.length > 0) await db.backups.bulkPut(backups.puts);
        });
        persisted = current;
      })
      .catch(() => undefined);
  };

  const unsubscribe = useMultiplayerStore.subscribe((state, previous) => {
    if (!ready) return;
    if (
      state.players !== previous.players ||
      state.factions !== previous.factions ||
      state.backups !== previous.backups
    ) {
      save();
    }
  });

  Promise.all([db.players.toArray(), db.factions.toArray(), db.backups.toArray()])
    .then(([players, factions, backups]) => {
      if (stopped) return;
      const before = currentSnapshot();
      useMultiplayerStore.getState().hydrateMultiplayer(players, factions, backups);
      const rows = {
        players: new Set(players.map((row) => row.id)),
        factions: new Set(factions.map((row) => row.id)),
        backups: new Set(backups.map((row) => row.id)),
      };
      const loaded = currentSnapshot();
      persisted = {
        players: new Map(
          [...loaded.players].filter(([id]) => rows.players.has(id) && !before.players.has(id)),
        ),
        factions: new Map(
          [...loaded.factions].filter(([id]) => rows.factions.has(id) && !before.factions.has(id)),
        ),
        backups: new Map(
          [...loaded.backups].filter(([id]) => rows.backups.has(id) && !before.backups.has(id)),
        ),
      };
      ready = true;
      save();
    })
    .catch(() => {
      ready = false;
    });

  return () => {
    stopped = true;
    unsubscribe();
  };
}

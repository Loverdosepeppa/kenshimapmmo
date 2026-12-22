import { z } from 'zod';
import type { UserMarkersDb } from '@/features/markers/data/db';
import {
  startSecondaryPersistence,
  type SecondaryHandle,
} from '@/features/markers/data/secondaryPersistence';
import type { TabChannel } from '@/features/markers/data/tabSync';
import { tCurrent } from '@/i18n';
import { logDevError } from '@/lib/devLog';
import { mergeMaps } from '@/lib/threeWayMerge';
import {
  MAX_BACKUP_NAME_LENGTH,
  MAX_BACKUPS,
  localBackupSchema,
  summarizeBackup,
  type CustomRace,
  type DiplomacyRelation,
  type LocalBackup,
  type ServerFaction,
  type ServerPlayer,
} from '../model/multiplayer';
import { parseMultiplayerRows, useMultiplayerStore } from '../state/multiplayerStore';

export type BackupSnapshot = {
  markers: unknown[];
  customFilters: string[];
  customCategories: string[];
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
  customCategories: z.array(z.string()).default([]),
  customStatuses: z.array(z.string()).default([]),
  locationAnnotations: z.array(z.unknown()).default([]),
  players: z.array(z.unknown()).default([]),
  factions: z.array(z.unknown()).default([]),
  customRaces: z.array(z.unknown()).default([]),
  diplomacyRelations: z.array(z.unknown()).default([]),
});

export type CreatedBackup = { backup: LocalBackup; evicted: LocalBackup[] };

let adapter: BackupAdapter | null = null;

export function registerLocalBackupAdapter(next: BackupAdapter | null): void {
  adapter = next;
}

export async function createLocalBackup(
  name: string,
  now: Date = new Date(),
  { automatic = false }: { automatic?: boolean } = {},
): Promise<CreatedBackup | null> {
  if (!adapter) return null;
  const snapshot = await adapter.capture();
  const { players, factions, customRaces, diplomacyRelations } = useMultiplayerStore.getState();
  const payload = {
    markers: snapshot.markers,
    customFilters: snapshot.customFilters,
    customCategories: snapshot.customCategories,
    customStatuses: snapshot.customStatuses,
    locationAnnotations: snapshot.locationAnnotations,
    players: Object.values(players),
    factions: Object.values(factions),
    customRaces: Object.values(customRaces),
    diplomacyRelations: Object.values(diplomacyRelations),
  };
  const parsed = localBackupSchema.safeParse({
    id: crypto.randomUUID(),
    name: name.slice(0, MAX_BACKUP_NAME_LENGTH),
    createdAt: now.toISOString(),
    summary: summarizeBackup(payload),
    payload,
    ...(automatic ? { automatic: true } : {}),
  });
  if (!parsed.success) return null;
  const { added, evicted } = useMultiplayerStore.getState().addBackupEntry(parsed.data);
  return added ? { backup: parsed.data, evicted } : null;
}

export function evictionNotice(evicted: readonly LocalBackup[]): string | null {
  if (evicted.length === 0) return null;
  return tCurrent('backups.evictedNotice', {
    name: evicted.map((b) => b.name).join(', '),
    max: MAX_BACKUPS,
  });
}

export async function restoreLocalBackup(backupId: string): Promise<boolean> {
  const backup = useMultiplayerStore.getState().backups.find((b) => b.id === backupId);
  if (!backup || !adapter) return false;
  const payload = backupPayloadSchema.safeParse(backup.payload);
  if (!payload.success) return false;
  const { players, factions, customRaces, diplomacyRelations, ...snapshot } = payload.data;
  try {
    await adapter.restore(snapshot);
  } catch (error) {
    logDevError('restauration de la sauvegarde locale', error);
    return false;
  }
  useMultiplayerStore
    .getState()
    .replaceFromImport(players, factions, customRaces, diplomacyRelations);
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
  customRaces: Map<string, CustomRace>;
  diplomacyRelations: Map<string, DiplomacyRelation>;
};

const emptySnapshot = (): Snapshot => ({
  players: new Map(),
  factions: new Map(),
  backups: new Map(),
  customRaces: new Map(),
  diplomacyRelations: new Map(),
});

function toSnapshot({
  players,
  factions,
  backups,
  customRaces,
  diplomacyRelations,
}: ReturnType<typeof parseMultiplayerRows>): Snapshot {
  return {
    players: byId(Object.values(players)),
    factions: byId(Object.values(factions)),
    backups: byId(backups),
    customRaces: byId(Object.values(customRaces)),
    diplomacyRelations: byId(Object.values(diplomacyRelations)),
  };
}

function currentSnapshot(): Snapshot {
  return toSnapshot(useMultiplayerStore.getState());
}

function loadedRows<T>(
  loaded: Map<string, T>,
  before: Map<string, T>,
  rows: readonly Identified[],
): Map<string, T> {
  const ids = new Set(rows.map((row) => row.id));
  return new Map([...loaded].filter(([id]) => ids.has(id) && !before.has(id)));
}

function diff<T>(persisted: ReadonlyMap<string, T>, current: ReadonlyMap<string, T>) {
  const puts = [...current].filter(([id, value]) => persisted.get(id) !== value).map(([, v]) => v);
  const deletes = [...persisted.keys()].filter((id) => !current.has(id));
  return { puts, deletes };
}

const sameRef = <T>(a: T | undefined, b: T | undefined) => a === b;

const MULTIPLAYER_TABLES = [
  'players',
  'factions',
  'backups',
  'customRaces',
  'diplomacyRelations',
] as const;

async function readRows(db: UserMarkersDb) {
  return db.transaction(
    'r',
    MULTIPLAYER_TABLES.map((table) => db[table]),
    () =>
      Promise.all([
        db.players.toArray(),
        db.factions.toArray(),
        db.backups.toArray(),
        db.customRaces.toArray(),
        db.diplomacyRelations.toArray(),
      ]),
  );
}

export function startMultiplayerPersistence(
  db: UserMarkersDb,
  opts: { channel?: TabChannel | null } = {},
): SecondaryHandle {
  let persisted: Snapshot = emptySnapshot();

  return startSecondaryPersistence(
    db,
    {
      store: 'multiplayer',
      tables: MULTIPLAYER_TABLES,

      async load() {
        const rows = await readRows(db);
        const before = currentSnapshot();
        useMultiplayerStore.getState().hydrateMultiplayer(...rows);
        const loaded = currentSnapshot();
        persisted = {
          players: loadedRows(loaded.players, before.players, rows[0]),
          factions: loadedRows(loaded.factions, before.factions, rows[1]),
          backups: loadedRows(loaded.backups, before.backups, rows[2]),
          customRaces: loadedRows(loaded.customRaces, before.customRaces, rows[3]),
          diplomacyRelations: loadedRows(
            loaded.diplomacyRelations,
            before.diplomacyRelations,
            rows[4],
          ),
        };
      },

      async reload() {
        const rows = await readRows(db);
        const remote = toSnapshot(parseMultiplayerRows(...rows));
        const local = currentSnapshot();
        const players = mergeMaps(persisted.players, local.players, remote.players, sameRef);
        const factions = mergeMaps(persisted.factions, local.factions, remote.factions, sameRef);
        const backups = mergeMaps(persisted.backups, local.backups, remote.backups, sameRef);
        const customRaces = mergeMaps(
          persisted.customRaces,
          local.customRaces,
          remote.customRaces,
          sameRef,
        );
        const diplomacyRelations = mergeMaps(
          persisted.diplomacyRelations,
          local.diplomacyRelations,
          remote.diplomacyRelations,
          sameRef,
        );
        persisted = remote;
        useMultiplayerStore
          .getState()
          .applyRemote(
            Object.fromEntries(players),
            Object.fromEntries(factions),
            [...backups.values()],
            Object.fromEntries(customRaces),
            Object.fromEntries(diplomacyRelations),
          );
      },

      plan() {
        const current = currentSnapshot();
        const writes = [
          { table: 'players', ...diff(persisted.players, current.players) },
          { table: 'factions', ...diff(persisted.factions, current.factions) },
          { table: 'backups', ...diff(persisted.backups, current.backups) },
          { table: 'customRaces', ...diff(persisted.customRaces, current.customRaces) },
          {
            table: 'diplomacyRelations',
            ...diff(persisted.diplomacyRelations, current.diplomacyRelations),
          },
        ] as const;
        const changed = writes.some((d) => d.puts.length > 0 || d.deletes.length > 0);
        if (!changed) return null;
        return {
          writes,
          commit() {
            persisted = current;
          },
        };
      },

      invalidate() {
        persisted = emptySnapshot();
      },

      subscribe(onChange) {
        return useMultiplayerStore.subscribe((state, previous) => {
          if (
            state.players !== previous.players ||
            state.factions !== previous.factions ||
            state.backups !== previous.backups ||
            state.customRaces !== previous.customRaces ||
            state.diplomacyRelations !== previous.diplomacyRelations
          ) {
            onChange();
          }
        });
      },
    },
    opts,
  );
}

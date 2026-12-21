import { create } from 'zustand';
import {
  MAX_BACKUPS,
  MAX_FACTIONS,
  MAX_PLAYERS,
  createFaction,
  createPlayer,
  dedupeLocationRefs,
  insertBackup,
  localBackupSchema,
  multiplayerById,
  serverFactionSchema,
  serverPlayerSchema,
  sortBackups,
  updateFaction,
  updatePlayer,
  type FactionDraft,
  type LocalBackup,
  type PlayerDraft,
  type PlayerLocationRef,
  type ServerFaction,
  type ServerPlayer,
} from '../model/multiplayer';

export const DEFAULT_HIGHLIGHT_COLOR = '#b4532a';

export type MapHighlight =
  | { kind: 'none' }
  | {
      kind: 'player';
      playerId: string;
      color: string;
      markerIds: ReadonlySet<string>;
      locationIds: ReadonlySet<string>;
      chain: readonly PlayerLocationRef[];
    }
  | {
      kind: 'faction';
      factionId: string;
      color: string;
      markerIds: ReadonlySet<string>;
      locationIds: ReadonlySet<string>;
      chain: readonly PlayerLocationRef[];
    };

export type FactionRecord = Record<string, ServerFaction>;
export type PlayerRecord = Record<string, ServerPlayer>;

type MultiplayerState = {
  factions: FactionRecord;
  players: PlayerRecord;
  backups: LocalBackup[];
  hydrated: boolean;
  selectedPlayerId: string | null;
  selectedFactionId: string | null;
  backupsOpen: boolean;
  mapHighlight: MapHighlight;
};

type MultiplayerActions = {
  selectPlayer(id: string | null): void;
  selectFaction(id: string | null): void;
  setBackupsOpen(open: boolean): void;
  highlightPlayer(
    playerId: string,
    extraMarkerIds?: Iterable<string>,
    extraLocationIds?: Iterable<string>,
  ): void;
  highlightFaction(
    factionId: string,
    markerIds: Iterable<string>,
    locationIds: Iterable<string>,
    chain?: readonly PlayerLocationRef[],
  ): void;
  clearHighlight(): void;
  upsertFaction(draft: FactionDraft & { id?: string }, now?: Date): ServerFaction | null;
  deleteFaction(id: string, now?: Date): ServerFaction | undefined;
  upsertPlayer(draft: PlayerDraft & { id?: string }, now?: Date): ServerPlayer | null;
  deletePlayer(id: string): ServerPlayer | undefined;
  hydrateMultiplayer(
    players: readonly unknown[],
    factions: readonly unknown[],
    backups?: readonly unknown[],
  ): void;
  mergeFromImport(players: readonly unknown[], factions: readonly unknown[]): void;
  replaceFromImport(players: readonly unknown[], factions: readonly unknown[]): void;
  applyRemote(
    players: PlayerRecord,
    factions: FactionRecord,
    backups: readonly LocalBackup[],
  ): void;
  setBackups(backups: readonly unknown[]): void;
  addBackupEntry(backup: LocalBackup): { added: boolean; evicted: LocalBackup[] };
  removeBackupEntry(id: string): boolean;
};

export type MultiplayerStore = MultiplayerState & MultiplayerActions;

const isNewer = (incoming: { updatedAt: string }, current: { updatedAt: string }) =>
  Date.parse(incoming.updatedAt) > Date.parse(current.updatedAt);

function parseRecord<T extends { id: string; updatedAt: string }>(
  list: readonly unknown[],
  parse: (raw: unknown) => T | null,
  max: number,
): Record<string, T> {
  const record: Record<string, T> = {};
  for (const raw of list) {
    const item = parse(raw);
    if (!item) continue;
    const previous = multiplayerById(record, item.id);
    if (previous && !isNewer(item, previous)) continue;
    if (!previous && Object.keys(record).length >= max) continue;
    record[item.id] = item;
  }
  return record;
}

const parseFaction = (raw: unknown): ServerFaction | null => {
  const result = serverFactionSchema.safeParse(raw);
  return result.success ? result.data : null;
};

const parsePlayer = (raw: unknown): ServerPlayer | null => {
  const result = serverPlayerSchema.safeParse(raw);
  return result.success ? result.data : null;
};

function parseBackups(list: readonly unknown[]): LocalBackup[] {
  const byId = new Map<string, LocalBackup>();
  for (const raw of list) {
    const result = localBackupSchema.safeParse(raw);
    if (result.success) byId.set(result.data.id, result.data);
  }
  return sortBackups([...byId.values()]).slice(0, MAX_BACKUPS);
}

export function parseMultiplayerRows(
  players: readonly unknown[],
  factions: readonly unknown[],
  backups: readonly unknown[],
): { players: PlayerRecord; factions: FactionRecord; backups: LocalBackup[] } {
  return {
    players: parseRecord(players, parsePlayer, MAX_PLAYERS),
    factions: parseRecord(factions, parseFaction, MAX_FACTIONS),
    backups: parseBackups(backups),
  };
}

function detachMissingFactions(players: PlayerRecord, factions: FactionRecord): PlayerRecord {
  let result: PlayerRecord | null = null;
  for (const player of Object.values(players)) {
    if (player.factionId === null || Object.hasOwn(factions, player.factionId)) continue;
    result ??= { ...players };
    result[player.id] = { ...player, factionId: null };
  }
  return result ?? players;
}

function colorOfPlayer(player: ServerPlayer, factions: FactionRecord): string {
  const faction =
    player.factionId === null ? undefined : multiplayerById(factions, player.factionId);
  return faction?.color ?? DEFAULT_HIGHLIGHT_COLOR;
}

function idsOfKind(refs: readonly PlayerLocationRef[], kind: PlayerLocationRef['kind']): string[] {
  return refs.filter((ref) => ref.kind === kind).map((ref) => ref.id);
}

function consistentSelection(state: MultiplayerState): Partial<MultiplayerState> {
  const patch: Partial<MultiplayerState> = {};
  const { selectedPlayerId, selectedFactionId, mapHighlight } = state;
  if (selectedPlayerId !== null && !Object.hasOwn(state.players, selectedPlayerId)) {
    patch.selectedPlayerId = null;
  }
  if (selectedFactionId !== null && !Object.hasOwn(state.factions, selectedFactionId)) {
    patch.selectedFactionId = null;
  }
  if (
    (mapHighlight.kind === 'player' && !Object.hasOwn(state.players, mapHighlight.playerId)) ||
    (mapHighlight.kind === 'faction' && !Object.hasOwn(state.factions, mapHighlight.factionId))
  ) {
    patch.mapHighlight = { kind: 'none' };
  }
  return patch;
}

function refreshedPlayerHighlight(
  state: MultiplayerState,
  factions: FactionRecord,
  previousPlayers: PlayerRecord = state.players,
): Partial<MultiplayerState> {
  const highlight = state.mapHighlight;
  if (highlight.kind !== 'player') return {};
  const player = multiplayerById(state.players, highlight.playerId);
  if (!player) return { mapHighlight: { kind: 'none' } };
  return {
    mapHighlight: movedPlayerHighlight(
      highlight,
      multiplayerById(previousPlayers, highlight.playerId),
      player,
      colorOfPlayer(player, factions),
    ),
  };
}

function movedPlayerHighlight(
  highlight: Extract<MapHighlight, { kind: 'player' }>,
  previous: ServerPlayer | undefined,
  saved: ServerPlayer,
  color: string,
): MapHighlight {
  const markerIds = new Set(highlight.markerIds);
  const locationIds = new Set(highlight.locationIds);
  for (const ref of previous?.locationRefs ?? []) {
    (ref.kind === 'marker' ? markerIds : locationIds).delete(ref.id);
  }
  for (const ref of saved.locationRefs) {
    (ref.kind === 'marker' ? markerIds : locationIds).add(ref.id);
  }
  return { ...highlight, color, markerIds, locationIds, chain: saved.locationRefs };
}

function withRecords(
  state: MultiplayerState,
  players: PlayerRecord,
  factions: FactionRecord,
): Partial<MultiplayerState> {
  const next: MultiplayerState = {
    ...state,
    players: detachMissingFactions(players, factions),
    factions,
  };
  return {
    players: next.players,
    factions,
    ...consistentSelection(next),
    ...refreshedPlayerHighlight(next, factions, state.players),
  };
}

export const useMultiplayerStore = create<MultiplayerStore>()((set, get) => ({
  factions: {},
  players: {},
  backups: [],
  hydrated: false,
  selectedPlayerId: null,
  selectedFactionId: null,
  backupsOpen: false,
  mapHighlight: { kind: 'none' },

  selectPlayer: (id) =>
    set((s) => {
      const next = id !== null && Object.hasOwn(s.players, id) ? id : null;
      return s.selectedPlayerId === next ? s : { selectedPlayerId: next };
    }),

  selectFaction: (id) =>
    set((s) => {
      const next = id !== null && Object.hasOwn(s.factions, id) ? id : null;
      return s.selectedFactionId === next ? s : { selectedFactionId: next };
    }),

  setBackupsOpen: (open) => set((s) => (s.backupsOpen === open ? s : { backupsOpen: open })),

  highlightPlayer: (playerId, extraMarkerIds = [], extraLocationIds = []) =>
    set((s) => {
      const player = multiplayerById(s.players, playerId);
      if (!player) return { mapHighlight: { kind: 'none' } };
      return {
        mapHighlight: {
          kind: 'player',
          playerId,
          color: colorOfPlayer(player, s.factions),
          markerIds: new Set([...idsOfKind(player.locationRefs, 'marker'), ...extraMarkerIds]),
          locationIds: new Set([
            ...idsOfKind(player.locationRefs, 'location'),
            ...extraLocationIds,
          ]),
          chain: player.locationRefs,
        },
      };
    }),

  highlightFaction: (factionId, markerIds, locationIds, chain = []) =>
    set((s) => {
      const faction = multiplayerById(s.factions, factionId);
      if (!faction) return { mapHighlight: { kind: 'none' } };
      return {
        mapHighlight: {
          kind: 'faction',
          factionId,
          color: faction.color,
          markerIds: new Set(markerIds),
          locationIds: new Set(locationIds),
          chain: dedupeLocationRefs(chain),
        },
      };
    }),

  clearHighlight: () =>
    set((s) => (s.mapHighlight.kind === 'none' ? s : { mapHighlight: { kind: 'none' } })),

  upsertFaction: (draft, now = new Date()) => {
    const { factions } = get();
    const { id, ...fields } = draft;
    const current = id === undefined ? undefined : multiplayerById(factions, id);
    if (!current && Object.keys(factions).length >= MAX_FACTIONS) return null;
    let saved: ServerFaction;
    try {
      saved = current ? updateFaction(current, fields, now) : createFaction(fields, now, id);
    } catch {
      return null;
    }
    set((s) => {
      const next = { ...s.factions, [saved.id]: saved };
      const highlight = s.mapHighlight;
      return {
        factions: next,
        ...(highlight.kind === 'faction' && highlight.factionId === saved.id
          ? { mapHighlight: { ...highlight, color: saved.color } }
          : refreshedPlayerHighlight(s, next)),
      };
    });
    return saved;
  },

  deleteFaction: (id, now = new Date()) => {
    const removed = multiplayerById(get().factions, id);
    if (!removed) return undefined;
    set((s) => {
      const factions = { ...s.factions };
      delete factions[id];
      const players: PlayerRecord = {};
      for (const player of Object.values(s.players)) {
        players[player.id] =
          player.factionId === id ? updatePlayer(player, { factionId: null }, now) : player;
      }
      const next: MultiplayerState = { ...s, factions, players };
      return {
        factions,
        players,
        ...consistentSelection(next),
        ...refreshedPlayerHighlight(next, factions),
      };
    });
    return removed;
  },

  upsertPlayer: (draft, now = new Date()) => {
    const { players, factions } = get();
    const { id, ...fields } = draft;
    const current = id === undefined ? undefined : multiplayerById(players, id);
    if (!current && Object.keys(players).length >= MAX_PLAYERS) return null;
    if (typeof fields.factionId === 'string' && !Object.hasOwn(factions, fields.factionId)) {
      return null;
    }
    let saved: ServerPlayer;
    try {
      saved = current ? updatePlayer(current, fields, now) : createPlayer(fields, now, id);
    } catch {
      return null;
    }
    set((s) => {
      const highlight = s.mapHighlight;
      return {
        players: { ...s.players, [saved.id]: saved },
        ...(highlight.kind === 'player' && highlight.playerId === saved.id
          ? {
              mapHighlight: movedPlayerHighlight(
                highlight,
                multiplayerById(s.players, saved.id),
                saved,
                colorOfPlayer(saved, s.factions),
              ),
            }
          : {}),
      };
    });
    return saved;
  },

  deletePlayer: (id) => {
    const removed = multiplayerById(get().players, id);
    if (!removed) return undefined;
    set((s) => {
      const players = { ...s.players };
      delete players[id];
      return { players, ...consistentSelection({ ...s, players }) };
    });
    return removed;
  },

  hydrateMultiplayer: (players, factions, backups = []) =>
    set((s) => {
      const known = new Set(s.backups.map((b) => b.id));
      return {
        factions: { ...parseRecord(factions, parseFaction, MAX_FACTIONS), ...s.factions },
        players: { ...parseRecord(players, parsePlayer, MAX_PLAYERS), ...s.players },
        backups: sortBackups([
          ...s.backups,
          ...parseBackups(backups).filter((b) => !known.has(b.id)),
        ]).slice(0, MAX_BACKUPS),
        hydrated: true,
      };
    }),

  mergeFromImport: (players, factions) =>
    set((s) => {
      const mergedFactions: FactionRecord = { ...s.factions };
      for (const faction of Object.values(parseRecord(factions, parseFaction, MAX_FACTIONS))) {
        const current = multiplayerById(mergedFactions, faction.id);
        if (current && !isNewer(faction, current)) continue;
        if (!current && Object.keys(mergedFactions).length >= MAX_FACTIONS) continue;
        mergedFactions[faction.id] = faction;
      }
      const mergedPlayers: PlayerRecord = { ...s.players };
      for (const player of Object.values(parseRecord(players, parsePlayer, MAX_PLAYERS))) {
        const current = multiplayerById(mergedPlayers, player.id);
        if (current && !isNewer(player, current)) continue;
        if (!current && Object.keys(mergedPlayers).length >= MAX_PLAYERS) continue;
        mergedPlayers[player.id] = player;
      }
      return withRecords(s, mergedPlayers, mergedFactions);
    }),

  replaceFromImport: (players, factions) =>
    set((s) =>
      withRecords(
        s,
        parseRecord(players, parsePlayer, MAX_PLAYERS),
        parseRecord(factions, parseFaction, MAX_FACTIONS),
      ),
    ),

  applyRemote: (players, factions, backups) =>
    set((s) => ({
      ...withRecords(s, players, factions),
      backups: sortBackups([...backups]).slice(0, MAX_BACKUPS),
    })),

  setBackups: (backups) => set({ backups: parseBackups(backups) }),

  addBackupEntry: (backup) => {
    const parsed = localBackupSchema.safeParse(backup);
    if (!parsed.success) return { added: false, evicted: [] };
    const result = insertBackup(get().backups, parsed.data);
    set({ backups: result.backups });
    return { added: true, evicted: result.evicted };
  },

  removeBackupEntry: (id) => {
    if (!get().backups.some((b) => b.id === id)) return false;
    set((s) => ({ backups: s.backups.filter((b) => b.id !== id) }));
    return true;
  },
}));

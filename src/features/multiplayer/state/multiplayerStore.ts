import { create } from 'zustand';
import { shallow } from 'zustand/vanilla/shallow';
import { hasGameFaction } from '@/data/game/gameFactions';
import { getCanonicalStance } from '../model/diplomacy';
import {
  MAX_BACKUPS,
  MAX_CUSTOM_RACES,
  MAX_DIPLOMACY_RELATIONS,
  MAX_FACTIONS,
  MAX_PLAYERS,
  createCustomRace,
  createDiplomacyRelation,
  createFaction,
  createPlayer,
  customRaceSchema,
  dedupeLocationRefs,
  diplomacyRelationId,
  diplomacyRelationSchema,
  insertBackup,
  localBackupSchema,
  multiplayerById,
  serverFactionSchema,
  serverPlayerSchema,
  sortBackups,
  updateCustomRace,
  updateFaction,
  updatePlayer,
  type CustomRace,
  type CustomRaceDraft,
  type DiplomacyRelation,
  type DiplomacyStance,
  type FactionDraft,
  type LocalBackup,
  type PlayerDraft,
  type PlayerLocationRef,
  type ServerFaction,
  type ServerPlayer,
} from '../model/multiplayer';

export const DEFAULT_HIGHLIGHT_COLOR = '#b4532a';

export type DiplomaticHighlightTargets = {
  warMarkerIds?: ReadonlySet<string>;
  warLocationIds?: ReadonlySet<string>;
  allyMarkerIds?: ReadonlySet<string>;
  allyLocationIds?: ReadonlySet<string>;
  peaceMarkerIds?: ReadonlySet<string>;
  peaceLocationIds?: ReadonlySet<string>;
};

type FactionHighlight = {
  color: string;
  markerIds: ReadonlySet<string>;
  locationIds: ReadonlySet<string>;
  chain: readonly PlayerLocationRef[];
} & DiplomaticHighlightTargets;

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
  | (FactionHighlight & { kind: 'faction'; factionId: string })
  | (FactionHighlight & { kind: 'gameFaction'; gameFactionStringId: string });

export type FactionRecord = Record<string, ServerFaction>;
export type PlayerRecord = Record<string, ServerPlayer>;
export type CustomRaceRecord = Record<string, CustomRace>;
export type DiplomacyRelationRecord = Record<string, DiplomacyRelation>;

type MultiplayerState = {
  factions: FactionRecord;
  players: PlayerRecord;
  customRaces: CustomRaceRecord;
  diplomacyRelations: DiplomacyRelationRecord;
  backups: LocalBackup[];
  hydrated: boolean;
  selectedPlayerId: string | null;
  selectedFactionId: string | null;
  selectedGameFactionId: string | null;
  backupsOpen: boolean;
  mapHighlight: MapHighlight;
};

type MultiplayerActions = {
  selectPlayer(id: string | null): void;
  selectFaction(id: string | null): void;
  selectGameFaction(stringId: string | null): void;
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
    diplomacy?: DiplomaticHighlightTargets,
  ): void;
  highlightGameFaction(
    stringId: string,
    color: string,
    locationIds: Iterable<string>,
    markerIds: Iterable<string>,
    diplomacy?: DiplomaticHighlightTargets,
  ): void;
  clearHighlight(): void;
  upsertFaction(draft: FactionDraft & { id?: string }, now?: Date): ServerFaction | null;
  deleteFaction(id: string, now?: Date): ServerFaction | undefined;
  upsertPlayer(draft: PlayerDraft & { id?: string }, now?: Date): ServerPlayer | null;
  deletePlayer(id: string): ServerPlayer | undefined;
  upsertCustomRace(draft: CustomRaceDraft & { id?: string }, now?: Date): CustomRace | null;
  deleteCustomRace(id: string, now?: Date): CustomRace | undefined;
  setDiplomacyRelation(
    fromFactionId: string,
    toFactionId: string,
    stance: DiplomacyStance,
    now?: Date,
  ): DiplomacyRelation | null;
  resetDiplomacyRelation(fromFactionId: string, toFactionId: string): boolean;
  hydrateMultiplayer(
    players: readonly unknown[],
    factions: readonly unknown[],
    backups?: readonly unknown[],
    customRaces?: readonly unknown[],
    diplomacyRelations?: readonly unknown[],
  ): void;
  mergeFromImport(
    players: readonly unknown[],
    factions: readonly unknown[],
    customRaces?: readonly unknown[],
    diplomacyRelations?: readonly unknown[],
  ): void;
  replaceFromImport(
    players: readonly unknown[],
    factions: readonly unknown[],
    customRaces?: readonly unknown[],
    diplomacyRelations?: readonly unknown[],
  ): void;
  applyRemote(
    players: PlayerRecord,
    factions: FactionRecord,
    backups: readonly LocalBackup[],
    customRaces?: CustomRaceRecord | readonly unknown[],
    diplomacyRelations?: DiplomacyRelationRecord | readonly unknown[],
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
  let count = 0;
  for (const raw of list) {
    const item = parse(raw);
    if (!item) continue;
    const previous = multiplayerById(record, item.id);
    if (previous && !isNewer(item, previous)) continue;
    if (!previous && count >= max) continue;
    if (!previous) count += 1;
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

const parseCustomRace = (raw: unknown): CustomRace | null => {
  const result = customRaceSchema.safeParse(raw);
  return result.success ? result.data : null;
};

const parseDiplomacyRelation = (raw: unknown): DiplomacyRelation | null => {
  const result = diplomacyRelationSchema.safeParse(raw);
  return result.success ? result.data : null;
};

function mergeRecords<T extends { id: string; updatedAt: string }>(
  existing: Record<string, T>,
  incoming: Record<string, T>,
  max: number,
  preferIncoming: (incoming: T, current: T) => boolean = isNewer,
): Record<string, T> {
  const merged = { ...existing };
  let count = Object.keys(merged).length;
  for (const item of Object.values(incoming)) {
    const current = multiplayerById(merged, item.id);
    if (current && !preferIncoming(item, current)) continue;
    if (!current && count >= max) continue;
    if (!current) count += 1;
    merged[item.id] = item;
  }
  return merged;
}

const keepExisting = () => false;

function limitRemoteRecord<T extends { id: string; updatedAt: string }>(
  rows: Record<string, T> | readonly unknown[],
  parse: (raw: unknown) => T | null,
  max: number,
): Record<string, T> {
  if (Array.isArray(rows)) return parseRecord(rows, parse, max);
  const record = rows as Record<string, T>;
  const entries = Object.entries(record);
  return entries.length <= max ? record : Object.fromEntries(entries.slice(0, max));
}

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
  backups: readonly unknown[] = [],
  customRaces: readonly unknown[] = [],
  diplomacyRelations: readonly unknown[] = [],
): Pick<
  MultiplayerState,
  'players' | 'factions' | 'backups' | 'customRaces' | 'diplomacyRelations'
> {
  return {
    players: parseRecord(players, parsePlayer, MAX_PLAYERS),
    factions: parseRecord(factions, parseFaction, MAX_FACTIONS),
    backups: parseBackups(backups),
    customRaces: parseRecord(customRaces, parseCustomRace, MAX_CUSTOM_RACES),
    diplomacyRelations: parseRecord(
      diplomacyRelations,
      parseDiplomacyRelation,
      MAX_DIPLOMACY_RELATIONS,
    ),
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

function sameRecords<T>(
  current: Record<string, T>,
  incoming: Record<string, T>,
  sameRow: (a: T, b: T) => boolean,
): boolean {
  if (current === incoming) return true;
  const entries = Object.entries(current);
  return (
    entries.length === Object.keys(incoming).length &&
    entries.every(([id, row]) => {
      const next = multiplayerById(incoming, id);
      return next !== undefined && sameRow(row, next);
    })
  );
}

function sameFaction(current: ServerFaction, incoming: ServerFaction): boolean {
  if (current === incoming) return true;
  const { hostileRaceIds: currentRaces, ...currentFields } = current;
  const { hostileRaceIds: incomingRaces, ...incomingFields } = incoming;
  return shallow(currentFields, incomingFields) && shallow(currentRaces, incomingRaces);
}

function isFactionHighlight(highlight: MapHighlight): boolean {
  return highlight.kind === 'faction' || highlight.kind === 'gameFaction';
}

function withRecords(
  state: MultiplayerState,
  players: PlayerRecord,
  factions: FactionRecord,
  diplomacyRelations: DiplomacyRelationRecord,
): Partial<MultiplayerState> {
  const next: MultiplayerState = {
    ...state,
    players: detachMissingFactions(players, factions),
    factions,
  };
  const clearFactionHighlight =
    isFactionHighlight(state.mapHighlight) &&
    (!sameRecords(state.factions, factions, sameFaction) ||
      !sameRecords(state.diplomacyRelations, diplomacyRelations, shallow));
  return {
    players: next.players,
    factions,
    diplomacyRelations,
    ...consistentSelection(next),
    ...(clearFactionHighlight
      ? { mapHighlight: { kind: 'none' } }
      : refreshedPlayerHighlight(next, factions, state.players)),
  };
}

export const useMultiplayerStore = create<MultiplayerStore>()((set, get) => ({
  factions: {},
  players: {},
  customRaces: {},
  diplomacyRelations: {},
  backups: [],
  hydrated: false,
  selectedPlayerId: null,
  selectedFactionId: null,
  selectedGameFactionId: null,
  backupsOpen: false,
  mapHighlight: { kind: 'none' },

  selectPlayer: (id) =>
    set((s) => {
      const next = id !== null && Object.hasOwn(s.players, id) ? id : null;
      if (next !== null && (s.selectedFactionId !== null || s.selectedGameFactionId !== null)) {
        return { selectedPlayerId: next, selectedFactionId: null, selectedGameFactionId: null };
      }
      return s.selectedPlayerId === next ? s : { selectedPlayerId: next };
    }),

  selectFaction: (id) =>
    set((s) => {
      const next = id !== null && Object.hasOwn(s.factions, id) ? id : null;
      if (next !== null && (s.selectedPlayerId !== null || s.selectedGameFactionId !== null)) {
        return { selectedFactionId: next, selectedPlayerId: null, selectedGameFactionId: null };
      }
      return s.selectedFactionId === next ? s : { selectedFactionId: next };
    }),

  selectGameFaction: (id) =>
    set((s) => {
      const next = id !== null && hasGameFaction(id) ? id : null;
      if (next !== null && (s.selectedPlayerId !== null || s.selectedFactionId !== null)) {
        return { selectedGameFactionId: next, selectedPlayerId: null, selectedFactionId: null };
      }
      return s.selectedGameFactionId === next ? s : { selectedGameFactionId: next };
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

  highlightFaction: (factionId, markerIds, locationIds, chain = [], diplomacy) =>
    set((s) => {
      const faction = multiplayerById(s.factions, factionId);
      if (!faction) return { mapHighlight: { kind: 'none' } };
      return {
        mapHighlight: {
          ...diplomacy,
          kind: 'faction',
          factionId,
          color: faction.color,
          markerIds: new Set(markerIds),
          locationIds: new Set(locationIds),
          chain: dedupeLocationRefs(chain),
        },
      };
    }),

  highlightGameFaction: (stringId, color, locationIds, markerIds, diplomacy) =>
    set({
      mapHighlight: hasGameFaction(stringId)
        ? {
            ...diplomacy,
            kind: 'gameFaction',
            gameFactionStringId: stringId,
            color,
            markerIds: new Set(markerIds),
            locationIds: new Set(locationIds),
            chain: [],
          }
        : { kind: 'none' },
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
        diplomacyRelations: Object.fromEntries(
          Object.entries(s.diplomacyRelations).filter(
            ([, rel]) => rel.fromFactionId !== id && rel.toFactionId !== id,
          ),
        ),
        ...consistentSelection(next),
        ...(isFactionHighlight(s.mapHighlight)
          ? { mapHighlight: { kind: 'none' } }
          : refreshedPlayerHighlight(next, factions)),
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

  upsertCustomRace: (draft, now = new Date()) => {
    const { customRaces } = get();
    const { id, ...fields } = draft;
    const current = id === undefined ? undefined : multiplayerById(customRaces, id);
    if (!current && Object.keys(customRaces).length >= MAX_CUSTOM_RACES) return null;
    let saved: CustomRace;
    try {
      saved = current ? updateCustomRace(current, fields, now) : createCustomRace(fields, now, id);
    } catch {
      return null;
    }
    set((s) => ({ customRaces: { ...s.customRaces, [saved.id]: saved } }));
    return saved;
  },

  deleteCustomRace: (id, now = new Date()) => {
    const removed = multiplayerById(get().customRaces, id);
    if (!removed) return undefined;
    set((s) => {
      const customRaces = { ...s.customRaces };
      delete customRaces[id];
      const players = { ...s.players };
      for (const player of Object.values(s.players)) {
        if (player.raceId === id) players[player.id] = updatePlayer(player, { raceId: null }, now);
      }
      const factions = { ...s.factions };
      for (const faction of Object.values(s.factions)) {
        if (!faction.hostileRaceIds.includes(id)) continue;
        const hostileRaceIds = faction.hostileRaceIds.filter((raceId) => raceId !== id);
        factions[faction.id] = updateFaction(faction, { hostileRaceIds }, now);
      }
      return { customRaces, players, factions };
    });
    return removed;
  },

  setDiplomacyRelation: (fromFactionId, toFactionId, stance, now = new Date()) => {
    let saved: DiplomacyRelation;
    try {
      saved = createDiplomacyRelation(fromFactionId, toFactionId, stance, now);
    } catch {
      return null;
    }
    if (stance === 'neutral' && getCanonicalStance(fromFactionId, toFactionId) === undefined) {
      get().resetDiplomacyRelation(fromFactionId, toFactionId);
      return null;
    }
    const { diplomacyRelations } = get();
    if (
      !Object.hasOwn(diplomacyRelations, saved.id) &&
      Object.keys(diplomacyRelations).length >= MAX_DIPLOMACY_RELATIONS
    )
      return null;
    set({ diplomacyRelations: { ...diplomacyRelations, [saved.id]: saved } });
    return saved;
  },

  resetDiplomacyRelation: (fromFactionId, toFactionId) => {
    const { diplomacyRelations } = get();
    const id = diplomacyRelationId(fromFactionId, toFactionId);
    const existing = multiplayerById(diplomacyRelations, id);
    if (existing?.fromFactionId !== fromFactionId || existing.toFactionId !== toFactionId) {
      return false;
    }
    const next = { ...diplomacyRelations };
    delete next[id];
    set({ diplomacyRelations: next });
    return true;
  },

  hydrateMultiplayer: (
    players,
    factions,
    backups = [],
    customRaces = [],
    diplomacyRelations = [],
  ) =>
    set((s) => {
      const known = new Set(s.backups.map((b) => b.id));
      const rows = parseMultiplayerRows(
        players,
        factions,
        backups,
        customRaces,
        diplomacyRelations,
      );
      return {
        factions: { ...rows.factions, ...s.factions },
        players: { ...rows.players, ...s.players },
        customRaces: mergeRecords(s.customRaces, rows.customRaces, MAX_CUSTOM_RACES, keepExisting),
        diplomacyRelations: mergeRecords(
          s.diplomacyRelations,
          rows.diplomacyRelations,
          MAX_DIPLOMACY_RELATIONS,
          keepExisting,
        ),
        backups: sortBackups([...s.backups, ...rows.backups.filter((b) => !known.has(b.id))]).slice(
          0,
          MAX_BACKUPS,
        ),
        hydrated: true,
      };
    }),

  mergeFromImport: (players, factions, customRaces = [], diplomacyRelations = []) =>
    set((s) => {
      const rows = parseMultiplayerRows(players, factions, [], customRaces, diplomacyRelations);
      return {
        ...withRecords(
          s,
          mergeRecords(s.players, rows.players, MAX_PLAYERS),
          mergeRecords(s.factions, rows.factions, MAX_FACTIONS),
          mergeRecords(s.diplomacyRelations, rows.diplomacyRelations, MAX_DIPLOMACY_RELATIONS),
        ),
        customRaces: mergeRecords(s.customRaces, rows.customRaces, MAX_CUSTOM_RACES),
      };
    }),

  replaceFromImport: (players, factions, customRaces = [], diplomacyRelations = []) =>
    set((s) => {
      const rows = parseMultiplayerRows(players, factions, [], customRaces, diplomacyRelations);
      return {
        ...withRecords(s, rows.players, rows.factions, rows.diplomacyRelations),
        customRaces: rows.customRaces,
      };
    }),

  applyRemote: (players, factions, backups, customRaces = [], diplomacyRelations = []) =>
    set((s) => ({
      ...withRecords(
        s,
        players,
        factions,
        limitRemoteRecord(diplomacyRelations, parseDiplomacyRelation, MAX_DIPLOMACY_RELATIONS),
      ),
      backups: sortBackups([...backups]).slice(0, MAX_BACKUPS),
      customRaces: limitRemoteRecord(customRaces, parseCustomRace, MAX_CUSTOM_RACES),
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

import { z } from 'zod';
import { isForbiddenKey } from '@/lib/forbiddenKeys';
import { ISSUE_CODES } from '@/lib/validationIssues';

export const MAX_PLAYERS = 500;
export const MAX_FACTIONS = 200;
export const MAX_BACKUPS = 25;
export const MAX_MULTIPLAYER_ID_LENGTH = 128;
export const MAX_PLAYER_NAME_LENGTH = 80;
export const MAX_FACTION_NAME_LENGTH = 80;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_BACKUP_NAME_LENGTH = 100;
export const MAX_PLAYER_LOCATION_REFS = 50;
export const DEFAULT_FACTION_COLOR = '#3b82c4';

const idSchema = z
  .string()
  .min(1)
  .max(MAX_MULTIPLAYER_ID_LENGTH)
  .refine((id) => !isForbiddenKey(id), { message: ISSUE_CODES.forbiddenValue });

const colorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, ISSUE_CODES.invalidColor)
  .transform((c) => c.toLowerCase());

const datesAreConsistent = (v: { createdAt: string; updatedAt: string }) =>
  Date.parse(v.updatedAt) >= Date.parse(v.createdAt);

export const serverFactionSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(MAX_FACTION_NAME_LENGTH),
    color: colorSchema.default(DEFAULT_FACTION_COLOR),
    description: z.string().max(MAX_NOTES_LENGTH).default(''),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(datesAreConsistent, { path: ['updatedAt'], message: ISSUE_CODES.inconsistentDates });

export type ServerFaction = z.output<typeof serverFactionSchema>;

export const playerLocationRefSchema = z.object({
  kind: z.enum(['marker', 'location']),
  id: idSchema,
});

export type PlayerLocationRef = z.output<typeof playerLocationRefSchema>;

export const locationRefKey = (ref: PlayerLocationRef): string => `${ref.kind}:${ref.id}`;

export function dedupeLocationRefs(refs: readonly PlayerLocationRef[]): PlayerLocationRef[] {
  const seen = new Set<string>();
  const result: PlayerLocationRef[] = [];
  for (const ref of refs) {
    const key = locationRefKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ kind: ref.kind, id: ref.id });
  }
  return result;
}

export function foldLegacyLocationRef(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw;
  if (!Object.hasOwn(raw, 'locationRef')) return raw;
  const { locationRef, ...rest } = raw as Record<string, unknown>;
  if (Object.hasOwn(rest, 'locationRefs')) return rest;
  return {
    ...rest,
    locationRefs: locationRef === null || locationRef === undefined ? [] : [locationRef],
  };
}

export const serverPlayerSchema = z.preprocess(
  foldLegacyLocationRef,
  z
    .object({
      id: idSchema,
      name: z.string().trim().min(1).max(MAX_PLAYER_NAME_LENGTH),
      factionId: idSchema.nullable().default(null),
      locationRefs: z
        .array(playerLocationRefSchema)
        .max(MAX_PLAYER_LOCATION_REFS)
        .transform(dedupeLocationRefs)
        .default([]),
      notes: z.string().max(MAX_NOTES_LENGTH).default(''),
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
    })
    .refine(datesAreConsistent, { path: ['updatedAt'], message: ISSUE_CODES.inconsistentDates }),
);

export type ServerPlayer = z.output<typeof serverPlayerSchema>;

export const localBackupSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(MAX_BACKUP_NAME_LENGTH),
  createdAt: z.iso.datetime(),
  summary: z.object({
    markers: z.number().int().min(0),
    players: z.number().int().min(0),
    factions: z.number().int().min(0),
  }),
  payload: z.unknown(),
  automatic: z.boolean().optional(),
});

export type LocalBackup = z.output<typeof localBackupSchema>;

export type FactionDraft = {
  name: string;
  color?: string;
  description?: string;
};

export type PlayerDraft = {
  name: string;
  factionId?: string | null;
  locationRefs?: PlayerLocationRef[];
  notes?: string;
};

function defined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}

export function createFaction(
  draft: FactionDraft,
  now: Date = new Date(),
  id: string = crypto.randomUUID(),
): ServerFaction {
  const timestamp = now.toISOString();
  return serverFactionSchema.parse({
    ...defined(draft),
    id,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

export function updateFaction(
  faction: ServerFaction,
  patch: Partial<FactionDraft>,
  now: Date = new Date(),
): ServerFaction {
  return serverFactionSchema.parse({
    ...faction,
    ...defined(patch),
    updatedAt: laterOf(faction.createdAt, now),
  });
}

export function createPlayer(
  draft: PlayerDraft,
  now: Date = new Date(),
  id: string = crypto.randomUUID(),
): ServerPlayer {
  const timestamp = now.toISOString();
  return serverPlayerSchema.parse({
    ...defined(draft),
    id,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

export function updatePlayer(
  player: ServerPlayer,
  patch: Partial<PlayerDraft>,
  now: Date = new Date(),
): ServerPlayer {
  return serverPlayerSchema.parse({
    ...player,
    ...defined(patch),
    updatedAt: laterOf(player.createdAt, now),
  });
}

function laterOf(createdAt: string, now: Date): string {
  return Date.parse(createdAt) > now.getTime() ? createdAt : now.toISOString();
}

export function sameLocationRef(
  a: PlayerLocationRef | null | undefined,
  b: PlayerLocationRef | null | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.kind === b.kind && a.id === b.id;
}

export function sameLocationRefs(
  a: readonly PlayerLocationRef[],
  b: readonly PlayerLocationRef[],
): boolean {
  return a.length === b.length && a.every((ref, index) => sameLocationRef(ref, b[index]));
}
export function multiplayerById<T>(
  records: Readonly<Record<string, T>>,
  id: string,
): T | undefined {
  return Object.hasOwn(records, id) ? records[id] : undefined;
}

export function sortBackups(backups: readonly LocalBackup[]): LocalBackup[] {
  return [...backups].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

/** Ajoute une sauvegarde ; à la limite, évince d'abord la plus ancienne automatique. */
export function insertBackup(
  backups: readonly LocalBackup[],
  backup: LocalBackup,
  max: number = MAX_BACKUPS,
): { backups: LocalBackup[]; evicted: LocalBackup[] } {
  const kept = sortBackups(backups.filter((b) => b.id !== backup.id));
  const evicted: LocalBackup[] = [];
  while (kept.length >= max && kept.length > 0) {
    let index = kept.findLastIndex((b) => b.automatic === true);
    if (index < 0) index = kept.length - 1;
    evicted.push(...kept.splice(index, 1));
  }
  return { backups: sortBackups([...kept, backup]), evicted };
}

export function summarizeBackup(payload: {
  markers: readonly unknown[];
  players: readonly unknown[];
  factions: readonly unknown[];
}): LocalBackup['summary'] {
  return {
    markers: payload.markers.length,
    players: payload.players.length,
    factions: payload.factions.length,
  };
}

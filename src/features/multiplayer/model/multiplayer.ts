import { z } from 'zod';
import { isForbiddenKey } from '@/lib/forbiddenKeys';

export const MAX_PLAYERS = 500;
export const MAX_FACTIONS = 200;
export const MAX_BACKUPS = 25;
export const MAX_MULTIPLAYER_ID_LENGTH = 128;
export const MAX_PLAYER_NAME_LENGTH = 80;
export const MAX_FACTION_NAME_LENGTH = 80;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_BACKUP_NAME_LENGTH = 100;
export const DEFAULT_FACTION_COLOR = '#3b82c4';

const idSchema = z
  .string()
  .min(1)
  .max(MAX_MULTIPLAYER_ID_LENGTH)
  .refine((id) => !isForbiddenKey(id), { message: 'identifiant interdit' });

const colorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, 'Couleur invalide : format #rrggbb attendu.')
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
  .refine(datesAreConsistent, { path: ['updatedAt'], message: 'dates incohérentes' });

export type ServerFaction = z.output<typeof serverFactionSchema>;

export const playerLocationRefSchema = z
  .object({ kind: z.enum(['marker', 'location']), id: idSchema })
  .nullable();

export type PlayerLocationRef = z.output<typeof playerLocationRefSchema>;

export const serverPlayerSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(MAX_PLAYER_NAME_LENGTH),
    factionId: idSchema.nullable().default(null),
    locationRef: playerLocationRefSchema.default(null),
    notes: z.string().max(MAX_NOTES_LENGTH).default(''),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(datesAreConsistent, { path: ['updatedAt'], message: 'dates incohérentes' });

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
  locationRef?: PlayerLocationRef;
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

export function sameLocationRef(a: PlayerLocationRef, b: PlayerLocationRef): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.kind === b.kind && a.id === b.id;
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

import { z } from 'zod';
import { BUILTIN_STATUS_IDS, type BuiltinStatusId } from '@/lib/builtinStatuses';
import { isForbiddenKey } from '@/lib/forbiddenKeys';
import { MAX_REF_IDS, dedupeIds, foldLegacyRefs, sameIds } from '@/lib/legacyRefs';
import { isNormalizedPoint, type NormalizedPoint } from '@/map/coords';
import { FONT_CATALOG, type FontId } from '@/themes/fontCatalog';
import { describeIssue } from './describeIssue';

export const MARKER_SHAPES = ['circle', 'square', 'triangle'] as const;
export type MarkerShape = (typeof MARKER_SHAPES)[number];

export const MARKER_SHAPE_LABELS: Record<MarkerShape, string> = {
  circle: 'Cercle',
  square: 'Carré',
  triangle: 'Triangle',
};

const CATEGORY_IDS = [
  'base',
  'allied_base',
  'resource',
  'trade',
  'danger',
  'recruit',
  'loot',
  'poi',
  'other',
] as const;
export type MarkerCategory = (typeof CATEGORY_IDS)[number];

export { BUILTIN_STATUS_IDS, type BuiltinStatusId };
export type MarkerStatus = string;

const CATEGORY_LABELS: Record<MarkerCategory, string> = {
  base: 'Base',
  allied_base: 'Base alliée',
  resource: 'Ressource',
  trade: 'Commerce',
  danger: 'Danger',
  recruit: 'Recrutement',
  loot: 'Butin',
  poi: "Point d'intérêt",
  other: 'Autre',
};

const STATUS_LABELS: Record<BuiltinStatusId, string> = {
  none: 'Aucun',
  to_explore: 'À explorer',
  in_progress: 'En cours',
  visited: 'Visité',
  abandoned: 'Abandonné',
};

export const MARKER_CATEGORIES: readonly { id: MarkerCategory; label: string }[] = CATEGORY_IDS.map(
  (id) => ({ id, label: CATEGORY_LABELS[id] }),
);

export const MARKER_STATUSES: readonly { id: MarkerStatus; label: string }[] =
  BUILTIN_STATUS_IDS.map((id) => ({ id, label: STATUS_LABELS[id] }));

export const MARKER_ICONS = [
  'none',
  'home',
  'shield',
  'swords',
  'pickaxe',
  'coins',
  'skull',
  'users',
  'package',
  'flag',
  'tent',
  'star',
  'compass',
] as const;
export type MarkerIconId = (typeof MARKER_ICONS)[number];

export const TRANSPARENT = 'transparent';

const BASIC_COLORS = [
  '#d94b3d',
  '#4f9d57',
  '#3b82c4',
  '#d4a738',
  '#141414',
  '#f5f5f5',
  TRANSPARENT,
] as const;

const EARTH_COLORS = [
  '#b4532a',
  '#d9c9a8',
  '#a58a5f',
  '#6f8a5b',
  '#4f7a8a',
  '#8a5b7a',
  '#c9a03a',
  '#2b2620',
] as const;

export const MARKER_COLOR_LABELS: Readonly<Record<string, string>> = {
  '#d94b3d': 'Rouge',
  '#4f9d57': 'Vert',
  '#3b82c4': 'Bleu',
  '#d4a738': 'Jaune',
  '#141414': 'Noir',
  '#f5f5f5': 'Blanc',
  [TRANSPARENT]: 'Transparent',
};

export const MARKER_PALETTE: readonly string[] = [...BASIC_COLORS, ...EARTH_COLORS];
export const MARKER_ICON_PALETTE: readonly string[] = [...BASIC_COLORS, ...EARTH_COLORS];

export const MARKER_DEFAULTS = {
  shape: 'circle',
  color: '#b4532a',
  size: 16,
  category: 'other',
  status: 'none',
  icon: 'none',
  iconColor: '#f5f5f5',
} as const;

export const MIN_MARKER_SIZE = 8;
export const MAX_MARKER_SIZE = 40;
export const MAX_NAME_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 4000;
export const MAX_ID_LENGTH = 128;
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;
export const MAX_STATUS_LENGTH = 40;
export const MIN_LABEL_SIZE = 10;
export const MAX_LABEL_SIZE = 24;

const positionSchema = z.custom<NormalizedPoint>(isNormalizedPoint, {
  message: 'Position invalide : X et Y doivent être compris entre 0 et 1.',
});

export const RESERVED_ID_PREFIX = 'loc-';

export const markerColorSchema = z
  .string()
  .regex(/^(?:#[0-9a-f]{6}|transparent)$/i, 'Couleur invalide : format #rrggbb attendu.')
  .transform((c) => c.toLowerCase());

const markerLabelColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, 'Couleur invalide : format #rrggbb attendu.')
  .transform((c) => c.toLowerCase());

const tagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH))
  .max(MAX_TAGS)
  .transform((tags) => [...new Set(tags)])
  .default([]);

export const markerStatusSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_STATUS_LENGTH)
  .refine((status) => !isForbiddenKey(status), { message: 'statut interdit' });

const FONT_IDS = FONT_CATALOG.map((font) => font.id) as [FontId, ...FontId[]];

export const markerReferenceIdSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .refine((id) => !isForbiddenKey(id), { message: 'identifiant interdit' });

const referenceIdsSchema = z
  .array(markerReferenceIdSchema)
  .max(MAX_REF_IDS)
  .transform(dedupeIds)
  .optional();

const foldLegacyMarker = (raw: unknown): unknown =>
  foldLegacyRefs(raw, [
    ['ownerPlayerId', 'ownerPlayerIds'],
    ['factionId', 'factionIds'],
  ]);

export const userMarkerSchema = z.preprocess(
  foldLegacyMarker,
  z
    .object({
      id: z
        .string()
        .min(1)
        .max(MAX_ID_LENGTH)
        .refine((id) => !id.startsWith(RESERVED_ID_PREFIX), {
          message: 'identifiant réservé aux lieux du jeu',
        })
        .refine((id) => !isForbiddenKey(id), { message: 'identifiant interdit' }),
      name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
      description: z.string().max(MAX_DESCRIPTION_LENGTH),
      position: positionSchema.transform((p) => ({ u: p.u, v: p.v })),
      shape: z.enum(MARKER_SHAPES),
      color: markerColorSchema,
      size: z.number().int().min(MIN_MARKER_SIZE).max(MAX_MARKER_SIZE),
      category: z.enum(CATEGORY_IDS),
      status: markerStatusSchema,
      icon: z.enum(MARKER_ICONS).default(MARKER_DEFAULTS.icon),
      iconColor: markerColorSchema.default(MARKER_DEFAULTS.iconColor),
      tags: tagsSchema,
      labelPosition: z.enum(['top', 'bottom', 'hidden']).optional(),
      labelSize: z.number().int().min(MIN_LABEL_SIZE).max(MAX_LABEL_SIZE).optional(),
      labelColor: markerLabelColorSchema.optional(),
      labelFont: z.enum(FONT_IDS).optional().catch(undefined),
      ownerPlayerIds: referenceIdsSchema,
      factionIds: referenceIdsSchema,
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
    })
    .refine((m) => Date.parse(m.updatedAt) >= Date.parse(m.createdAt), {
      path: ['updatedAt'],
      message: 'dates incohérentes',
    }),
);

export type UserMarker = z.output<typeof userMarkerSchema>;
export type MarkerDraft = Omit<UserMarker, 'id' | 'createdAt' | 'updatedAt'>;

export type DraftErrorCode =
  'nameRequired' | 'nameTooLong' | 'descriptionTooLong' | 'colorInvalid' | 'invalid';

export function draftErrorCode(error: unknown): DraftErrorCode {
  const issue = error instanceof z.ZodError ? error.issues[0] : undefined;
  switch (String(issue?.path[0] ?? '')) {
    case 'name':
      return issue?.code === 'too_big' ? 'nameTooLong' : 'nameRequired';
    case 'description':
      return 'descriptionTooLong';
    case 'color':
    case 'iconColor':
      return 'colorInvalid';
    default:
      return 'invalid';
  }
}

export function markerById(
  markers: Readonly<Record<string, UserMarker>>,
  id: string,
): UserMarker | undefined {
  return Object.hasOwn(markers, id) ? markers[id] : undefined;
}

export function createMarker(
  draft: MarkerDraft,
  now: Date = new Date(),
  id: string = crypto.randomUUID(),
): UserMarker {
  const timestamp = now.toISOString();
  return userMarkerSchema.parse({ ...draft, id, createdAt: timestamp, updatedAt: timestamp });
}

export function updateMarker(
  marker: UserMarker,
  patch: Partial<MarkerDraft>,
  now: Date = new Date(),
): UserMarker {
  const updatedAt =
    Date.parse(marker.createdAt) > now.getTime() ? marker.createdAt : now.toISOString();
  return userMarkerSchema.parse({ ...marker, ...patch, updatedAt });
}

export function draftAt(position: NormalizedPoint): MarkerDraft {
  return {
    name: '',
    description: '',
    position: { u: position.u, v: position.v },
    ...MARKER_DEFAULTS,
    tags: [],
  };
}

export function sameTags(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

export function sameMarker(a: UserMarker | undefined, b: UserMarker | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.description === b.description &&
    a.position.u === b.position.u &&
    a.position.v === b.position.v &&
    a.shape === b.shape &&
    a.color === b.color &&
    a.size === b.size &&
    a.category === b.category &&
    a.status === b.status &&
    a.icon === b.icon &&
    a.iconColor === b.iconColor &&
    a.labelPosition === b.labelPosition &&
    a.labelSize === b.labelSize &&
    a.labelColor === b.labelColor &&
    a.labelFont === b.labelFont &&
    sameIds(a.ownerPlayerIds, b.ownerPlayerIds) &&
    sameIds(a.factionIds, b.factionIds) &&
    sameTags(a.tags, b.tags) &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt
  );
}

export type ParsedMarker = { ok: true; marker: UserMarker } | { ok: false; reason: string };

export function parseStoredMarker(raw: unknown): ParsedMarker {
  const result = userMarkerSchema.safeParse(raw);
  if (result.success) return { ok: true, marker: result.data };
  const issue = result.error.issues[0];
  if (!issue) return { ok: false, reason: 'Marqueur invalide.' };
  return { ok: false, reason: describeIssue(issue, raw) };
}

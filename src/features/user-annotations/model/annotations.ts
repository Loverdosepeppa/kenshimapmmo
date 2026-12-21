import { z } from 'zod';
import { isBuiltinStatusId } from '@/lib/builtinStatuses';
import { isForbiddenKey } from '@/lib/forbiddenKeys';
import { ISSUE_CODES } from '@/lib/validationIssues';
import { MAX_REF_IDS, dedupeIds, foldLegacyRefs } from '@/lib/legacyRefs';
import { normalizeText } from '@/lib/normalizeText';

export const MAX_CUSTOM_STATUSES = 50;
export const MAX_LOCATION_ANNOTATIONS = 1000;
export const MAX_STATUS_NAME_LENGTH = 40;
export const MAX_ANNOTATION_TAGS = 20;
export const MAX_ANNOTATION_TAG_LENGTH = 40;
export const MAX_LOCATION_ID_LENGTH = 128;

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

const referenceIdSchema = z
  .string()
  .min(1)
  .max(MAX_LOCATION_ID_LENGTH)
  .refine((id) => !isForbiddenKey(id), { message: ISSUE_CODES.forbiddenValue });

const referenceIdsSchema = z
  .array(referenceIdSchema)
  .max(MAX_REF_IDS)
  .transform(dedupeIds)
  .optional();

const foldLegacyAnnotation = (raw: unknown): unknown =>
  foldLegacyRefs(raw, [
    ['ownerPlayerId', 'ownerPlayerIds'],
    ['factionId', 'factionIds'],
  ]);

export const locationAnnotationSchema = z.preprocess(
  foldLegacyAnnotation,
  z.object({
    locationId: z
      .string()
      .min(1)
      .max(MAX_LOCATION_ID_LENGTH)
      .refine((id) => !isForbiddenKey(id), { message: ISSUE_CODES.forbiddenValue }),
    status: z
      .string()
      .trim()
      .min(1)
      .max(MAX_STATUS_NAME_LENGTH)
      .refine((status) => !isForbiddenKey(status), { message: ISSUE_CODES.forbiddenValue })
      .default('none'),
    tags: z
      .array(z.string().trim().min(1).max(MAX_ANNOTATION_TAG_LENGTH))
      .max(MAX_ANNOTATION_TAGS)
      .transform((tags) => [...new Set(tags)])
      .default([]),
    dimmed: z.boolean().default(false),
    ownerPlayerIds: referenceIdsSchema,
    factionIds: referenceIdsSchema,
    labelColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .transform((s) => s.toLowerCase())
      .optional(),
    iconColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .transform((s) => s.toLowerCase())
      .optional(),
    showLabel: z.boolean().optional(),
    updatedAt: z.iso.datetime(),
  }),
);

export type LocationAnnotation = z.output<typeof locationAnnotationSchema>;

export function parseLocationAnnotation(raw: unknown): LocationAnnotation | null {
  const result = locationAnnotationSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function cleanStatusName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  if (name === '' || name.length > MAX_STATUS_NAME_LENGTH) return null;
  if (isForbiddenKey(name) || isBuiltinStatusId(normalizeText(name))) return null;
  return name;
}

export function mergeStatusNames(...lists: readonly (readonly unknown[])[]): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const raw of list) {
      const name = cleanStatusName(raw);
      if (name === null) continue;
      const key = normalizeText(name);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(name);
    }
  }
  return merged.sort((a, b) => collator.compare(a, b)).slice(0, MAX_CUSTOM_STATUSES);
}

export function isAnnotationEmpty(
  annotation: Pick<
    LocationAnnotation,
    | 'status'
    | 'tags'
    | 'dimmed'
    | 'ownerPlayerIds'
    | 'factionIds'
    | 'labelColor'
    | 'iconColor'
    | 'showLabel'
  >,
): boolean {
  return (
    annotation.status === 'none' &&
    annotation.tags.length === 0 &&
    !annotation.dimmed &&
    (annotation.ownerPlayerIds?.length ?? 0) === 0 &&
    (annotation.factionIds?.length ?? 0) === 0 &&
    annotation.labelColor === undefined &&
    annotation.iconColor === undefined &&
    annotation.showLabel === undefined
  );
}

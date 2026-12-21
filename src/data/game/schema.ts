import { z } from 'zod';
import { GAME_CATEGORY_IDS, GAME_SOURCE_TYPES } from './categoryIds';

const text = z.string().min(1);
const finite = z.number().finite();

const verificationSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('unverified') }).strict(),
  z
    .object({
      status: z.literal('verified'),
      method: text,
      evidence: text,
      checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .strict(),
]);

export const gameLocationSchema = z
  .object({
    id: text,
    name: text,
    sourceName: text,
    stringId: z.string(),
    faction: z.object({ name: text, stringId: z.string() }).strict().nullable(),
    sourceType: z.enum(GAME_SOURCE_TYPES),
    category: z.enum(GAME_CATEGORY_IDS),
    world: z.object({ x: finite, y: finite, z: finite }).strict(),
    source: text,
    verification: verificationSchema,
  })
  .strict();

export type GameLocation = z.infer<typeof gameLocationSchema>;

export const gameLocationsFileSchema = z.object({
  schemaVersion: z.literal(1),
  generatedFrom: z.array(
    z.object({
      source: text,
      file: text,
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
      rows: z.number().int().min(0),
    }),
  ),
  locations: z.array(z.unknown()),
});

export type GameLocationsFile = z.infer<typeof gameLocationsFileSchema>;
